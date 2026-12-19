import { json, guardWrite, sessionCookie } from '../../_lib/auth.js';

export async function onRequestPost({ request }) {
  const bad = guardWrite(request);
  if (bad) return bad;
  return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie('', 0) });
}
