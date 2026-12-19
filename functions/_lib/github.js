// Server-side GitHub client. The token never leaves the server.

const API = 'https://api.github.com';
const encodePath = (p) => p.split('/').map(encodeURIComponent).join('/');

export class GitHubFail extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export class Repo {
  constructor({ owner, repo, branch }, token) {
    this.branch = branch;
    this.token = token;
    this.base = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  }

  async request(path, { method = 'GET', body, accept = 'application/vnd.github+json' } = {}) {
    const res = await fetch(API + path, {
      method,
      headers: {
        Authorization: `Bearer ${this.token}`,
        Accept: accept,
        'User-Agent': 'portfolio-admin',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      let message = res.statusText;
      try { message = (await res.json()).message || message; } catch { /* not JSON */ }
      throw new GitHubFail(res.status, message);
    }
    return res;
  }

  async verify() {
    const repo = await (await this.request(this.base)).json();
    if (!repo.permissions?.push) throw new GitHubFail(403, 'The server token can read the repository but cannot write to it. Give it "Contents: Read and write".');
    await this.request(`${this.base}/git/ref/heads/${encodePath(this.branch)}`);
    return { fullName: repo.full_name };
  }

  async readFile(path) {
    const res = await this.request(`${this.base}/contents/${encodePath(path)}?ref=${encodeURIComponent(this.branch)}`, { accept: 'application/vnd.github.raw+json' });
    return res.text();
  }

  async listDir(path) {
    try {
      const items = await (await this.request(`${this.base}/contents/${encodePath(path)}?ref=${encodeURIComponent(this.branch)}`)).json();
      return Array.isArray(items) ? items.map((i) => ({ name: i.name, path: i.path, type: i.type, size: i.size })) : [];
    } catch (err) {
      if (err.status === 404) return [];
      throw err;
    }
  }

  async commit(files, message) {
    const ref = await (await this.request(`${this.base}/git/ref/heads/${encodePath(this.branch)}`)).json();
    const parentSha = ref.object.sha;
    const parent = await (await this.request(`${this.base}/git/commits/${parentSha}`)).json();
    const tree = [];
    for (const f of files) {
      if (f.base64) {
        const blob = await (await this.request(`${this.base}/git/blobs`, { method: 'POST', body: { content: f.base64, encoding: 'base64' } })).json();
        tree.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha });
      } else {
        tree.push({ path: f.path, mode: '100644', type: 'blob', content: f.content });
      }
    }
    const newTree = await (await this.request(`${this.base}/git/trees`, { method: 'POST', body: { base_tree: parent.tree.sha, tree } })).json();
    const commit = await (await this.request(`${this.base}/git/commits`, { method: 'POST', body: { message, tree: newTree.sha, parents: [parentSha] } })).json();
    await this.request(`${this.base}/git/refs/heads/${encodePath(this.branch)}`, { method: 'PATCH', body: { sha: commit.sha } });
    return { sha: commit.sha, html_url: commit.html_url };
  }
}

export function friendly(err) {
  const s = err.status;
  if (s === 401) return 'GitHub rejected the server token (401). Replace GITHUB_TOKEN in Cloudflare.';
  if (s === 403) return `GitHub refused the request (403). The server token needs "Contents: Read and write" on this repository. ${err.message}`;
  if (s === 404) return 'Not found on GitHub (404). Check GITHUB_OWNER, GITHUB_REPO and GITHUB_BRANCH.';
  if (s === 409 || s === 422) return `The repository changed while you were editing (${s}). Reload and apply your edit again. ${err.message}`;
  return `GitHub error ${s || ''}: ${err.message}`;
}
