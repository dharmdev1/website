// Option 2 client: talks to the /api/admin/* functions. The GitHub token lives on the server,
// so nothing secret is ever stored or held in this browser. Same methods as the GitHub class.

const H = { 'X-Admin': '1' };

async function call(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api/admin/${path}`, {
    method,
    cache: 'no-store',
    credentials: 'same-origin',
    headers: { ...H, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = {};
  try { data = await res.json(); } catch { /* not JSON */ }
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status}).`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function getSession() {
  try {
    const res = await fetch('/api/admin/session', { cache: 'no-store', credentials: 'same-origin' });
    if (!res.ok || !(res.headers.get('content-type') || '').includes('json')) return { configured: false, authed: false };
    return await res.json();
  } catch {
    return { configured: false, authed: false };
  }
}

export const login = (username, password) => call('login', { method: 'POST', body: { username, password } });
export const logout = () => call('logout', { method: 'POST' });

export class ServerRepo {
  constructor(info) { this.info = info; }
  verify() { return call('repo?verify=1'); }
  async readFile(path) { return (await call(`repo?file=${encodeURIComponent(path)}`)).content; }
  async listDir(path) {
    if (path !== 'assets/img/uploads') return [];
    return (await call('repo?uploads=1')).items;
  }
  commit(files, message) { return call('save', { method: 'POST', body: { files, message } }); }
}
