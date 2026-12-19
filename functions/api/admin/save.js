// Write side: validates every file, then makes ONE commit with the server-held token.
import { json, requireSession, repoOf } from '../../_lib/auth.js';
import { Repo, friendly } from '../../_lib/github.js';

const DATA_FILE = /^data\/[a-z0-9-]{1,40}\.json$/;
const IMAGE_FILE = /^assets\/img\/uploads\/[a-z0-9][a-z0-9._-]{0,80}\.(png|jpe?g|webp|gif|avif)$/;
const MAX_FILES = 40;
const MAX_JSON = 400 * 1024;
const MAX_IMAGE_B64 = 4 * 1024 * 1024;

export async function onRequestPost({ request, env }) {
  const denied = await requireSession(request, env, { write: true });
  if (denied) return denied;

  let body;
  try { body = await request.json(); } catch { return json({ error: 'Invalid request.' }, 400); }
  const input = Array.isArray(body?.files) ? body.files : [];
  if (!input.length || input.length > MAX_FILES) return json({ error: 'Nothing to save, or too many files.' }, 400);

  const files = [];
  for (const f of input) {
    const path = String(f?.path || '');
    if (DATA_FILE.test(path)) {
      const content = String(f.content ?? '');
      if (content.length > MAX_JSON) return json({ error: `${path} is too large.` }, 400);
      try { JSON.parse(content); } catch { return json({ error: `${path} is not valid JSON.` }, 400); }
      files.push({ path, content });
    } else if (IMAGE_FILE.test(path)) {
      const base64 = String(f.base64 ?? '');
      if (!base64 || base64.length > MAX_IMAGE_B64 || !/^[A-Za-z0-9+/=]+$/.test(base64)) return json({ error: `${path}: invalid or too large image.` }, 400);
      files.push({ path, base64 });
    } else {
      return json({ error: `${path} cannot be changed from the admin.` }, 400);
    }
  }
  const message = String(body.message || 'content: update via admin').replace(/[\r\n]+/g, ' ').slice(0, 120);

  try {
    const commit = await new Repo(repoOf(env), env.GITHUB_TOKEN).commit(files, message);
    return json({ ok: true, ...commit });
  } catch (err) {
    return json({ error: friendly(err) }, err.status && err.status >= 400 && err.status < 500 ? err.status : 502);
  }
}
