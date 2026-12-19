// Shared helpers for the admin API: password check, signed session cookie, request guards.
// Secrets come from Cloudflare environment variables, never from the repository.

const enc = new TextEncoder();
export const COOKIE = 'zi_admin';
export const SESSION_SECONDS = 8 * 60 * 60;
export const PBKDF2_ITERATIONS = 100000; // Cloudflare Workers allows at most 100,000

const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const b64url = (bytes) => b64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64url = (s) => unb64(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));

export function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
}

export function configured(env) {
  return Boolean(env.GITHUB_TOKEN && env.ADMIN_USER && env.ADMIN_PASSWORD_HASH && env.SESSION_SECRET && String(env.SESSION_SECRET).length >= 32);
}

export const repoOf = (env) => ({
  owner: env.GITHUB_OWNER || 'dharmdev1',
  repo: env.GITHUB_REPO || 'website',
  branch: env.GITHUB_BRANCH || 'main',
});

// Constant-time comparison of two byte arrays or strings.
export function safeEqual(a, b) {
  const x = typeof a === 'string' ? enc.encode(a) : a;
  const y = typeof b === 'string' ? enc.encode(b) : b;
  let diff = x.length ^ y.length;
  const n = Math.max(x.length, y.length);
  for (let i = 0; i < n; i += 1) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
}

export async function hashPassword(password, saltBytes, iterations = PBKDF2_ITERATIONS) {
  const salt = saltBytes || crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
  return `pbkdf2$sha256$${iterations}$${b64(salt)}$${b64(bits)}`;
}

export async function verifyPassword(password, stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 5 || parts[0] !== 'pbkdf2' || parts[1] !== 'sha256') return false;
  const iterations = Number(parts[2]);
  if (!Number.isInteger(iterations) || iterations < 1000 || iterations > PBKDF2_ITERATIONS) return false;
  try {
    const again = await hashPassword(password, unb64(parts[3]), iterations);
    return safeEqual(again.split('$')[4], parts[4]);
  } catch {
    return false;
  }
}

async function hmacKey(secret) {
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function makeSession(env, user) {
  const payload = b64url(enc.encode(JSON.stringify({ u: user, exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS })));
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(env.SESSION_SECRET), enc.encode(payload));
  return `${payload}.${b64url(sig)}`;
}

export async function readSession(request, env) {
  if (!configured(env)) return null;
  const raw = (request.headers.get('Cookie') || '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`));
  if (!raw) return null;
  const token = raw.slice(COOKIE.length + 1);
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  try {
    const ok = await crypto.subtle.verify('HMAC', await hmacKey(env.SESSION_SECRET), unb64url(sig), enc.encode(payload));
    if (!ok) return null;
    const data = JSON.parse(new TextDecoder().decode(unb64url(payload)));
    if (!data.exp || data.exp < Date.now() / 1000) return null;
    if (!safeEqual(String(data.u), String(env.ADMIN_USER))) return null;
    return data;
  } catch {
    return null;
  }
}

export const sessionCookie = (token, maxAge = SESSION_SECONDS) =>
  `${COOKIE}=${token}; Path=/api/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;

// Same-origin and custom-header check for requests that change something.
export function guardWrite(request) {
  const origin = request.headers.get('Origin');
  if (!origin || origin !== new URL(request.url).origin) return json({ error: 'Cross-origin requests are not allowed.' }, 403);
  if (request.headers.get('X-Admin') !== '1') return json({ error: 'Missing header.' }, 403);
  return null;
}

// Returns a Response when the caller is not allowed in, otherwise null.
export async function requireSession(request, env, { write = false } = {}) {
  if (!configured(env)) return json({ error: 'The admin server is not configured yet. See the README.' }, 503);
  if (write) {
    const bad = guardWrite(request);
    if (bad) return bad;
  }
  const s = await readSession(request, env);
  return s ? null : json({ error: 'Please sign in.' }, 401);
}

// Slows brute force. Memory is per Worker instance, so it is a speed bump; the PBKDF2 cost and the fixed delay do the rest.
const attempts = new Map();
export function tooMany(ip) {
  const now = Date.now();
  const rec = (attempts.get(ip) || []).filter((t) => now - t < 15 * 60 * 1000);
  attempts.set(ip, rec);
  if (attempts.size > 500) attempts.clear();
  return rec.length >= 8;
}
export const noteFailure = (ip) => { attempts.set(ip, [...(attempts.get(ip) || []), Date.now()]); };
export const clearFailures = (ip) => attempts.delete(ip);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
