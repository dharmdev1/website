// Read side of the admin API: one data file, or the list of uploaded images.
import { json, requireSession, repoOf } from '../../_lib/auth.js';
import { Repo, friendly } from '../../_lib/github.js';

const DATA_FILE = /^data\/[a-z0-9-]{1,40}\.json$/;

export async function onRequestGet({ request, env }) {
  const denied = await requireSession(request, env);
  if (denied) return denied;
  const url = new URL(request.url);
  const repo = new Repo(repoOf(env), env.GITHUB_TOKEN);
  try {
    if (url.searchParams.get('verify')) return json(await repo.verify());
    const file = url.searchParams.get('file');
    if (file) {
      if (!DATA_FILE.test(file)) return json({ error: 'That file cannot be read here.' }, 400);
      return json({ content: await repo.readFile(file) });
    }
    if (url.searchParams.get('uploads')) return json({ items: await repo.listDir('assets/img/uploads') });
    return json({ error: 'Nothing requested.' }, 400);
  } catch (err) {
    return json({ error: friendly(err) }, err.status && err.status >= 400 && err.status < 500 ? err.status : 502);
  }
}
