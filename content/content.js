(function () {
  const api = typeof chrome !== 'undefined' ? chrome : (typeof browser !== 'undefined' ? browser : null);
  if (!api || !api.storage) return;

  const ROOT_ID = 'svn-staging-tool-root';
  let shadowRoot = null;
  let rootElement = null;
  let isMinimized = false;
  let isClosedByUser = false;

  // Iniciar al cargar la página
  init();

  function init() {
    api.storage.local.get(['enabled', 'activeProfileId', 'profiles'], (result) => {
      updateIndicator(result);
    });

    // Escuchar cambios reactivos desde el popup
    api.storage.onChanged.addListener((changes, areaName) => {
      if (areaName === 'local') {
        api.storage.local.get(['enabled', 'activeProfileId', 'profiles'], (result) => {
          isClosedByUser = false; // Resetear cierre si el usuario cambia de perfil o activa
          updateIndicator(result);
        });
      }
    });
  }

  function findProfileForCurrentPage(profiles, activeProfileId) {
    if (!Array.isArray(profiles) || profiles.length === 0) return null;

    const hostname = window.location.hostname.toLowerCase();
    const currentUrl = window.location.href;

    // 1. Coincidencia por dominio específico (QA: canalnegocios-qa.apps.ambientesbc.com / PDN: svnegocios.apps.bancolombia.com)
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

    // 2. Coincidencia por filtro de URL
    for (const p of profiles) {
      if (p.enabled === false) continue;
      const filter = (p.urlFilter || '').trim();
      if (filter && filter !== '*' && filter !== '<all_urls>' && filter !== '*://*/*') {
        try {
          const regexStr = filter
            .replace(/[.+^${}()|[\]\\]/g, '\\$&')
            .replace(/\*/g, '.*');
          const reg = new RegExp('^' + regexStr + '$', 'i');
          if (reg.test(currentUrl)) {
            return p;
          }
        } catch (e) {}
      }
    }

    // 3. Fallback: perfil activo si es global (sin dominio restrictivo)
    const active = profiles.find(p => p.id === activeProfileId);
    if (active && (!active.domains || active.domains.length === 0) && (!active.urlFilter || active.urlFilter === '*')) {
      return active;
    }

    return null;
  }

  function updateIndicator(state) {
    if (!state || !state.enabled || isClosedByUser) {
      removeIndicator();
      return;
    }

    const matchingProfile = findProfileForCurrentPage(state.profiles, state.activeProfileId);
    if (!matchingProfile) {
      removeIndicator();
      return;
    }

    renderIndicator(matchingProfile);
  }

  function renderIndicator(profile) {
    if (!rootElement) {
      rootElement = document.createElement('div');
      rootElement.id = ROOT_ID;
      document.documentElement.appendChild(rootElement);
      shadowRoot = rootElement.attachShadow({ mode: 'open' });
    }

    const isQA = profile.name.toLowerCase().includes('qa') || (profile.badge && profile.badge.toLowerCase().includes('qa'));
    const isPDN = profile.name.toLowerCase().includes('pdn') || (profile.badge && profile.badge.toLowerCase().includes('pdn'));

    // Carbon Color Tokens
    const tagBg = isQA ? '#0043ce' : (isPDN ? '#0e6027' : (profile.color || '#393939'));
    const tagBorder = isQA ? '#0f62fe' : (isPDN ? '#24a148' : '#6f6f6f');
    const accentLeft = isQA ? '#0f62fe' : (isPDN ? '#24a148' : (profile.color || '#0f62fe'));
    const badgeText = profile.badge || (isQA ? 'QA' : (isPDN ? 'PDN' : 'STG'));
    const headers = (profile.headers || []).filter(h => h.enabled !== false);

    const headersHtml = headers.map(h => `
      <div class="cds-header-row">
        <div class="cds-header-key">${escapeHtml(h.name)}</div>
        <div class="cds-header-val">${escapeHtml(h.value)}</div>
      </div>
    `).join('');

    shadowRoot.innerHTML = `
      <style>
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap');

        :host {
          all: initial;
          position: fixed;
          bottom: 20px;
          right: 20px;
          z-index: 2147483647;
          font-family: "IBM Plex Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          font-size: 12px;
          line-height: 1.4;
          color: #f4f4f4;
          pointer-events: auto;
          user-select: none;
          letter-spacing: 0.16px;
        }

        /* Carbon Floating Status Bar */
        .cds-status-bar {
          display: flex;
          align-items: center;
          gap: 10px;
          background: #161616;
          border: 1px solid #393939;
          border-left: 4px solid ${accentLeft};
          border-radius: 0px;
          padding: 8px 12px 8px 10px;
          box-shadow: 0 6px 16px rgba(0, 0, 0, 0.6);
          cursor: pointer;
          transition: background 0.15s ease, transform 0.15s ease;
        }

        .cds-status-bar:hover {
          background: #262626;
          border-color: #525252;
          border-left-color: ${accentLeft};
          transform: translateY(-2px);
          box-shadow: 0 10px 24px rgba(0, 0, 0, 0.7);
        }

        /* Pulsing Dot */
        .cds-pulse-dot {
          width: 8px;
          height: 8px;
          border-radius: 0px;
          background-color: #24a148;
          box-shadow: 0 0 6px #24a148;
          position: relative;
          flex-shrink: 0;
        }

        /* Carbon Tag */
        .cds-tag {
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.32px;
          text-transform: uppercase;
          padding: 2px 7px;
          border-radius: 0px;
          background-color: ${tagBg};
          border: 1px solid ${tagBorder};
          color: #ffffff;
          font-family: "IBM Plex Mono", monospace;
        }

        .cds-title {
          font-weight: 600;
          font-size: 12px;
          color: #f4f4f4;
          white-space: nowrap;
        }

        .cds-actions {
          display: flex;
          align-items: center;
          gap: 4px;
          margin-left: 6px;
        }

        .cds-btn {
          background: transparent;
          border: none;
          color: #c6c6c6;
          cursor: pointer;
          padding: 3px 6px;
          border-radius: 0px;
          font-size: 12px;
          font-weight: 600;
          line-height: 1;
          transition: all 0.15s ease;
        }

        .cds-btn:hover {
          color: #ffffff;
          background: #393939;
        }

        /* Carbon Details Drawer */
        .cds-drawer {
          position: absolute;
          bottom: 48px;
          right: 0;
          width: 340px;
          background: #262626;
          border: 1px solid #393939;
          border-left: 4px solid ${accentLeft};
          border-radius: 0px;
          padding: 14px;
          box-shadow: 0 12px 28px rgba(0, 0, 0, 0.7);
          display: none;
        }

        .cds-drawer.visible {
          display: block;
        }

        .cds-drawer-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 1px solid #393939;
          padding-bottom: 10px;
          margin-bottom: 10px;
        }

        .cds-drawer-title {
          font-size: 12px;
          font-weight: 600;
          color: #f4f4f4;
          letter-spacing: 0.16px;
        }

        .cds-headers-list {
          display: flex;
          flex-direction: column;
          gap: 8px;
          max-height: 200px;
          overflow-y: auto;
        }

        .cds-header-row {
          background: #161616;
          border: 1px solid #393939;
          border-left: 2px solid ${accentLeft};
          padding: 8px 10px;
        }

        .cds-header-key {
          font-family: "IBM Plex Mono", monospace;
          font-size: 11px;
          font-weight: 600;
          color: #78a9ff;
          word-break: break-all;
        }

        .cds-header-val {
          font-family: "IBM Plex Mono", monospace;
          font-size: 10.5px;
          color: #6fdc8c;
          word-break: break-all;
          margin-top: 3px;
        }

        /* Minimized State */
        .cds-status-bar.minimized {
          padding: 8px 10px;
        }
        .cds-status-bar.minimized .cds-title,
        .cds-status-bar.minimized .cds-actions {
          display: none;
        }
      </style>

      <div class="cds-status-bar ${isMinimized ? 'minimized' : ''}" id="svnBadge" title="${isMinimized ? 'Inyección Activa: ' + escapeHtml(profile.name) + ' (Clic para expandir)' : 'Clic para ver detalles de encabezados'}">
        <div class="cds-pulse-dot" title="Inyección de encabezados activa"></div>
        <span class="cds-tag">${escapeHtml(badgeText)}</span>
        <span class="cds-title">${escapeHtml(profile.name)}</span>
        
        <div class="cds-actions">
          <button class="cds-btn" id="btnMinimize" title="Minimizar">_</button>
          <button class="cds-btn" id="btnClose" title="Cerrar de esta pestaña">&times;</button>
        </div>
      </div>

      <div class="cds-drawer" id="svnDetailsCard">
        <div class="cds-drawer-header">
          <span class="cds-drawer-title">Encabezados Activos (${headers.length})</span>
          <span class="cds-tag">${escapeHtml(badgeText)}</span>
        </div>
        <div class="cds-headers-list">
          ${headersHtml}
        </div>
      </div>
    `;

    // Eventos
    const badgeEl = shadowRoot.getElementById('svnBadge');
    const detailsCard = shadowRoot.getElementById('svnDetailsCard');
    const btnMinimize = shadowRoot.getElementById('btnMinimize');
    const btnClose = shadowRoot.getElementById('btnClose');

    badgeEl.addEventListener('click', (e) => {
      if (e.target === btnMinimize || e.target === btnClose) return;
      if (isMinimized) {
        isMinimized = false;
        renderIndicator(profile);
      } else {
        detailsCard.classList.toggle('visible');
      }
    });

    btnMinimize.addEventListener('click', (e) => {
      e.stopPropagation();
      isMinimized = !isMinimized;
      renderIndicator(profile);
    });

    btnClose.addEventListener('click', (e) => {
      e.stopPropagation();
      isClosedByUser = true;
      removeIndicator();
    });
  }

  function removeIndicator() {
    if (rootElement) {
      rootElement.remove();
      rootElement = null;
      shadowRoot = null;
    }
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
})();
