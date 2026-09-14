import { DEFAULT_PROFILES, DEFAULT_SETTINGS } from './default-profiles.js';

const api = typeof chrome !== 'undefined' ? chrome : (typeof browser !== 'undefined' ? browser : null);

/**
 * Obtiene el almacenamiento actual o inicializa con los valores por defecto
 */
export async function getStorageData() {
  return new Promise((resolve) => {
    if (!api || !api.storage) {
      resolve({ ...DEFAULT_SETTINGS });
      return;
    }

    api.storage.local.get(['enabled', 'activeProfileId', 'profiles'], (result) => {
      if (!result || !result.profiles || result.profiles.length === 0) {
        // Inicializar con perfiles por defecto
        api.storage.local.set(DEFAULT_SETTINGS, () => {
          resolve({ ...DEFAULT_SETTINGS });
        });
      } else {
        // Asegurar que los perfiles por defecto tengan sus dominios requeridos actualizados
        let updated = false;
        const profiles = result.profiles.map(p => {
          if (p.id === 'default-svn-qa') {
            if (!Array.isArray(p.domains) || p.domains.length === 0) {
              p.domains = ['canalnegocios-qa.apps.ambientesbc.com'];
              p.targetUrl = 'https://canalnegocios-qa.apps.ambientesbc.com/';
              updated = true;
            }
          } else if (p.id === 'default-svn-pdn') {
            if (!Array.isArray(p.domains) || p.domains.length === 0) {
              p.domains = ['svnegocios.apps.bancolombia.com'];
              p.targetUrl = 'https://svnegocios.apps.bancolombia.com/';
              updated = true;
            }
          }
          return p;
        });

        if (updated) {
          api.storage.local.set({ profiles });
        }

        resolve({
          enabled: result.enabled !== undefined ? result.enabled : DEFAULT_SETTINGS.enabled,
          activeProfileId: result.activeProfileId !== undefined ? result.activeProfileId : (profiles[0]?.id || null),
          profiles: profiles
        });
      }
    });
  });
}

/**
 * Guarda los datos en el almacenamiento local
 */
export async function saveStorageData(data) {
  return new Promise((resolve) => {
    if (!api || !api.storage) {
      resolve();
      return;
    }
    api.storage.local.set(data, () => {
      resolve();
    });
  });
}

/**
 * Cambia el estado global de activación (ON/OFF)
 */
export async function setGlobalEnabled(enabled) {
  const current = await getStorageData();
  current.enabled = Boolean(enabled);
  await saveStorageData({ enabled: current.enabled });
  return current;
}

/**
 * Establece el perfil activo por su ID
 */
export async function setActiveProfile(profileId) {
  const current = await getStorageData();
  current.activeProfileId = profileId;
  await saveStorageData({ activeProfileId: profileId });
  return current;
}

/**
 * Guarda o actualiza un perfil
 */
export async function saveProfile(profile) {
  const current = await getStorageData();
  const index = current.profiles.findIndex(p => p.id === profile.id);
  
  if (index >= 0) {
    current.profiles[index] = profile;
  } else {
    // Generar ID si es nuevo
    if (!profile.id) {
      profile.id = 'profile_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }
    current.profiles.push(profile);
  }

  // Si no hay perfil activo o es el único, activarlo
  if (!current.activeProfileId) {
    current.activeProfileId = profile.id;
  }

  await saveStorageData({
    profiles: current.profiles,
    activeProfileId: current.activeProfileId
  });

  return current;
}

/**
 * Elimina un perfil por su ID
 */
export async function deleteProfile(profileId) {
  const current = await getStorageData();
  current.profiles = current.profiles.filter(p => p.id !== profileId);
  
  if (current.activeProfileId === profileId) {
    current.activeProfileId = current.profiles.length > 0 ? current.profiles[0].id : null;
  }

  await saveStorageData({
    profiles: current.profiles,
    activeProfileId: current.activeProfileId
  });

  return current;
}

/**
 * Restablece los perfiles por defecto (svn Staging QA y svn Staging PDN)
 * Permite mantener los perfiles personalizados existentes o reemplazarlos por completo
 */
export async function resetDefaultProfiles(keepCustom = true) {
  const current = await getStorageData();
  let updatedProfiles = [];

  if (keepCustom) {
    // Conservar perfiles personalizados que no sean los defaults originales
    const customProfiles = current.profiles.filter(p => !DEFAULT_PROFILES.some(d => d.id === p.id));
    updatedProfiles = [...DEFAULT_PROFILES, ...customProfiles];
  } else {
    updatedProfiles = [...DEFAULT_PROFILES];
  }

  const newState = {
    enabled: current.enabled,
    activeProfileId: DEFAULT_PROFILES[0].id,
    profiles: updatedProfiles
  };

  await saveStorageData(newState);
  return newState;
}

/**
 * Exporta la configuración completa a un objeto JSON
 */
export async function exportProfilesJson() {
  const current = await getStorageData();
  return {
    version: '1.0.0',
    exportDate: new Date().toISOString(),
    source: 'SVN Staging Tool',
    enabled: current.enabled,
    activeProfileId: current.activeProfileId,
    profiles: current.profiles
  };
}

/**
 * Importa perfiles desde un objeto JSON o texto JSON
 * @param {string|object} jsonData - Datos exportados previamente
 * @param {boolean} merge - Si es true combina con los existentes, si es false reemplaza
 */
export async function importProfilesJson(jsonData, merge = true) {
  let parsed = typeof jsonData === 'string' ? JSON.parse(jsonData) : jsonData;

  if (!parsed || !Array.isArray(parsed.profiles)) {
    throw new Error('El formato del archivo JSON no es válido. Debe contener un array "profiles".');
  }

  const current = await getStorageData();
  let newProfiles = [];

  if (merge) {
    const existingMap = new Map(current.profiles.map(p => [p.id, p]));
    // Agregar o actualizar con los importados
    for (const p of parsed.profiles) {
      if (!p.id) {
        p.id = 'imported_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
      }
      existingMap.set(p.id, p);
    }
    newProfiles = Array.from(existingMap.values());
  } else {
    newProfiles = parsed.profiles;
  }

  const newState = {
    enabled: parsed.enabled !== undefined ? parsed.enabled : current.enabled,
    activeProfileId: parsed.activeProfileId || (newProfiles[0] ? newProfiles[0].id : null),
    profiles: newProfiles
  };

  await saveStorageData(newState);
  return newState;
}
