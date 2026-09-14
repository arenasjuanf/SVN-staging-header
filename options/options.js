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
import { syncDeclarativeRules } from '../utils/rules-manager.js';

let currentState = {
  enabled: false,
  activeProfileId: null,
  profiles: []
};

// DOM elements
const masterToggle = document.getElementById('masterToggle');
const masterStatusText = document.getElementById('masterStatusText');
const profilesList = document.getElementById('profilesList');
const btnNewProfile = document.getElementById('btnNewProfile');
const btnDownloadJson = document.getElementById('btnDownloadJson');
const btnCopyJson = document.getElementById('btnCopyJson');
const importFileInput = document.getElementById('importFileInput');
const btnResetDefaults = document.getElementById('btnResetDefaults');
const toast = document.getElementById('toast');

// Modal Elements
const profileModal = document.getElementById('profileModal');
const profileForm = document.getElementById('profileForm');
const profileIdInput = document.getElementById('profileId');
const profileNameInput = document.getElementById('profileName');
const profileBadgeInput = document.getElementById('profileBadge');
const profileColorInput = document.getElementById('profileColor');
const profileDomainsInput = document.getElementById('profileDomains');
const headersContainer = document.getElementById('headersContainer');
const btnAddHeaderRow = document.getElementById('btnAddHeaderRow');
const btnCloseProfileModal = document.getElementById('btnCloseProfileModal');
const btnCancelProfile = document.getElementById('btnCancelProfile');

document.addEventListener('DOMContentLoaded', async () => {
  setupNavigation();
  setupEventListeners();
  await loadAndRender();
});

function setupNavigation() {
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.view-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      const viewId = btn.dataset.view;
      document.getElementById(viewId)?.classList.add('active');
    });
  });
}

async function loadAndRender() {
  currentState = await getStorageData();
  await syncDeclarativeRules(currentState);
  render();
}

function render() {
  masterToggle.checked = currentState.enabled;
  if (currentState.enabled) {
    masterStatusText.textContent = 'Activo';
    masterStatusText.className = 'status-label on';
  } else {
    masterStatusText.textContent = 'Inactivo';
    masterStatusText.className = 'status-label off';
  }

  // Render Profiles
  profilesList.innerHTML = '';
  currentState.profiles.forEach(profile => {
    const isSelected = profile.id === currentState.activeProfileId;
    const isActive = currentState.enabled && isSelected;

    const card = document.createElement('div');
    card.className = `profile-card ${isActive ? 'active' : ''}`;
    card.style.setProperty('--card-accent', profile.color || '#0284c7');

    const cardHeader = document.createElement('div');
    cardHeader.className = 'profile-card-header';

    const cardLeft = document.createElement('div');
    cardLeft.className = 'profile-card-left';
    cardLeft.addEventListener('click', async () => {
      if (!currentState.enabled) await setGlobalEnabled(true);
      currentState = await setActiveProfile(profile.id);
      await syncDeclarativeRules(currentState);
      render();
      showToast(`Perfil "${profile.name}" seleccionado`);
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

    if (profile.isDefault) {
      const defaultTag = document.createElement('span');
      defaultTag.className = 'default-tag';
      defaultTag.textContent = 'Default';
      titleGroup.appendChild(defaultTag);
    }

    cardLeft.appendChild(radio);
    cardLeft.appendChild(titleGroup);

    const cardActions = document.createElement('div');
    cardActions.className = 'profile-card-actions';

    const editBtn = document.createElement('button');
    editBtn.className = 'action-icon-btn';
    editBtn.title = 'Editar';
    editBtn.innerHTML = `<svg viewBox="0 0 20 20" fill="currentColor"><path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" /></svg>`;
    editBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openEditModal(profile);
    });

    const delBtn = document.createElement('button');
    delBtn.className = 'action-icon-btn delete';
    delBtn.title = 'Eliminar';
    delBtn.innerHTML = `<svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clip-rule="evenodd" /></svg>`;
    delBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (confirm(`¿Eliminar perfil "${profile.name}"?`)) {
        currentState = await deleteProfile(profile.id);
        await syncDeclarativeRules(currentState);
        render();
        showToast('Perfil eliminado');
      }
    });

    cardActions.appendChild(editBtn);
    cardActions.appendChild(delBtn);

    cardHeader.appendChild(cardLeft);
    cardHeader.appendChild(cardActions);
    card.appendChild(cardHeader);

    // Domains preview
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

    // Headers preview
    if (profile.headers && profile.headers.length > 0) {
      const headersContainerEl = document.createElement('div');
      headersContainerEl.className = 'profile-card-headers';
      profile.headers.forEach(h => {
        const item = document.createElement('div');
        item.className = 'header-preview-item';
        item.innerHTML = `
          <span class="header-name">${escapeHtml(h.name)}</span>
          <span class="header-value">${escapeHtml(h.value)}</span>
        `;
        headersContainerEl.appendChild(item);
      });
      card.appendChild(headersContainerEl);
    }

    profilesList.appendChild(card);
  });
}

function setupEventListeners() {
  masterToggle.addEventListener('change', async (e) => {
    const isChecked = e.target.checked;
    currentState = await setGlobalEnabled(isChecked);
    await syncDeclarativeRules(currentState);
    render();
    showToast(isChecked ? 'Inyección activada' : 'Inyección desactivada');
  });

  btnNewProfile.addEventListener('click', () => {
    openNewModal();
  });

  btnCloseProfileModal.addEventListener('click', () => profileModal.style.display = 'none');
  btnCancelProfile.addEventListener('click', () => profileModal.style.display = 'none');

  btnAddHeaderRow.addEventListener('click', () => addHeaderRow('', '', 'set', true));

  profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    await saveProfileForm();
  });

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
    showToast('JSON descargado');
  });

  btnCopyJson.addEventListener('click', async () => {
    const data = await exportProfilesJson();
    navigator.clipboard.writeText(JSON.stringify(data, null, 2)).then(() => {
      showToast('Copiado al portapapeles');
    });
  });

  importFileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const mode = document.querySelector('input[name="importModeOptions"]:checked')?.value || 'merge';
        currentState = await importProfilesJson(event.target.result, mode === 'merge');
        await syncDeclarativeRules(currentState);
        render();
        showToast('Perfiles importados exitosamente');
      } catch (err) {
        alert('Error al importar: ' + err.message);
      }
    };
    reader.readAsText(file);
  });

  btnResetDefaults.addEventListener('click', async () => {
    if (confirm('¿Restaurar los perfiles oficiales por defecto (svn Staging QA y svn Staging PDN)?')) {
      currentState = await resetDefaultProfiles(true);
      await syncDeclarativeRules(currentState);
      render();
      showToast('Perfiles restaurados');
    }
  });
}

function openNewModal() {
  document.getElementById('modalTitle').textContent = 'Nuevo Perfil';
  profileIdInput.value = '';
  profileNameInput.value = '';
  profileBadgeInput.value = 'DEV';
  profileColorInput.value = '#8b5cf6';
  if (profileDomainsInput) profileDomainsInput.value = '';
  headersContainer.innerHTML = '';
  addHeaderRow('', '', 'set', true);
  profileModal.style.display = 'flex';
}

function openEditModal(profile) {
  document.getElementById('modalTitle').textContent = 'Editar Perfil';
  profileIdInput.value = profile.id;
  profileNameInput.value = profile.name;
  profileBadgeInput.value = profile.badge || '';
  profileColorInput.value = profile.color || '#0284c7';
  if (profileDomainsInput) {
    profileDomainsInput.value = (profile.domains || []).join(', ');
  }
  headersContainer.innerHTML = '';
  (profile.headers || []).forEach(h => addHeaderRow(h.name, h.value, h.operation, h.enabled));
  if ((profile.headers || []).length === 0) addHeaderRow('', '', 'set', true);
  profileModal.style.display = 'flex';
}

function addHeaderRow(name = '', value = '', operation = 'set', enabled = true) {
  const row = document.createElement('div');
  row.className = 'header-edit-row';
  row.innerHTML = `
    <input type="text" class="header-name-input flex-2" placeholder="Header Name" value="${escapeHtml(name)}" required>
    <input type="text" class="header-value-input flex-2" placeholder="Header Value" value="${escapeHtml(value)}" required>
    <button type="button" class="header-remove-btn" title="Eliminar">&times;</button>
  `;
  row.querySelector('.header-remove-btn').addEventListener('click', () => {
    if (headersContainer.querySelectorAll('.header-edit-row').length > 1) {
      row.remove();
    }
  });
  headersContainer.appendChild(row);
}

async function saveProfileForm() {
  const name = profileNameInput.value.trim();
  if (!name) return;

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

  const domainsRaw = profileDomainsInput ? profileDomainsInput.value.trim() : '';
  const domains = domainsRaw ? domainsRaw.split(',').map(d => d.trim()).filter(Boolean) : [];

  const existingProfile = currentState.profiles.find(p => p.id === profileIdInput.value);

  const profileData = {
    id: profileIdInput.value || null,
    name: name,
    badge: profileBadgeInput.value.trim().toUpperCase() || name.substring(0, 3).toUpperCase(),
    color: profileColorInput.value,
    urlFilter: '*',
    domains: domains,
    isDefault: existingProfile ? existingProfile.isDefault : false,
    headers: headers
  };

  currentState = await saveProfile(profileData);
  await syncDeclarativeRules(currentState);
  render();
  profileModal.style.display = 'none';
  showToast('Perfil guardado');
}

function showToast(msg) {
  toast.textContent = msg;
  toast.style.display = 'block';
  setTimeout(() => { toast.style.display = 'none'; }, 2500);
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
