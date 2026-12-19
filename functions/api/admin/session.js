import { json, configured, readSession, repoOf } from '../../_lib/auth.js';

export async function onRequestGet({ request, env }) {
  const ok = configured(env);
  const s = ok ? await readSession(request, env) : null;
  return json({ configured: ok, authed: Boolean(s), user: s ? s.u : null, repo: s ? repoOf(env) : null });
}
