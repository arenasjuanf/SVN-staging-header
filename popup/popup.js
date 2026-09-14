import {
  getStorageData,
  setGlobalEnabled,
  setActiveProfile,
  saveProfile,
  deleteProfile,
  resetDefaultProfiles,
  exportProfilesJson,
  importProfilesJson
} from '../utils/storage.js';
import { syncDeclarativeRules, findMatchingProfile } from '../utils/rules-manager.js';

const api = typeof chrome !== 'undefined' ? chrome : (typeof browser !== 'undefined' ? browser : null);

// DOM Elements
const masterToggle = document.getElementById('masterToggle');
const masterStatusText = document.getElementById('masterStatusText');
const activeBanner = document.getElementById('activeBanner');
const bannerTitle = document.getElementById('bannerTitle');
const bannerSubtitle = document.getElementById('bannerSubtitle');
const bannerBadge = document.getElementById('bannerBadge');
const searchInput = document.getElementById('searchInput');
const profilesList = document.getElementById('profilesList');
const emptyProfiles = document.getElementById('emptyProfiles');
const footerDot = document.getElementById('footerDot');
const footerText = document.getElementById('footerText');
const toast = document.getElementById('toast');

// Modal Elements - Profile Form
const profileModal = document.getElementById('profileModal');
const modalTitle = document.getElementById('modalTitle');
const profileForm = document.getElementById('profileForm');
const profileIdInput = document.getElementById('profileId');
const profileNameInput = document.getElementById('profileName');
const profileBadgeInput = document.getElementById('profileBadge');
const profileColorInput = document.getElementById('profileColor');
const headersContainer = document.getElementById('headersContainer');
const btnAddHeaderRow = document.getElementById('btnAddHeaderRow');
const profileUrlFilter = document.getElementById('profileUrlFilter');
const profileDomains = document.getElementById('profileDomains');
const btnCloseProfileModal = document.getElementById('btnCloseProfileModal');
const btnCancelProfile = document.getElementById('btnCancelProfile');
const btnNewProfile = document.getElementById('btnNewProfile');

// Modal Elements - Import / Export
const importExportModal = document.getElementById('importExportModal');
const btnImportExport = document.getElementById('btnImportExport');
const btnCloseImportExportModal = document.getElementById('btnCloseImportExportModal');
const btnDownloadJson = document.getElementById('btnDownloadJson');
const btnCopyJsonClipboard = document.getElementById('btnCopyJsonClipboard');
const exportPreviewJson = document.getElementById('exportPreviewJson');
const importFileInput = document.getElementById('importFileInput');
const importTextarea = document.getElementById('importTextarea');
const btnExecuteImport = document.getElementById('btnExecuteImport');
const btnRestoreKeepCustom = document.getElementById('btnRestoreKeepCustom');
const btnRestoreFullReset = document.getElementById('btnRestoreFullReset');
const btnResetDefaults = document.getElementById('btnResetDefaults');

// State
let currentState = {
  enabled: false,
  activeProfileId: null,
  profiles: []
};

let currentTabUrl = '';
let toastTimeout = null;

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
  setupEventListeners();
  await detectCurrentTab();
  await loadAndRender();
});

async function detectCurrentTab() {
  if (api && api.tabs) {
    try {
      const tabs = await api.tabs.query({ active: true, currentWindow: true });
      if (tabs && tabs[0] && tabs[0].url) {
        currentTabUrl = tabs[0].url;
      }
    } catch (e) {
      console.warn('No se pudo obtener la URL de la pestaña actual:', e);
    }
  }
}

async function loadAndRender() {
  currentState = await getStorageData();
  await syncDeclarativeRules(currentState, currentTabUrl);
  renderState();
}

function renderState() {
  // 1. Master Toggle
  masterToggle.checked = currentState.enabled;
  if (currentState.enabled) {
    masterStatusText.textContent = 'Activo';
    masterStatusText.className = 'status-label on';
    footerDot.className = 'dot-indicator';
  } else {
    masterStatusText.textContent = 'Inactivo';
    masterStatusText.className = 'status-label off';
    footerDot.className = 'dot-indicator disabled';
  }

  // 2. Active Banner & Context
  const matchingForTab = currentTabUrl ? findMatchingProfile(currentState.profiles, currentTabUrl) : null;
  const activeProfile = matchingForTab || currentState.profiles.find(p => p.id === currentState.activeProfileId);
  
  if (!currentState.enabled) {
    activeBanner.className = 'active-banner disabled';
    bannerTitle.textContent = 'Inyección Desactivada';
    bannerSubtitle.textContent = 'Activa el interruptor para aplicar los encabezados en tus peticiones.';
    bannerBadge.style.display = 'none';
    footerText.textContent = 'Inyección de Headers Desactivada';
  } else if (matchingForTab) {
    activeBanner.className = 'active-banner active';
    bannerTitle.textContent = matchingForTab.name;
    let hostLabel = '';
    try {
      hostLabel = new URL(currentTabUrl).hostname;
    } catch (e) {
      hostLabel = currentTabUrl;
    }
    const headerCount = (matchingForTab.headers || []).filter(h => h.enabled !== false).length;
    bannerSubtitle.textContent = `🎯 Coincidencia de sitio: ${hostLabel} (${headerCount} header${headerCount !== 1 ? 's' : ''})`;
    bannerBadge.textContent = matchingForTab.badge || 'ACTIVO';
    bannerBadge.style.backgroundColor = matchingForTab.color || '#0284c7';
    bannerBadge.style.display = 'inline-block';
    footerText.textContent = `Sitio actual: ${matchingForTab.name}`;
  } else if (activeProfile) {
    activeBanner.className = 'active-banner active';
    bannerTitle.textContent = activeProfile.name;
    const headerCount = (activeProfile.headers || []).filter(h => h.enabled !== false).length;
    bannerSubtitle.textContent = `Inyectando ${headerCount} encabezado${headerCount !== 1 ? 's' : ''} HTTP`;
    bannerBadge.textContent = activeProfile.badge || 'ACTIVO';
    bannerBadge.style.backgroundColor = activeProfile.color || '#0284c7';
    bannerBadge.style.display = 'inline-block';
    footerText.textContent = `Perfil Activo: ${activeProfile.name}`;
  } else {
    activeBanner.className = 'active-banner disabled';
    bannerTitle.textContent = 'Ningún Perfil Seleccionado';
    bannerSubtitle.textContent = 'Selecciona un perfil de la lista a continuación.';
    bannerBadge.style.display = 'none';
    footerText.textContent = 'Sin perfil activo';
  }

  // 3. Render Profiles List
  renderProfilesList(matchingForTab ? matchingForTab.id : null);
}

function renderProfilesList(matchingProfileId = null) {
  const searchTerm = (searchInput.value || '').trim().toLowerCase();
  profilesList.innerHTML = '';

  const filtered = currentState.profiles.filter(p => {
    if (!searchTerm) return true;
    if (p.name.toLowerCase().includes(searchTerm)) return true;
    if (p.badge && p.badge.toLowerCase().includes(searchTerm)) return true;
    if (p.domains && p.domains.some(d => d.toLowerCase().includes(searchTerm))) return true;
    if (p.headers && p.headers.some(h => 
      (h.name && h.name.toLowerCase().includes(searchTerm)) || 
      (h.value && h.value.toLowerCase().includes(searchTerm))
    )) return true;
    return false;
  });

  if (filtered.length === 0) {
    emptyProfiles.style.display = 'block';
    return;
  }
  emptyProfiles.style.display = 'none';

  filtered.forEach(profile => {
    const isMatchesTab = profile.id === matchingProfileId;
    const isSelected = profile.id === currentState.activeProfileId;
    const isActive = currentState.enabled && (isMatchesTab || isSelected);
    
    const card = document.createElement('div');
    card.className = `profile-card ${isActive ? 'active' : ''} ${isMatchesTab ? 'matches-tab' : ''}`;
    card.style.setProperty('--card-accent', profile.color || '#0284c7');

    // Header section of card
    const cardHeader = document.createElement('div');
    cardHeader.className = 'profile-card-header';

    const cardLeft = document.createElement('div');
    cardLeft.className = 'profile-card-left';
    cardLeft.title = isSelected ? 'Perfil seleccionado' : 'Haz clic para seleccionar este perfil';
    cardLeft.addEventListener('click', async () => {
      await handleSelectProfile(profile.id);
    });

    const radio = document.createElement('div');
    radio.className = 'custom-radio';

    const titleGroup = document.createElement('div');
    titleGroup.className = 'profile-card-title-group';

    const nameSpan = document.createElement('span');
    nameSpan.className = 'profile-card-name';
    nameSpan.textContent = profile.name;

    const badgePill = document.createElement('span');
    badgePill.className = 'profile-badge-pill';
    badgePill.textContent = profile.badge || 'STG';
    badgePill.style.backgroundColor = profile.color || '#0284c7';

    titleGroup.appendChild(nameSpan);
    titleGroup.appendChild(badgePill);

    if (isMatchesTab) {
      const matchTag = document.createElement('span');
      matchTag.className = 'match-tag';
      matchTag.textContent = '🎯 Sitio Actual';
      matchTag.title = 'Este perfil aplica a la pestaña actual';
      titleGroup.appendChild(matchTag);
    } else if (profile.isDefault) {
      const defaultTag = document.createElement('span');
      defaultTag.className = 'default-tag';
      defaultTag.textContent = 'Default';
      titleGroup.appendChild(defaultTag);
    }

    cardLeft.appendChild(radio);
    cardLeft.appendChild(titleGroup);

    // Actions
    const cardActions = document.createElement('div');
    cardActions.className = 'profile-card-actions';

    // Edit button
    const editBtn = document.createElement('button');
    editBtn.className = 'action-icon-btn';
    editBtn.title = 'Editar perfil';
    editBtn.innerHTML = `<svg viewBox="0 0 20 20" fill="currentColor"><path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" /></svg>`;
    editBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openEditProfileModal(profile);
    });

    // Duplicate button
    const copyBtn = document.createElement('button');
    copyBtn.className = 'action-icon-btn';
    copyBtn.title = 'Duplicar perfil';
    copyBtn.innerHTML = `<svg viewBox="0 0 20 20" fill="currentColor"><path d="M7 9a2 2 0 012-2h6a2 2 0 012 2v6a2 2 0 01-2 2H9a2 2 0 01-2-2V9z" /><path d="M5 3a2 2 0 00-2 2v6a2 2 0 002 2V5h8a2 2 0 00-2-2H5z" /></svg>`;
    copyBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      await handleDuplicateProfile(profile);
    });

    // Delete button
    const delBtn = document.createElement('button');
    delBtn.className = 'action-icon-btn delete';
    delBtn.title = 'Eliminar perfil';
    delBtn.innerHTML = `<svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clip-rule="evenodd" /></svg>`;
    delBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      await handleDeleteProfile(profile);
    });

    cardActions.appendChild(editBtn);
    cardActions.appendChild(copyBtn);
    cardActions.appendChild(delBtn);

    cardHeader.appendChild(cardLeft);
    cardHeader.appendChild(cardActions);
    card.appendChild(cardHeader);

    // Domains badge if configured
    if (Array.isArray(profile.domains) && profile.domains.length > 0) {
      const domainsRow = document.createElement('div');
      domainsRow.className = 'profile-domains-row';
      profile.domains.forEach(d => {
        const dBadge = document.createElement('span');
        dBadge.className = 'domain-pill';
        dBadge.innerHTML = `🌐 ${escapeHtml(d)}`;
        domainsRow.appendChild(dBadge);
      });
      card.appendChild(domainsRow);
    }

    // Headers preview list
    if (profile.headers && profile.headers.length > 0) {
      const headersContainerEl = document.createElement('div');
      headersContainerEl.className = 'profile-card-headers';

      profile.headers.forEach(h => {
        const hItem = document.createElement('div');
        hItem.className = 'header-preview-item';

        const hName = document.createElement('span');
        hName.className = 'header-name';
        hName.textContent = h.name;
        hName.title = `Nombre: ${h.name}`;

        const hValGroup = document.createElement('div');
        hValGroup.className = 'header-value-group';

        const hVal = document.createElement('span');
        hVal.className = 'header-value';
        hVal.textContent = h.value;
        hVal.title = `Valor: ${h.value}`;

        const copyValBtn = document.createElement('button');
        copyValBtn.className = 'copy-btn';
        copyValBtn.title = 'Copiar valor al portapapeles';
        copyValBtn.innerHTML = `<svg viewBox="0 0 20 20" fill="currentColor"><path d="M8 3a1 1 0 011-1h2a1 1 0 110 2H9a1 1 0 01-1-1z" /><path d="M6 3a2 2 0 00-2 2v11a2 2 0 002 2h8a2 2 0 002-2V5a2 2 0 00-2-2 3 3 0 01-3 3H9a3 3 0 01-3-3z" /></svg>`;
        copyValBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          copyToClipboard(h.value, `Valor copiado: ${h.value.substring(0, 12)}...`);
        });

        hValGroup.appendChild(hVal);
        hValGroup.appendChild(copyValBtn);

        hItem.appendChild(hName);
        hItem.appendChild(hValGroup);
        headersContainerEl.appendChild(hItem);
      });

      card.appendChild(headersContainerEl);
    }

    profilesList.appendChild(card);
  });
}

// Event Listeners setup
function setupEventListeners() {
  // Master switch
  masterToggle.addEventListener('change', async (e) => {
    const isChecked = e.target.checked;
    currentState = await setGlobalEnabled(isChecked);
    await syncDeclarativeRules(currentState, currentTabUrl);
    renderState();
    showToast(isChecked ? 'Inyección de headers activada' : 'Inyección de headers desactivada');
  });

  // Search
  searchInput.addEventListener('input', () => {
    renderProfilesList();
  });

  // New Profile Button
  btnNewProfile.addEventListener('click', () => {
    openNewProfileModal();
  });

  // Modal Close & Cancel
  btnCloseProfileModal.addEventListener('click', () => closeProfileModal());
  btnCancelProfile.addEventListener('click', () => closeProfileModal());

  // Add dynamic header row in modal
  btnAddHeaderRow.addEventListener('click', () => {
    addHeaderRow('', '', 'set', true);
  });

  // Color preset buttons
  document.querySelectorAll('.color-preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const color = btn.dataset.color;
      profileColorInput.value = color;
      updateColorPresetActive(color);
    });
  });

  profileColorInput.addEventListener('input', (e) => {
    updateColorPresetActive(e.target.value);
  });

  // Save Profile Form
  profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    await handleSaveProfile();
  });

  // Import / Export Modal
  btnImportExport.addEventListener('click', () => openImportExportModal());
  btnCloseImportExportModal.addEventListener('click', () => closeImportExportModal());

  // Tabs in Import/Export Modal
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      const tabId = btn.dataset.tab;
      document.getElementById(tabId)?.classList.add('active');
    });
  });

  // Export actions
  btnDownloadJson.addEventListener('click', async () => {
    const data = await exportProfilesJson();
    const jsonStr = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `svn-staging-profiles-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Archivo JSON descargado correctamente');
  });

  btnCopyJsonClipboard.addEventListener('click', async () => {
    const data = await exportProfilesJson();
    const jsonStr = JSON.stringify(data, null, 2);
    copyToClipboard(jsonStr, 'Configuración JSON copiada al portapapeles');
  });

  // File dropzone import
  importFileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      importTextarea.value = event.target.result;
      showToast(`Archivo "${file.name}" cargado en el editor`);
    };
    reader.readAsText(file);
  });

  // Execute Import
  btnExecuteImport.addEventListener('click', async () => {
    const rawJson = importTextarea.value.trim();
    if (!rawJson) {
      showToast('Por favor selecciona un archivo o pega el JSON.');
      return;
    }

    try {
      const mode = document.querySelector('input[name="importMode"]:checked')?.value || 'merge';
      currentState = await importProfilesJson(rawJson, mode === 'merge');
      await syncDeclarativeRules(currentState, currentTabUrl);
      renderState();
      closeImportExportModal();
      showToast('Perfiles importados y actualizados con éxito');
    } catch (err) {
      alert(`Error al importar: ${err.message}`);
    }
  });

  // Defaults restore
  btnRestoreKeepCustom.addEventListener('click', async () => {
    if (confirm('¿Restablecer perfiles por defecto (svn Staging QA y svn Staging PDN)? Se conservarán tus perfiles personalizados.')) {
      currentState = await resetDefaultProfiles(true);
      await syncDeclarativeRules(currentState, currentTabUrl);
      renderState();
      closeImportExportModal();
      showToast('Perfiles por defecto restaurados');
    }
  });

  btnRestoreFullReset.addEventListener('click', async () => {
    if (confirm('¡ATENCIÓN! Se borrarán todos los perfiles actuales y se restaurarán únicamente los perfiles QA y PDN por defecto. ¿Deseas continuar?')) {
      currentState = await resetDefaultProfiles(false);
      await syncDeclarativeRules(currentState, currentTabUrl);
      renderState();
      closeImportExportModal();
      showToast('Reinicio a fábrica completado');
    }
  });

  btnResetDefaults.addEventListener('click', async () => {
    if (confirm('¿Restaurar los perfiles oficiales por defecto (svn Staging QA y svn Staging PDN)?')) {
      currentState = await resetDefaultProfiles(true);
      await syncDeclarativeRules(currentState, currentTabUrl);
      renderState();
      showToast('Perfiles por defecto restaurados');
    }
  });
}

// Handlers
async function handleSelectProfile(profileId) {
  if (!currentState.enabled) {
    await setGlobalEnabled(true);
  }
  currentState = await setActiveProfile(profileId);
  await syncDeclarativeRules(currentState, currentTabUrl);
  renderState();
  const selected = currentState.profiles.find(p => p.id === profileId);
  showToast(`Perfil activado: ${selected ? selected.name : profileId}`);
}

async function handleDuplicateProfile(profile) {
  const duplicate = JSON.parse(JSON.stringify(profile));
  duplicate.id = 'profile_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
  duplicate.name = `${profile.name} (Copia)`;
  duplicate.isDefault = false;
  
  currentState = await saveProfile(duplicate);
  await syncDeclarativeRules(currentState, currentTabUrl);
  renderState();
  showToast(`Perfil duplicado como "${duplicate.name}"`);
}

async function handleDeleteProfile(profile) {
  if (confirm(`¿Estás seguro de eliminar el perfil "${profile.name}"?`)) {
    currentState = await deleteProfile(profile.id);
    await syncDeclarativeRules(currentState, currentTabUrl);
    renderState();
    showToast(`Perfil "${profile.name}" eliminado`);
  }
}

// Profile Modal Logic
function openNewProfileModal() {
  modalTitle.textContent = 'Nuevo Perfil';
  profileIdInput.value = '';
  profileNameInput.value = '';
  profileBadgeInput.value = 'DEV';
  profileColorInput.value = '#8b5cf6';
  updateColorPresetActive('#8b5cf6');
  profileUrlFilter.value = '*';
  profileDomains.value = '';

  headersContainer.innerHTML = '';
  addHeaderRow('', '', 'set', true);

  profileModal.style.display = 'flex';
  profileNameInput.focus();
}

function openEditProfileModal(profile) {
  modalTitle.textContent = 'Editar Perfil';
  profileIdInput.value = profile.id;
  profileNameInput.value = profile.name;
  profileBadgeInput.value = profile.badge || '';
  profileColorInput.value = profile.color || '#0284c7';
  updateColorPresetActive(profile.color || '#0284c7');
  profileUrlFilter.value = profile.urlFilter || '*';
  profileDomains.value = (profile.domains || []).join(', ');

  headersContainer.innerHTML = '';
  if (profile.headers && profile.headers.length > 0) {
    profile.headers.forEach(h => {
      addHeaderRow(h.name, h.value, h.operation || 'set', h.enabled !== false);
    });
  } else {
    addHeaderRow('', '', 'set', true);
  }

  profileModal.style.display = 'flex';
  profileNameInput.focus();
}

function closeProfileModal() {
  profileModal.style.display = 'none';
}

function addHeaderRow(name = '', value = '', operation = 'set', enabled = true) {
  const row = document.createElement('div');
  row.className = 'header-edit-row';

  row.innerHTML = `
    <input type="text" class="header-name-input flex-2" placeholder="Nombre del Header (ej. X-Custom-Header)" value="${escapeHtml(name)}" required>
    <input type="text" class="header-value-input flex-2" placeholder="Valor del Header" value="${escapeHtml(value)}" required>
    <button type="button" class="header-remove-btn" title="Eliminar fila">
      <svg viewBox="0 0 20 20" fill="currentColor">
        <path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clip-rule="evenodd" />
      </svg>
    </button>
  `;

  row.querySelector('.header-remove-btn').addEventListener('click', () => {
    if (headersContainer.querySelectorAll('.header-edit-row').length > 1) {
      row.remove();
    } else {
      showToast('Debe haber al menos una fila de encabezado');
    }
  });

  headersContainer.appendChild(row);
}

async function handleSaveProfile() {
  const name = profileNameInput.value.trim();
  if (!name) {
    alert('El nombre del perfil es obligatorio');
    return;
  }

  const headerRows = headersContainer.querySelectorAll('.header-edit-row');
  const headers = [];

  headerRows.forEach((row, index) => {
    const hName = row.querySelector('.header-name-input').value.trim();
    const hValue = row.querySelector('.header-value-input').value.trim();
    if (hName) {
      headers.push({
        id: `h_${Date.now()}_${index}`,
        name: hName,
        value: hValue,
        operation: 'set',
        enabled: true
      });
    }
  });

  if (headers.length === 0) {
    alert('Debes agregar al menos un encabezado con nombre válido');
    return;
  }

  const domainsRaw = profileDomains.value.trim();
  const domains = domainsRaw ? domainsRaw.split(',').map(d => d.trim()).filter(d => d.length > 0) : [];

  const existingProfile = currentState.profiles.find(p => p.id === profileIdInput.value);

  const profileData = {
    id: profileIdInput.value || null,
    name: name,
    badge: profileBadgeInput.value.trim().toUpperCase() || name.substring(0, 3).toUpperCase(),
    color: profileColorInput.value,
    urlFilter: profileUrlFilter.value.trim() || '*',
    domains: domains,
    isDefault: existingProfile ? existingProfile.isDefault : false,
    headers: headers
  };

  currentState = await saveProfile(profileData);
  await syncDeclarativeRules(currentState, currentTabUrl);
  renderState();
  closeProfileModal();
  showToast(`Perfil "${name}" guardado correctamente`);
}

// Import / Export Modal Logic
async function openImportExportModal() {
  const data = await exportProfilesJson();
  exportPreviewJson.value = JSON.stringify(data, null, 2);
  importTextarea.value = '';
  importFileInput.value = '';
  importExportModal.style.display = 'flex';
}

function closeImportExportModal() {
  importExportModal.style.display = 'none';
}

function updateColorPresetActive(selectedColor) {
  document.querySelectorAll('.color-preset-btn').forEach(btn => {
    if (btn.dataset.color.toLowerCase() === selectedColor.toLowerCase()) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });
}

// Utilities
function copyToClipboard(text, successMsg = 'Copiado al portapapeles') {
  navigator.clipboard.writeText(text).then(() => {
    showToast(successMsg);
  }).catch(() => {
    const t = document.createElement('textarea');
    t.value = text;
    document.body.appendChild(t);
    t.select();
    document.execCommand('copy');
    document.body.removeChild(t);
    showToast(successMsg);
  });
}

function showToast(message) {
  if (toastTimeout) {
    clearTimeout(toastTimeout);
  }
  toast.textContent = message;
  toast.style.display = 'block';
  toastTimeout = setTimeout(() => {
    toast.style.display = 'none';
  }, 2600);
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
