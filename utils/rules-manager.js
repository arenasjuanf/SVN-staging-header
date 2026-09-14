const api = typeof chrome !== 'undefined' ? chrome : (typeof browser !== 'undefined' ? browser : null);

/**
 * Encuentra el perfil que coincide con una URL o dominio determinado
 * @param {Array} profiles 
 * @param {string} urlOrHostname 
 * @returns {Object|null}
 */
export function findMatchingProfile(profiles, urlOrHostname) {
  if (!Array.isArray(profiles) || !urlOrHostname) return null;

  let hostname = urlOrHostname.trim();
  try {
    if (hostname.includes('://')) {
      hostname = new URL(hostname).hostname;
    } else if (hostname.includes('/')) {
      hostname = hostname.split('/')[0];
    }
  } catch (e) {
    hostname = hostname.replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
  }
  hostname = hostname.toLowerCase();

  // 1. Coincidencia por dominios configurados
  for (const p of profiles) {
    if (p.enabled === false) continue;
    if (Array.isArray(p.domains) && p.domains.length > 0) {
      for (const d of p.domains) {
        const cleanD = d.trim().toLowerCase().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
        if (cleanD && (hostname === cleanD || hostname.endsWith('.' + cleanD))) {
          return p;
        }
      }
    }
  }

  // 2. Coincidencia por patrón urlFilter
  for (const p of profiles) {
    if (p.enabled === false) continue;
    const filter = (p.urlFilter || '').trim();
    if (filter && filter !== '*' && filter !== '<all_urls>' && filter !== '*://*/*') {
      try {
        const regexStr = filter
          .replace(/[.+^${}()|[\]\\]/g, '\\$&')
          .replace(/\*/g, '.*');
        const reg = new RegExp('^' + regexStr + '$', 'i');
        if (reg.test(urlOrHostname)) {
          return p;
        }
      } catch (e) {}
    }
  }

  return null;
}

/**
 * Sincroniza las reglas de declarativeNetRequest y el badge de la extensión según el estado actual.
 * Aplica simultáneamente las reglas para cada perfil según sus dominios y filtros configurados.
 * @param {Object} state - { enabled, activeProfileId, profiles }
 * @param {string} [currentUrl] - URL opcional para contextualizar el badge
 * @returns {Promise<{success: boolean, rulesCount: number, activeRules: Array}>}
 */
export async function syncDeclarativeRules(state, currentUrl = null) {
  if (!api || !api.declarativeNetRequest) {
    console.warn('[SVN Staging Tool] declarativeNetRequest API no está disponible en este contexto.');
    return { success: false, rulesCount: 0, error: 'declarativeNetRequest no disponible' };
  }

  try {
    // 1. Obtener todas las reglas dinámicas actuales para limpiarlas
    const existingRules = await api.declarativeNetRequest.getDynamicRules();
    const existingRuleIds = existingRules.map(r => r.id);

    // 2. Si la inyección está apagada o no hay perfiles
    if (!state.enabled || !Array.isArray(state.profiles) || state.profiles.length === 0) {
      if (existingRuleIds.length > 0) {
        await api.declarativeNetRequest.updateDynamicRules({
          removeRuleIds: existingRuleIds,
          addRules: []
        });
      }
      await updateBadgeState(false, state, currentUrl);
      console.log('[SVN Staging Tool] Inyección desactivada. Reglas dinámicas eliminadas.');
      return { success: true, rulesCount: 0, activeRules: [] };
    }

    // 3. Generar reglas DNR para cada perfil
    const resourceTypes = [
      'main_frame',
      'sub_frame',
      'stylesheet',
      'script',
      'image',
      'font',
      'object',
      'xmlhttprequest',
      'ping',
      'csp_report',
      'media',
      'websocket',
      'other'
    ];

    const rulesToAdd = [];
    let nextRuleId = 1;

    for (const profile of state.profiles) {
      if (profile.enabled === false) continue;

      const validHeaders = (profile.headers || [])
        .filter(h => h.enabled !== false && h.name && h.name.trim().length > 0)
        .map(h => ({
          header: h.name.trim(),
          operation: (h.operation || 'set').toLowerCase(),
          value: h.value !== undefined ? String(h.value).trim() : ''
        }));

      if (validHeaders.length === 0) continue;

      const condition = { resourceTypes };
      let hasSpecificTarget = false;

      // Dominios configurados
      if (Array.isArray(profile.domains) && profile.domains.length > 0) {
        const cleanDomains = profile.domains
          .map(d => d.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, ''))
          .filter(d => d.length > 0);

        if (cleanDomains.length > 0) {
          condition.requestDomains = cleanDomains;
          hasSpecificTarget = true;
        }
      }

      // Filtro de URL específico
      const filterPattern = profile.urlFilter ? profile.urlFilter.trim() : '';
      if (filterPattern && filterPattern !== '*' && filterPattern !== '<all_urls>' && filterPattern !== '*://*/*') {
        condition.urlFilter = filterPattern;
        hasSpecificTarget = true;
      }

      // Si no tiene dominios ni urlFilter específico, solo se aplica si es el activeProfileId
      if (!hasSpecificTarget && profile.id !== state.activeProfileId) {
        continue;
      }

      rulesToAdd.push({
        id: nextRuleId++,
        priority: hasSpecificTarget ? 2 : 1,
        action: {
          type: 'modifyHeaders',
          requestHeaders: validHeaders
        },
        condition: condition
      });
    }

    // 4. Actualizar declarativeNetRequest asegurando limpiar los IDs existentes
    const removeIds = Array.from(new Set([...existingRuleIds, ...rulesToAdd.map(r => r.id)]));
    await api.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: removeIds,
      addRules: rulesToAdd
    });

    // 5. Actualizar Badge visual del navegador
    await updateBadgeState(true, state, currentUrl);

    const currentRules = await api.declarativeNetRequest.getDynamicRules();
    console.log(`[SVN Staging Tool] ✅ Reglas sincronizadas (${currentRules.length} activas).`, {
      reglasDNR: rulesToAdd,
      reglasRegistradas: currentRules
    });

    return {
      success: true,
      rulesCount: currentRules.length,
      activeRules: currentRules
    };
  } catch (error) {
    console.error('[SVN Staging Tool] ❌ Error al sincronizar reglas:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Obtiene las reglas dinámicas activas directamente del navegador
 */
export async function getActiveDynamicRules() {
  if (!api || !api.declarativeNetRequest) return [];
  try {
    return await api.declarativeNetRequest.getDynamicRules();
  } catch (e) {
    console.error('[SVN Staging Tool] Error obteniendo reglas:', e);
    return [];
  }
}

/**
 * Actualiza el texto y color del badge del icono de la extensión
 * @param {boolean} isActive
 * @param {Object} state
 * @param {string} [currentUrl]
 */
export async function updateBadgeState(isActive, state, currentUrl = null) {
  if (!api || !api.action) return;

  try {
    if (!isActive || !state || !state.enabled) {
      await api.action.setBadgeText({ text: 'OFF' });
      await api.action.setBadgeBackgroundColor({ color: '#64748b' }); // Slate gray
      await api.action.setTitle({ title: 'SVN Staging Tool: Inactivo (Inyección desactivada)' });
      return;
    }

    // Si tenemos la URL de la pestaña actual, comprobar si coincide con un perfil
    if (currentUrl) {
      const match = findMatchingProfile(state.profiles, currentUrl);
      if (match) {
        const badgeText = (match.badge && match.badge.trim().length > 0)
          ? match.badge.trim().slice(0, 4).toUpperCase()
          : 'ON';
        const badgeColor = match.color || '#0284c7';

        await api.action.setBadgeText({ text: badgeText });
        await api.action.setBadgeBackgroundColor({ color: badgeColor });
        await api.action.setTitle({
          title: `SVN Staging Tool: ${match.name} (Activo para este sitio)`
        });
        return;
      }
    }

    // Si no hay match por URL, usar el perfil activo general o badge genérico ON
    const activeProfile = (state.profiles || []).find(p => p.id === state.activeProfileId);
    if (activeProfile) {
      const badgeText = (activeProfile.badge && activeProfile.badge.trim().length > 0)
        ? activeProfile.badge.trim().slice(0, 4).toUpperCase()
        : 'ON';
      const badgeColor = activeProfile.color || '#0284c7';

      await api.action.setBadgeText({ text: badgeText });
      await api.action.setBadgeBackgroundColor({ color: badgeColor });
      await api.action.setTitle({
        title: `SVN Staging Tool: ${activeProfile.name}`
      });
    } else {
      await api.action.setBadgeText({ text: 'ON' });
      await api.action.setBadgeBackgroundColor({ color: '#0284c7' });
      await api.action.setTitle({ title: 'SVN Staging Tool: Inyección Activa' });
    }
  } catch (err) {
    console.warn('[SVN Staging Tool] Error actualizando badge:', err);
  }
}
