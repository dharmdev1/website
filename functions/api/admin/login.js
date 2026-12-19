import { json, configured, guardWrite, verifyPassword, safeEqual, makeSession, sessionCookie, tooMany, noteFailure, clearFailures, sleep } from '../../_lib/auth.js';

export async function onRequestPost({ request, env }) {
  const bad = guardWrite(request);
  if (bad) return bad;
  if (!configured(env)) return json({ error: 'The admin server is not configured yet. See the README.' }, 503);

  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  if (tooMany(ip)) return json({ error: 'Too many attempts. Wait 15 minutes and try again.' }, 429);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'Invalid request.' }, 400); }
  const username = String(body?.username ?? '').slice(0, 200);
  const password = String(body?.password ?? '').slice(0, 500);

  // Always run both checks so timing does not reveal which part was wrong.
  const userOk = safeEqual(username, env.ADMIN_USER);
  const passOk = await verifyPassword(password, env.ADMIN_PASSWORD_HASH);
  if (!(userOk && passOk)) {
    noteFailure(ip);
    await sleep(700);
    return json({ error: 'Wrong username or password.' }, 401);
  }
  clearFailures(ip);
  return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(await makeSession(env, env.ADMIN_USER)) });
}
