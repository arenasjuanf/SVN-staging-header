import { getStorageData } from './utils/storage.js';
import { syncDeclarativeRules, getActiveDynamicRules, updateBadgeState } from './utils/rules-manager.js';

const api = typeof chrome !== 'undefined' ? chrome : (typeof browser !== 'undefined' ? browser : null);

/**
 * Actualiza el badge según la URL de la pestaña activa actual
 */
async function updateBadgeForCurrentTab() {
  if (!api || !api.tabs) return;
  try {
    const tabs = await api.tabs.query({ active: true, currentWindow: true });
    const currentTab = tabs && tabs[0];
    const state = await getStorageData();
    await updateBadgeState(state.enabled, state, currentTab ? currentTab.url : null);
  } catch (e) {
    // Pestaña en contexto especial o sin permisos
  }
}

/**
 * Función principal para sincronizar el estado
 */
async function sync() {
  const state = await getStorageData();
  let currentUrl = null;
  try {
    if (api && api.tabs) {
      const tabs = await api.tabs.query({ active: true, currentWindow: true });
      if (tabs && tabs[0]) currentUrl = tabs[0].url;
    }
  } catch (e) {}
  return await syncDeclarativeRules(state, currentUrl);
}

/**
 * Al instalar o actualizar la extensión
 */
if (api && api.runtime && api.runtime.onInstalled) {
  api.runtime.onInstalled.addListener(async (details) => {
    console.log('[SVN Staging Tool] onInstalled:', details.reason);
    await sync();
  });
}

/**
 * Al iniciar el navegador
 */
if (api && api.runtime && api.runtime.onStartup) {
  api.runtime.onStartup.addListener(async () => {
    console.log('[SVN Staging Tool] onStartup: sincronizando reglas...');
    await sync();
  });
}

/**
 * Escucha cambios en pestañas para actualizar el badge dinámicamente
 */
if (api && api.tabs) {
  if (api.tabs.onActivated) {
    api.tabs.onActivated.addListener(() => updateBadgeForCurrentTab());
  }
  if (api.tabs.onUpdated) {
    api.tabs.onUpdated.addListener((tabId, changeInfo) => {
      if (changeInfo.status === 'complete' || changeInfo.url) {
        updateBadgeForCurrentTab();
      }
    });
  }
}

/**
 * Escucha cambios en storage.local para reaccionar inmediatamente
 */
if (api && api.storage && api.storage.onChanged) {
  api.storage.onChanged.addListener(async (changes, areaName) => {
    if (areaName === 'local') {
      if (changes.enabled || changes.activeProfileId || changes.profiles) {
        console.log('[SVN Staging Tool] Cambio detectado en storage.local.');
        await sync();
      }
    }
  });
}

/**
 * Receptor de mensajes para sincronización bajo demanda y diagnósticos
 */
if (api && api.runtime && api.runtime.onMessage) {
  api.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === 'SYNC_RULES') {
      sync().then(result => {
        sendResponse({ success: true, result });
      }).catch(err => {
        sendResponse({ success: false, error: err.message });
      });
      return true;
    }
    
    if (request.type === 'GET_STATUS') {
      getStorageData().then(state => {
        getActiveDynamicRules().then(rules => {
          sendResponse({ success: true, state, activeRules: rules });
        });
      });
      return true;
    }

    if (request.type === 'TEST_FETCH') {
      fetch('https://httpbin.org/headers', {
        headers: {
          'Cache-Control': 'no-cache'
        }
      })
        .then(res => res.json())
        .then(data => sendResponse({ success: true, data }))
        .catch(err => sendResponse({ success: false, error: err.message }));
      return true;
    }
  });
}

// Ejecutar sincronización inicial en background al cargar
sync();
