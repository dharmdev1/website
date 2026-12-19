// Content store. The "database" is the set of JSON files in /data, versioned in GitHub.

export const DATA_FILES = ['site', 'projects', 'skills', 'experience', 'contact', 'chat', 'theme'];

export async function loadJson(name, base = 'data/') {
  const res = await fetch(`${base}${name}.json`, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Could not load ${name}.json (${res.status})`);
  return res.json();
}

export async function loadAll(base = 'data/') {
  const entries = await Promise.all(DATA_FILES.map(async (name) => [name, await loadJson(name, base)]));
  return Object.fromEntries(entries);
}
