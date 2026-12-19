// Minimal GitHub client. GitHub is the database: content lives in /data/*.json,
// and one publish becomes ONE commit (Git Data API), which triggers ONE Cloudflare deploy.

const API = 'https://api.github.com';

export class GitHubError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const encodePath = (p) => p.split('/').map(encodeURIComponent).join('/');

export class GitHub {
  constructor({ owner, repo, branch, token }) {
    Object.assign(this, { owner, repo, branch, token });
    this.base = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  }

  async request(path, { method = 'GET', body, accept = 'application/vnd.github+json' } = {}) {
    const res = await fetch(API + path, {
      method,
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${this.token}`,
        Accept: accept,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      let message = res.statusText;
      try { message = (await res.json()).message || message; } catch { /* not JSON */ }
      throw new GitHubError(res.status, friendly(res.status, message));
    }
    return res;
  }

  async verify() {
    const repo = await (await this.request(this.base)).json();
    if (!repo.permissions?.push) {
      throw new GitHubError(403, 'This token can read the repository but cannot write to it. Give it "Contents: Read and write".');
    }
    await this.request(`${this.base}/git/ref/heads/${encodePath(this.branch)}`);
    return repo;
  }

  async readFile(path) {
    const res = await this.request(
      `${this.base}/contents/${encodePath(path)}?ref=${encodeURIComponent(this.branch)}`,
      { accept: 'application/vnd.github.raw+json' },
    );
    return res.text();
  }

  async listDir(path) {
    try {
      const res = await this.request(`${this.base}/contents/${encodePath(path)}?ref=${encodeURIComponent(this.branch)}`);
      const items = await res.json();
      return Array.isArray(items) ? items : [];
    } catch (err) {
      if (err.status === 404) return [];
      throw err;
    }
  }

  // files: [{ path, content }] for text, or [{ path, base64 }] for binary.
  async commit(files, message) {
    const ref = await (await this.request(`${this.base}/git/ref/heads/${encodePath(this.branch)}`)).json();
    const parentSha = ref.object.sha;
    const parent = await (await this.request(`${this.base}/git/commits/${parentSha}`)).json();

    const tree = [];
    for (const f of files) {
      if (f.base64) {
        const blob = await (await this.request(`${this.base}/git/blobs`, {
          method: 'POST', body: { content: f.base64, encoding: 'base64' },
        })).json();
        tree.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha });
      } else {
        tree.push({ path: f.path, mode: '100644', type: 'blob', content: f.content });
      }
    }

    const newTree = await (await this.request(`${this.base}/git/trees`, {
      method: 'POST', body: { base_tree: parent.tree.sha, tree },
    })).json();
    const commit = await (await this.request(`${this.base}/git/commits`, {
      method: 'POST', body: { message, tree: newTree.sha, parents: [parentSha] },
    })).json();
    await this.request(`${this.base}/git/refs/heads/${encodePath(this.branch)}`, {
      method: 'PATCH', body: { sha: commit.sha },
    });
    return commit;
  }
}

function friendly(status, message) {
  if (status === 401) return 'GitHub rejected the token (401). It may be wrong, expired or revoked.';
  if (status === 403 && /not accessible by personal access token|resource not accessible/i.test(message)) {
    return 'GitHub refused the save (403): this token is not allowed to write to this repository. Make a new token at github.com/settings/personal-access-tokens, choose "Only select repositories" and pick this repository, then set Permissions, Repository permissions, "Contents" to "Read and write". Then open Settings, press "Forget this device", and sign in again with the new token.';
  }
  if (status === 403) return `GitHub refused the request (403): ${message}`;
  if (status === 404) return 'Not found (404). Check the owner, repository and branch names, and that the token can access this repository.';
  if (status === 409 || status === 422) return `The repository changed while you were editing (${status}). Use "Reload from GitHub", then apply your edits again. ${message}`;
  return `GitHub error ${status}: ${message}`;
}
