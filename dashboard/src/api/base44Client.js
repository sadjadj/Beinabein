// Replaces the @base44/sdk client. Talks to beinabein-api instead of Base44's
// hosted backend, over the same call shape every page already uses
// (base44.entities.X.list/get/create/..., base44.auth.*) — so this file is the
// only thing that changed, no page needed to change with it.
//
// Admin auth is still HTTP Basic under the hood (same server-side check as
// before), but the dashboard now has its own Login page instead of relying on
// the browser's native Basic Auth popup — see auth.login() below. The
// credential lives in localStorage (persists across browser restarts, so
// admins aren't asked to log in every visit) and gets attached to every
// request; logout() is the only thing that clears it.
const API_BASE = '/api';
const CREDENTIAL_KEY = 'beinabein_admin_credential'; // localStorage: base64("user:pass")

function getStoredCredential() {
  try { return localStorage.getItem(CREDENTIAL_KEY); } catch { return null; }
}

// Entity reads are remembered for a short while, so moving between pages doesn't
// re-download the same tables. Any write clears everything: simplest way to never
// show stale data after an edit here. Edits by another admin or public sign-ups
// show up after CACHE_MS or a page reload.
const CACHE_MS = 30 * 1000;
const readCache = new Map(); // key -> { at, promise }
export function clearReadCache() { readCache.clear(); }

async function request(method, path, body) {
  const isRead = path.startsWith('/entities/') && (method === 'GET' || path.endsWith('/filter'));
  if (!isRead) {
    if (method !== 'GET') readCache.clear();
    return send(method, path, body);
  }
  const key = `${method} ${path} ${body !== undefined ? JSON.stringify(body) : ''}`;
  let hit = readCache.get(key);
  if (!hit || Date.now() - hit.at > CACHE_MS) {
    hit = { at: Date.now(), promise: send(method, path, body) };
    readCache.set(key, hit);
    hit.promise.catch(() => readCache.get(key) === hit && readCache.delete(key));
  }
  // A copy, so a page sorting or editing its result can't change what the next page gets.
  return structuredClone(await hit.promise);
}

async function send(method, path, body) {
  const credential = getStoredCredential();
  const headers = body !== undefined ? { 'Content-Type': 'application/json' } : {};
  if (credential) headers.Authorization = `Basic ${credential}`;

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  const payload = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(payload?.error || res.statusText);
    err.status = res.status;
    throw err;
  }
  return payload;
}

function makeEntityClient(name) {
  return {
    // No limit = every row (the server no longer caps silently). Pass one only
    // when you genuinely want "the latest N", never as a stand-in for "all".
    list: (sort, limit) => {
      const params = new URLSearchParams();
      if (sort) params.set('sort', sort);
      if (limit) params.set('limit', limit);
      const qs = params.toString();
      return request('GET', `/entities/${name}${qs ? `?${qs}` : ''}`);
    },
    get: (id) => request('GET', `/entities/${name}/${encodeURIComponent(id)}`),
    create: (data) => request('POST', `/entities/${name}`, data),
    bulkCreate: (records) => request('POST', `/entities/${name}/bulk`, records),
    // Per-record partial patch, unlike bulkCreate's full-replace upsert —
    // reuses the same PUT (shallow-merge) the single update() call makes,
    // just fired once per record.
    bulkUpdate: (records) => Promise.all(records.map(({ id, ...patch }) => request('PUT', `/entities/${name}/${encodeURIComponent(id)}`, patch))),
    filter: (query) => request('POST', `/entities/${name}/filter`, query),
    update: (id, patch) => request('PUT', `/entities/${name}/${encodeURIComponent(id)}`, patch),
    updateMany: (filter, update) => request('PATCH', `/entities/${name}/many`, { filter, set: update?.$set ?? update }),
    delete: (id) => request('DELETE', `/entities/${name}/${encodeURIComponent(id)}`),
    deleteMany: (filter) => request('DELETE', `/entities/${name}/many`, filter),
  };
}

// Mirrors base44/entities/*.jsonc (also the backend's allowlist) — kept as a
// plain list here since a browser bundle can't read the filesystem at
// runtime. Re-sync both lists if entities are added/removed.
export const ENTITY_NAMES = [
  'Application', 'Artist', 'Brand', 'CafeTag', 'Call', 'Category', 'Club', 'CustomIncome', 'Event',
  'EventPlan', 'EventPurchase', 'Expense', 'ExpenseCategory', 'Facilitator', 'GreenhouseCategory',
  'GreenhouseItem', 'GreenhousePurchase', 'Group', 'GroupPlan', 'GroupPurchase',
  'GroupSession', 'InventoryItem', 'ItemPurchase', 'Person', 'Returns',
  'SalesEvent', 'SalesEventCategory', 'SalesEventItem', 'SalesEventPurchase',
  'Space', 'StoreCategory', 'StoreItem', 'StorePurchase', 'User', 'Workshop',
  'WorkshopPlan', 'WorkshopPurchase', 'WorkshopSession', 'WorkspaceOrder',
  'WorkspaceSubscription',
];

const entities = {};
for (const name of ENTITY_NAMES) entities[name] = makeEntityClient(name);

export const base44 = {
  entities,
  files: {
    // Uploaded files (resume PDFs) need the admin credential, so a plain <a href> won't do:
    // fetch with auth, then hand the bytes to the browser as a download.
    async download(id, filename) {
      const credential = getStoredCredential();
      const res = await fetch(`${API_BASE}/files/${encodeURIComponent(id)}`, { headers: credential ? { Authorization: `Basic ${credential}` } : {} });
      if (!res.ok) throw new Error(res.status === 404 ? 'فایل پیدا نشد' : res.statusText);
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = filename || 'resume.pdf';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    // Club poster (JPG/PNG/WebP ≤3MB) → { id, url }; the url is public.
    async uploadImage(file) {
      const credential = getStoredCredential();
      const res = await fetch(`${API_BASE}/images`, {
        method: 'POST',
        headers: { 'Content-Type': file.type, ...(credential ? { Authorization: `Basic ${credential}` } : {}) },
        body: file,
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok) throw new Error(payload?.error || 'بارگذاری عکس ناموفق بود');
      return payload;
    },
  },
  stats: {
    // [{ workshop_id, purchase_count, total_amount, paid_amount }]
    workshopRegistrations: () => request('GET', '/stats/workshop-registrations'),
  },
  auth: {
    async me() {
      const { user, mustChangePassword } = await request('GET', '/me');
      return { role: 'admin', email: user, mustChangePassword };
    },
    async isAuthenticated() {
      try {
        await request('GET', '/me');
        return true;
      } catch {
        return false;
      }
    },
    // Tests a candidate username/password against the real backend (does NOT
    // use the stored credential — that's the point, there isn't one yet) and,
    // on success, stores it so every future request() call sends it. Ceiling:
    // no server-side session, so there's no "log out everywhere" — logout()
    // just forgets the credential on this device.
    async login(username, password) {
      const credential = btoa(`${username}:${password}`);
      const res = await fetch(`${API_BASE}/me`, { headers: { Authorization: `Basic ${credential}` } });
      if (!res.ok) {
        const err = new Error('نام کاربری یا رمز عبور اشتباه است');
        err.status = res.status;
        throw err;
      }
      localStorage.setItem(CREDENTIAL_KEY, credential);
      const { user, mustChangePassword } = await res.json();
      return { role: 'admin', email: user, mustChangePassword };
    },
    logout() {
      readCache.clear();
      try { localStorage.removeItem(CREDENTIAL_KEY); } catch { /* ignore */ }
    },
    // currentPassword is checked server-side independently of the stored
    // credential — closes the gap where an already-unlocked/logged-in device
    // could otherwise change the password without whoever's using it knowing
    // it. On success, re-derives the stored credential with the new password
    // so this device stays logged in (otherwise the very next request would
    // 401 against the now-stale stored one).
    async changePassword(currentPassword, newPassword) {
      await request('PATCH', '/admin/password', { currentPassword, newPassword });
      const credential = getStoredCredential();
      const username = credential ? atob(credential).split(':')[0] : null;
      if (username) localStorage.setItem(CREDENTIAL_KEY, btoa(`${username}:${newPassword}`));
    },
    // Base44-template auth flows, not supported by this backend — nothing
    // calls these anymore now that Register/ForgotPassword/OAuthConsent pages
    // are gone, kept only so a stray call fails loudly instead of silently.
    loginViaEmailPassword() { throw new Error('unsupported: use auth.login(username, password)'); },
    loginWithProvider() { throw new Error('unsupported'); },
    register() { throw new Error('unsupported'); },
    resendOtp() { throw new Error('unsupported'); },
    resetPassword() { throw new Error('unsupported'); },
    resetPasswordRequest() { throw new Error('unsupported'); },
    verifyOtp() { throw new Error('unsupported'); },
    setToken() {},
    redirectToLogin() {},
  },
};
