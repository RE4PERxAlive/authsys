const STORAGE_CONFIG_KEY = 'uuid_auth_jsonbin_config';
const STORAGE_DEMO_USERS_KEY = 'uuid_auth_demo_users';
const DEFAULT_CONFIG = {
  binId: '6b1c21359ae09061bba805e0',
  masterKey: '$2a$10$pJpTkGoKuFvyo7LHGxEaMu9.151JntKiRM49tvEZs2a8Fkx54qfqm'
};

let config = loadConfig();
let users = [];
let currentFilter = 'all';
let editingUserUuid = null;
let currentSnippetLang = 'python';

// DOM Elements
const userTableBody = document.getElementById('userTableBody');
const emptyState = document.getElementById('emptyState');
const searchInput = document.getElementById('searchInput');
const connectionDot = document.getElementById('connectionDot');
const connectionText = document.getElementById('connectionText');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  initParticles();
  setDefaultExpiry(168); // 7 days default
  bindEvents();
  updateConnectionUI();
  loadUsers();
  setInterval(render, 30000); // Live countdown refresh
});

function initParticles() {
  const container = document.getElementById('bgParticles');
  if (!container) return;
  for (let i = 0; i < 22; i++) {
    const p = document.createElement('span');
    p.className = 'particle';
    p.style.left = `${Math.random() * 100}%`;
    p.style.animationDuration = `${8 + Math.random() * 14}s`;
    p.style.animationDelay = `${Math.random() * 10}s`;
    const size = 2 + Math.random() * 3;
    p.style.width = `${size}px`;
    p.style.height = `${size}px`;
    container.appendChild(p);
  }
}

function loadConfig() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_CONFIG_KEY));
    if (saved && saved.binId && saved.masterKey) return saved;
    return { ...DEFAULT_CONFIG };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

function isJsonBinConfigured() {
  return Boolean(config.binId && config.masterKey);
}

function updateConnectionUI() {
  if (isJsonBinConfigured()) {
    connectionDot.classList.add('connected');
    connectionText.textContent = `JSONBin: ${config.binId.slice(0, 8)}...`;
  } else {
    connectionDot.classList.remove('connected');
    connectionText.textContent = 'Local Demo Mode';
  }
}

// Toast Notifications
function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = 'toast';
  const colors = { success: '#10b981', error: '#ef4444', info: '#818cf8' };
  toast.style.borderLeft = `3px solid ${colors[type] || colors.info}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(20px)';
    toast.style.transition = 'all 0.25s ease';
    setTimeout(() => toast.remove(), 250);
  }, 3000);
}

// JSONBin API & Local Demo Storage
async function loadUsers() {
  if (!isJsonBinConfigured()) {
    try {
      users = JSON.parse(localStorage.getItem(STORAGE_DEMO_USERS_KEY)) || [];
    } catch {
      users = [];
    }
    render();
    return;
  }

  try {
    const res = await fetch(`https://api.jsonbin.io/v3/b/${config.binId}/latest`, {
      headers: { 'X-Master-Key': config.masterKey }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    users = Array.isArray(data.record?.users) ? data.record.users : [];
    render();
    showToast('Synced with JSONBin', 'success');
  } catch (err) {
    showToast(`JSONBin sync failed: ${err.message}`, 'error');
  }
}

async function saveUsers() {
  if (!isJsonBinConfigured()) {
    localStorage.setItem(STORAGE_DEMO_USERS_KEY, JSON.stringify(users));
    render();
    return true;
  }

  try {
    const res = await fetch(`https://api.jsonbin.io/v3/b/${config.binId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Master-Key': config.masterKey
      },
      body: JSON.stringify({ users })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    render();
    return true;
  } catch (err) {
    showToast(`Failed to save to JSONBin: ${err.message}`, 'error');
    return false;
  }
}

// Helpers
function generateUUID() {
  if (crypto?.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function toLocalDatetimeValue(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function setDefaultExpiry(hours) {
  const input = document.getElementById('userExpiry');
  if (hours === 'lifetime') {
    input.value = '';
    input.disabled = true;
    input.required = false;
  } else {
    input.disabled = false;
    input.required = true;
    const target = new Date(Date.now() + Number(hours) * 3600 * 1000);
    input.value = toLocalDatetimeValue(target);
  }
}

function getUserStatus(user) {
  if (user.banned) return 'banned';
  if (user.expiresAt && new Date(user.expiresAt).getTime() <= Date.now()) return 'expired';
  return 'active';
}

function formatRemaining(expiresAt) {
  if (!expiresAt) return 'Lifetime';
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (diff <= 0) return 'Expired';
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${mins}m left`;
}

// Render Stats & Table
function render() {
  const counts = { total: users.length, active: 0, banned: 0, expired: 0 };
  users.forEach((u) => counts[getUserStatus(u)]++);

  document.getElementById('statTotal').textContent = counts.total;
  document.getElementById('statActive').textContent = counts.active;
  document.getElementById('statBanned').textContent = counts.banned;
  document.getElementById('statExpired').textContent = counts.expired;

  const query = searchInput.value.trim().toLowerCase();
  const filtered = users.filter((u) => {
    const status = getUserStatus(u);
    const matchesFilter = currentFilter === 'all' || status === currentFilter;
    const matchesQuery =
      !query ||
      u.name.toLowerCase().includes(query) ||
      u.uuid.toLowerCase().includes(query);
    return matchesFilter && matchesQuery;
  });

  userTableBody.innerHTML = '';
  emptyState.style.display = filtered.length ? 'none' : 'block';

  filtered.forEach((u, idx) => {
    const status = getUserStatus(u);
    const tr = document.createElement('tr');
    tr.style.animationDelay = `${Math.min(idx * 0.04, 0.3)}s`;

    const expiryText = u.expiresAt
      ? `${new Date(u.expiresAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}<br><span style="font-size:0.75rem;color:var(--text-muted)">${formatRemaining(u.expiresAt)}</span>`
      : '<span style="color:#34d399;font-weight:500;">Lifetime</span>';

    tr.innerHTML = `
      <td><strong>${escapeHtml(u.name)}</strong></td>
      <td>
        <span class="uuid-chip mono" title="Click to copy UUID" onclick="copyText('${u.uuid}')">
          ${u.uuid.slice(0, 13)}...
        </span>
      </td>
      <td><span class="badge badge-${status}">${status.toUpperCase()}</span></td>
      <td>${expiryText}</td>
      <td>
        <div class="actions-cell">
          <button class="btn btn-secondary btn-sm" onclick="toggleBan('${u.uuid}')">${u.banned ? 'Unban' : 'Ban'}</button>
          <button class="btn btn-secondary btn-sm" onclick="openEditExpiry('${u.uuid}')">Expiry</button>
          <button class="btn btn-danger btn-sm" onclick="deleteUser('${u.uuid}')">Delete</button>
        </div>
      </td>
    `;
    userTableBody.appendChild(tr);
  });
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

window.copyText = (text) => {
  navigator.clipboard.writeText(text);
  showToast('Copied to clipboard', 'info');
};

window.toggleBan = async (uuid) => {
  const user = users.find((u) => u.uuid === uuid);
  if (!user) return;
  user.banned = !user.banned;
  if (await saveUsers()) {
    showToast(`${user.name} ${user.banned ? 'banned' : 'unbanned'}`, user.banned ? 'error' : 'success');
  }
};

window.deleteUser = async (uuid) => {
  const user = users.find((u) => u.uuid === uuid);
  if (!user) return;
  users = users.filter((u) => u.uuid !== uuid);
  if (await saveUsers()) {
    showToast(`Deleted ${user.name}`, 'info');
  }
};

window.openEditExpiry = (uuid) => {
  const user = users.find((u) => u.uuid === uuid);
  if (!user) return;
  editingUserUuid = uuid;
  document.getElementById('expiryModalUser').textContent = `Updating expiry for ${user.name} (${user.uuid})`;
  const input = document.getElementById('editExpiryInput');
  input.value = user.expiresAt ? toLocalDatetimeValue(new Date(user.expiresAt)) : toLocalDatetimeValue(new Date(Date.now() + 7 * 86400000));
  openModal('expiryModal');
};

// Modals
function openModal(id) {
  document.getElementById(id).classList.add('open');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

// Event Bindings
function bindEvents() {
  document.getElementById('genUuidBtn').addEventListener('click', () => {
    document.getElementById('userUuid').value = generateUUID();
  });

  document.querySelectorAll('#createPresets .preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#createPresets .preset-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      setDefaultExpiry(btn.dataset.hours);
    });
  });

  document.getElementById('createUserForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('userName').value.trim();
    const uuid = document.getElementById('userUuid').value.trim();
    const expiryInput = document.getElementById('userExpiry');
    const expiresAt = expiryInput.disabled || !expiryInput.value ? null : new Date(expiryInput.value).toISOString();

    if (users.some((u) => u.uuid.toLowerCase() === uuid.toLowerCase())) {
      showToast('A user with this UUID already exists', 'error');
      return;
    }

    users.unshift({
      name,
      uuid,
      banned: false,
      expiresAt,
      createdAt: new Date().toISOString()
    });

    if (await saveUsers()) {
      showToast(`Created ${name}`, 'success');
      e.target.reset();
      document.querySelectorAll('#createPresets .preset-btn').forEach((b) => b.classList.remove('active'));
      document.querySelector('#createPresets .preset-btn[data-hours="168"]').classList.add('active');
      setDefaultExpiry(168);
    }
  });

  searchInput.addEventListener('input', render);

  document.querySelectorAll('#filterTabs .filter-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('#filterTabs .filter-tab').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      currentFilter = tab.dataset.filter;
      render();
    });
  });

  document.getElementById('syncNowBtn').addEventListener('click', loadUsers);

  document.getElementById('exportJsonBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ users }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `uuid-auth-users-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported users JSON', 'success');
  });

  // Settings Modal
  document.getElementById('openSettingsBtn').addEventListener('click', () => {
    document.getElementById('binIdInput').value = config.binId;
    document.getElementById('masterKeyInput').value = config.masterKey;
    openModal('settingsModal');
  });

  document.getElementById('saveConfigBtn').addEventListener('click', () => {
    config = {
      binId: document.getElementById('binIdInput').value.trim(),
      masterKey: document.getElementById('masterKeyInput').value.trim()
    };
    localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(config));
    updateConnectionUI();
    closeModal('settingsModal');
    loadUsers();
  });

  document.getElementById('clearConfigBtn').addEventListener('click', () => {
    config = { binId: '', masterKey: '' };
    localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(config));
    updateConnectionUI();
    closeModal('settingsModal');
    loadUsers();
    showToast('Switched to Local Demo Mode', 'info');
  });

  // Edit Expiry Modal
  document.querySelectorAll('#editPresets .preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = document.getElementById('editExpiryInput');
      if (btn.dataset.hours === 'lifetime') {
        input.value = '';
      } else {
        const target = new Date(Date.now() + Number(btn.dataset.hours) * 3600 * 1000);
        input.value = toLocalDatetimeValue(target);
      }
    });
  });

  document.getElementById('saveExpiryBtn').addEventListener('click', async () => {
    const user = users.find((u) => u.uuid === editingUserUuid);
    if (!user) return;
    const val = document.getElementById('editExpiryInput').value;
    user.expiresAt = val ? new Date(val).toISOString() : null;
    if (await saveUsers()) {
      showToast(`Updated expiry for ${user.name}`, 'success');
      closeModal('expiryModal');
    }
  });

  // Verify UUID Modal
  document.getElementById('openVerifyBtn').addEventListener('click', () => {
    document.getElementById('verifyResult').classList.remove('show');
    openModal('verifyModal');
  });

  document.getElementById('runVerifyBtn').addEventListener('click', () => {
    const uuid = document.getElementById('verifyUuidInput').value.trim().toLowerCase();
    const box = document.getElementById('verifyResult');
    const user = users.find((u) => u.uuid.toLowerCase() === uuid);

    box.classList.add('show');
    if (!user) {
      box.innerHTML = `<span class="badge badge-banned">NOT FOUND</span><p style="margin-top:8px;font-size:0.84rem;">No user registered with this System UUID.</p>`;
      return;
    }

    const status = getUserStatus(user);
    const badgeClass = status === 'active' ? 'badge-active' : status === 'banned' ? 'badge-banned' : 'badge-expired';
    const label = status === 'active' ? 'AUTHORIZED' : status.toUpperCase();
    box.innerHTML = `
      <span class="badge ${badgeClass}">${label}</span>
      <p style="margin-top:8px;font-size:0.85rem;"><strong>User:</strong> ${escapeHtml(user.name)}</p>
      <p style="font-size:0.82rem;color:var(--text-secondary);"><strong>Expiry:</strong> ${user.expiresAt ? new Date(user.expiresAt).toLocaleString() : 'Lifetime'}</p>
    `;
  });

  // Snippets Modal
  document.getElementById('openSnippetBtn').addEventListener('click', () => {
    renderSnippet();
    openModal('snippetModal');
  });

  document.querySelectorAll('#snippetTabs .filter-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('#snippetTabs .filter-tab').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      currentSnippetLang = tab.dataset.lang;
      renderSnippet();
    });
  });

  document.getElementById('copySnippetBtn').addEventListener('click', () => {
    copyText(document.getElementById('snippetCode').textContent);
  });

  // Close Modals
  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.close));
  });
}

function renderSnippet() {
  const binId = config.binId || 'YOUR_BIN_ID';
  const key = config.masterKey || 'YOUR_X_MASTER_KEY';
  const snippets = {
    python: `import requests, subprocess
from datetime import datetime, timezone

BIN_ID = "${binId}"
MASTER_KEY = "${key}"

# Get Windows System UUID
uuid = subprocess.check_output("wmic csproduct get uuid").decode().split("\\n")[1].strip()

res = requests.get(f"https://api.jsonbin.io/v3/b/{BIN_ID}/latest", headers={"X-Master-Key": MASTER_KEY})
users = res.json()["record"].get("users", [])

user = next((u for u in users if u["uuid"].lower() == uuid.lower()), None)
if not user or user.get("banned"):
    raise SystemExit("Access Denied: Invalid or Banned UUID")
if user.get("expiresAt") and datetime.fromisoformat(user["expiresAt"].replace("Z", "+00:00")) <= datetime.now(timezone.utc):
    raise SystemExit("Access Denied: License Expired")

print(f"Authorized: {user['name']}")`,
    node: `const { execSync } = require("child_process");

const BIN_ID = "${binId}";
const MASTER_KEY = "${key}";

async function verifySystem() {
  const uuid = execSync("wmic csproduct get uuid").toString().split("\\n")[1].trim();
  const res = await fetch(\`https://api.jsonbin.io/v3/b/\${BIN_ID}/latest\`, {
    headers: { "X-Master-Key": MASTER_KEY }
  });
  const { record } = await res.json();
  const user = (record.users || []).find(u => u.uuid.toLowerCase() === uuid.toLowerCase());

  if (!user || user.banned) throw new Error("Access Denied: Invalid or Banned");
  if (user.expiresAt && new Date(user.expiresAt) <= new Date()) throw new Error("Access Denied: Expired");
  console.log("Authorized:", user.name);
}
verifySystem();`,
    powershell: `$BinId = "${binId}"
$MasterKey = "${key}"
$Uuid = (Get-CimInstance Win32_ComputerSystemProduct).UUID

$Res = Invoke-RestMethod -Uri "https://api.jsonbin.io/v3/b/$BinId/latest" -Headers @{ "X-Master-Key" = $MasterKey }
$User = $Res.record.users | Where-Object { $_.uuid -eq $Uuid }

if (-not $User -or $User.banned) { Write-Error "Access Denied: Invalid or Banned"; exit 1 }
if ($User.expiresAt -and [datetime]$User.expiresAt -le (Get-Date)) { Write-Error "Access Denied: Expired"; exit 1 }
Write-Host "Authorized: $($User.name)"`
  };

  document.getElementById('snippetCode').textContent = snippets[currentSnippetLang];
}
