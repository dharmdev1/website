// Cloudflare Pages Function: POST /api/contact
// Sends the visitor's message to you by email through Resend (https://resend.com).
// Settings live in Cloudflare Pages -> Settings -> Environment variables (never in the repo):
//   RESEND_API_KEY  (secret)  your Resend API key
//   CONTACT_TO                the address that should receive messages
//   CONTACT_FROM    (optional) default "Portfolio <onboarding@resend.dev>"

const MAX = { name: 100, email: 200, message: 4000 };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const oneLine = (s) => String(s).replace(/[\r\n]+/g, ' ').trim();

export async function onRequestPost({ request, env }) {
  // Only accept posts from this site itself.
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return json({ error: 'forbidden' }, 403);

  if (!env.RESEND_API_KEY || !env.CONTACT_TO) return json({ error: 'not_configured' }, 500);

  let body;
  try {
    if (Number(request.headers.get('content-length') || 0) > 20000) return json({ error: 'too_large' }, 413);
    body = await request.json();
  } catch {
    return json({ error: 'bad_request' }, 400);
  }

  // Bots fill the hidden field. Pretend it worked.
  if (body.website) return json({ ok: true });

  const name = oneLine(body.name ?? '');
  const email = oneLine(body.email ?? '');
  const message = String(body.message ?? '').trim();

  if (!name || !email || !message) return json({ error: 'missing_fields' }, 400);
  if (name.length > MAX.name || email.length > MAX.email || message.length > MAX.message) return json({ error: 'too_long' }, 400);
  if (!EMAIL.test(email)) return json({ error: 'bad_email' }, 400);

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: env.CONTACT_FROM || 'Portfolio <onboarding@resend.dev>',
      to: [env.CONTACT_TO],
      reply_to: email,
      subject: `New message from ${name}`,
      text: `From: ${name} <${email}>\n\n${message}`,
      html: `<p><b>From:</b> ${esc(name)} &lt;${esc(email)}&gt;</p><p style="white-space:pre-wrap">${esc(message)}</p>`,
    }),
  });

  if (!res.ok) return json({ error: 'send_failed' }, 502);
  return json({ ok: true });
}

export const onRequest = () => json({ error: 'method_not_allowed' }, 405);
