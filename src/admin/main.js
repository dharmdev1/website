import { h, clear } from '../core/dom.js';
import { DATA_FILES } from '../core/store.js';
import * as vault from './vault.js';
import { GitHub } from './github.js';
import { mountEditor } from './editor.js';
import { FILES, HINTS } from './schema.js';
import { wallpaperStudio } from './studio.js';

const root = document.getElementById('admin');
const toasts = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' });
document.body.append(toasts);

const state = { gh: null, files: {}, media: [], remoteMedia: null, tab: 'site', device: 'desktop' };
const ui = {};

const pretty = (obj) => `${JSON.stringify(obj, null, 2)}\n`;
const isDirty = (id) => JSON.stringify(state.files[id].draft) !== state.files[id].orig;
const dirtyIds = () => DATA_FILES.filter(isDirty);
const hasChanges = () => dirtyIds().length > 0 || state.media.length > 0;
const labelOf = (id) => FILES.find((f) => f.id === id)?.label || id;

function toast(message, kind = 'ok', link) {
  const el = h('div', { class: `toast ${kind}` }, message,
    link ? h('a', { href: link, target: '_blank', rel: 'noopener noreferrer' }, ' View commit') : null);
  toasts.append(el);
  setTimeout(() => el.remove(), kind === 'error' ? 9000 : 6000);
}

const button = (label, props = {}) => h('button', { type: 'button', class: 'btn-a', ...props }, label);
const errorBox = () => h('div', { class: 'alert', role: 'alert', hidden: true });
function showError(box, message) {
  box.textContent = message;
  box.hidden = !message;
}

/* ------------------------------------------------------------------ */
/* Lock screen                                                         */
/* ------------------------------------------------------------------ */

function inputRow(label, name, props = {}, help) {
  const id = `g-${name}`;
  return h('div', { class: 'field' },
    h('label', { for: id }, label),
    h('input', { id, name, required: true, ...props }),
    help ? h('small', { class: 'help' }, help) : null);
}

function setupView() {
  const err = errorBox();
  const submit = h('button', { type: 'submit', class: 'btn-a primary' }, 'Encrypt and save');
  const form = h('form', { class: 'card gate', autocomplete: 'off', async onSubmit(e) {
    e.preventDefault();
    showError(err, '');
    const f = Object.fromEntries(new FormData(form));
    if (f.passphrase !== f.confirm) return showError(err, 'The two passphrases do not match.');
    submit.disabled = true;
    submit.textContent = 'Checking GitHub…';
    try {
      vault.checkPassphrase(f.passphrase);
      const cfg = { owner: f.owner.trim(), repo: f.repo.trim(), branch: f.branch.trim() || 'main', token: f.token.trim() };
      await new GitHub(cfg).verify();
      submit.textContent = 'Encrypting…';
      await vault.createVault(cfg, f.passphrase);
      form.reset();
      await startApp();
    } catch (ex) {
      showError(err, ex.message);
    } finally {
      submit.disabled = false;
      submit.textContent = 'Encrypt and save';
    }
  } },
  h('h1', {}, 'Connect your repository'),
  h('p', { class: 'lead' }, 'One-time setup on this device. Your GitHub token is encrypted with a passphrase you choose and stored only in this browser.'),
  inputRow('GitHub owner', 'owner', { placeholder: 'your-username', autocomplete: 'off' }),
  inputRow('Repository', 'repo', { placeholder: 'portfolio', autocomplete: 'off' }),
  inputRow('Branch', 'branch', { value: 'main', autocomplete: 'off' }, 'The branch Cloudflare Pages deploys from.'),
  inputRow('GitHub token', 'token', { type: 'password', autocomplete: 'off', placeholder: 'github_pat_…' },
    'Fine-grained token, only this repository, permission "Contents: Read and write".'),
  inputRow('New passphrase', 'passphrase', { type: 'password', autocomplete: 'new-password', minlength: vault.MIN_PASSPHRASE },
    `At least ${vault.MIN_PASSPHRASE} characters. It cannot be recovered, so keep it safe.`),
  inputRow('Repeat passphrase', 'confirm', { type: 'password', autocomplete: 'new-password' }),
  err,
  submit);
  return form;
}

function unlockView() {
  const err = errorBox();
  const submit = h('button', { type: 'submit', class: 'btn-a primary' }, 'Unlock');
  const form = h('form', { class: 'card gate', autocomplete: 'off', async onSubmit(e) {
    e.preventDefault();
    showError(err, '');
    submit.disabled = true;
    submit.textContent = 'Unlocking…';
    try {
      await vault.unlock(new FormData(form).get('passphrase'));
      form.reset();
      await startApp();
    } catch (ex) {
      showError(err, ex.message);
    } finally {
      submit.disabled = false;
      submit.textContent = 'Unlock';
    }
  } },
  h('h1', {}, 'Admin'),
  h('p', { class: 'lead' }, 'Enter your passphrase to decrypt the GitHub connection.'),
  inputRow('Passphrase', 'passphrase', { type: 'password', autocomplete: 'current-password', autofocus: true }),
  err,
  submit,
  h('button', {
    type: 'button', class: 'link-btn',
    onClick() {
      if (confirm('Remove the saved connection from this device? You will need your GitHub token to set it up again.')) {
        vault.forget();
      }
    },
  }, 'Forget this device'));
  return form;
}

function renderGate() {
  clear(root);
  if (!window.isSecureContext || !crypto?.subtle) {
    root.append(h('div', { class: 'card gate' }, h('h1', {}, 'Secure connection needed'),
      h('p', { class: 'lead' }, 'Encryption needs HTTPS or localhost. Open this page from your deployed site or a local server.')));
    return;
  }
  root.append(h('div', { class: 'gate-wrap' }, vault.hasVault() ? unlockView() : setupView()));
}

/* ------------------------------------------------------------------ */
/* Loading and app shell                                               */
/* ------------------------------------------------------------------ */

async function loadContent() {
  const texts = await Promise.all(DATA_FILES.map((id) => state.gh.readFile(`data/${id}.json`)));
  DATA_FILES.forEach((id, i) => {
    const parsed = JSON.parse(texts[i]);
    state.files[id] = { orig: JSON.stringify(parsed), draft: parsed };
  });
  state.media = [];
  state.remoteMedia = null;
}

async function startApp() {
  clear(root);
  root.append(h('div', { class: 'loading' }, 'Loading content from GitHub…'));
  state.gh = new GitHub(vault.getConfig());
  try {
    await loadContent();
    renderShell();
  } catch (err) {
    clear(root);
    root.append(h('div', { class: 'gate-wrap' }, h('div', { class: 'card gate' },
      h('h1', {}, 'Could not load content'),
      h('div', { class: 'alert', role: 'alert' }, err.message),
      h('p', { class: 'help' }, 'Check that data/*.json exist on the selected branch.'),
      button('Try again', { class: 'btn-a primary', onClick: startApp }),
      button('Lock', { onClick: vault.lock }))));
  }
}

function renderShell() {
  clear(root);
  const cfg = vault.getConfig();

  ui.publish = button('Save', { class: 'btn-a primary', onClick: openPublish, title: 'Save to GitHub (Ctrl+S)' });
  ui.previewToggle = button('Preview', { class: 'btn-a only-narrow', onClick() { ui.main.classList.toggle('show-preview'); } });
  const top = h('header', { class: 'a-top' },
    h('div', { class: 'brand' }, h('i', { 'aria-hidden': 'true' }, h('b'), h('b'), h('b')), 'Admin'),
    h('span', { class: 'chip-repo', title: 'Repository and branch' }, `${cfg.owner}/${cfg.repo} · ${cfg.branch}`),
    h('div', { class: 'a-actions' },
      ui.previewToggle,
      ui.publish,
      button('Lock', { onClick: vault.lock })));

  ui.saveText = h('span', {}, '');
  ui.saveBtn = button('Save changes', { class: 'btn-a primary', onClick: openPublish });
  ui.savebar = h('div', { class: 'savebar' }, ui.saveText, ui.saveBtn);

  ui.tabs = {};
  const nav = h('nav', { class: 'a-nav', 'aria-label': 'Content sections' },
    [...FILES, { id: 'media', label: 'Media' }, { id: 'settings', label: 'Settings' }].map((t) => {
      const b = h('button', { type: 'button', class: 'a-tab', onClick: () => showTab(t.id) }, t.label, h('span', { class: 'dot', hidden: true }));
      ui.tabs[t.id] = b;
      return b;
    }));

  ui.panel = h('section', { class: 'panel', 'aria-live': 'off' });
  ui.frame = h('iframe', { class: 'frame', src: '../?preview=1', title: 'Live preview of your site' });
  const deviceBtns = [['desktop', 'Desktop', '100%'], ['tablet', 'Tablet', '820px'], ['phone', 'Phone', '390px']].map(([id, label, width]) =>
    button(label, {
      class: 'btn-a small', 'aria-pressed': String(id === state.device),
      onClick() {
        state.device = id;
        ui.frame.style.width = width;
        deviceBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === this)));
      },
    }));
  ui.preview = h('aside', { class: 'preview', 'aria-label': 'Preview' },
    h('div', { class: 'preview-bar' }, h('span', {}, 'Live preview. Click any text or image to edit it.'), h('div', { class: 'seg' }, deviceBtns),
      button('Close', { class: 'btn-a small only-narrow', onClick() { ui.main.classList.remove('show-preview'); } })),
    h('div', { class: 'frame-wrap' }, ui.frame));

  ui.main = h('div', { class: 'a-main' }, ui.panel, ui.preview);
  root.append(top, h('div', { class: 'a-body' }, nav, ui.main));

  showTab(state.tab);
  refreshStatus();
}

function showTab(id) {
  state.tab = id;
  Object.entries(ui.tabs).forEach(([k, b]) => b.setAttribute('aria-current', String(k === id)));
  clear(ui.panel);
  ui.panel.scrollTop = 0;

  const file = FILES.find((f) => f.id === id);
  if (file) {
    const host = h('div', { class: 'editor' });
    ui.panel.append(
      h('div', { class: 'panel-head' },
        h('div', {}, h('h1', {}, file.label), h('p', { class: 'lead' }, file.help)),
        button('Discard changes', {
          onClick() {
            if (!isDirty(id) || !confirm(`Discard unsaved changes in "${file.label}"?`)) return;
            state.files[id].draft = JSON.parse(state.files[id].orig);
            showTab(id);
            refreshStatus();
            sendPreview();
          },
        })),
      host);
    const draft = state.files[id].draft;
    let view = draft;
    if (id === 'theme') {
      draft.background ??= { type: 'none', speed: 0.6, density: 1, intensity: 0.5, interactive: true, colors: {} };
      host.before(wallpaperStudio(draft.background, () => { refreshStatus(); schedulePreview(); }));
      // The studio edits the wallpaper, so hide that group from the generic form below it.
      view = new Proxy(draft, { ownKeys: (t) => Reflect.ownKeys(t).filter((k) => k !== 'background') });
    }
    ui.editor = mountEditor(host, view, {
      hints: HINTS[id],
      onChange: () => { refreshStatus(); schedulePreview(); },
      uploadImage: addImageFile,
      imageUrl: (path) => {
        const m = state.media.find((x) => x.path === path);
        if (m) return `data:${m.mime};base64,${m.base64}`;
        return /^https:\/\//i.test(path) ? path : `../${String(path).replace(/^\/+/, '')}`;
      },
    });
  } else if (id === 'media') {
    ui.editor = null;
    mediaView();
  } else {
    ui.editor = null;
    settingsView();
  }
  if (ui.savebar) ui.panel.append(ui.savebar);
}

function refreshStatus() {
  const dirty = dirtyIds();
  const count = dirty.length + state.media.length;
  ui.publish.textContent = count ? `Save (${count})` : 'Save';
  ui.publish.disabled = count === 0;
  if (ui.saveText) {
    ui.saveText.textContent = count ? `${count} unsaved ${count === 1 ? 'change' : 'changes'}` : 'All changes saved';
    ui.saveBtn.disabled = count === 0;
  }
  for (const id of DATA_FILES) ui.tabs[id].querySelector('.dot').hidden = !dirty.includes(id);
  ui.tabs.media.querySelector('.dot').hidden = state.media.length === 0;
}

/* ------------------------------------------------------------------ */
/* Live preview                                                        */
/* ------------------------------------------------------------------ */

let previewTimer = 0;
function sendPreview() {
  const data = Object.fromEntries(DATA_FILES.map((id) => [id, state.files[id].draft]));
  const media = Object.fromEntries(state.media.map((m) => [m.path, `data:${m.mime};base64,${m.base64}`]));
  ui.frame?.contentWindow?.postMessage({ type: 'zi-preview', data, media }, location.origin);
}
function schedulePreview() {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(sendPreview, 150);
}
window.addEventListener('message', (e) => {
  if (e.origin !== location.origin || e.source !== ui.frame?.contentWindow) return;
  if (e.data?.type === 'zi-ready') sendPreview();
  if (e.data?.type === 'zi-pick') handlePick(e.data);
});

// Clicking something in the preview jumps to its field in the editor.
const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

function strings(node, out = []) {
  if (typeof node === 'string') out.push(node);
  else if (Array.isArray(node)) node.forEach((n) => strings(n, out));
  else if (node && typeof node === 'object') Object.values(node).forEach((n) => strings(n, out));
  return out;
}

function findFileFor(test) {
  const order = [state.tab, ...DATA_FILES.filter((id) => id !== state.tab)].filter((id) => state.files[id]);
  return order.find((id) => strings(state.files[id].draft).some(test));
}

function handlePick(d) {
  ui.main.classList.remove('show-preview');
  if (d.photo) {
    if (state.tab !== 'site') showTab('site');
    setTimeout(() => ui.editor?.focusImage(''), 60);
    return;
  }
  if (d.image) {
    const m = state.media.find((x) => d.image.startsWith('data:') && d.image.endsWith(x.base64.slice(-40)));
    const path = m ? m.path : String(d.image).replace(/^(\.\.?\/)+/, '');
    const file = findFileFor((s) => s === path);
    if (!file) { toast('This image is not set in a field you can edit.', 'error'); return; }
    if (state.tab !== file) showTab(file);
    setTimeout(() => ui.editor?.focusImage(path), 60);
    return;
  }
  const want = norm(d.text);
  if (!want) return;
  const year = String(new Date().getFullYear());
  const hit = (s) => { const v = norm(s); return v === want || v === want.replace(year, '{year}') || (want.length >= 3 && v.length > 60 && v.includes(want)); };
  const file = findFileFor(hit);
  if (!file) { toast('That text is built automatically, so there is nothing to edit.', 'error'); return; }
  if (state.tab !== file) showTab(file);
  setTimeout(() => { if (!ui.editor?.focusText(d.text)) toast('Could not find that field.', 'error'); }, 60);
}


/* ------------------------------------------------------------------ */
/* Publish                                                             */
/* ------------------------------------------------------------------ */

function openPublish() {
  const dirty = dirtyIds();
  if (!dirty.length && !state.media.length) return;

  const err = errorBox();
  const msg = h('input', {
    id: 'commit-msg', type: 'text', maxlength: '120',
    value: `content: update ${dirty.map((id) => id).join(', ') || 'media'} via admin`,
  });
  const go = h('button', { type: 'button', class: 'btn-a primary' }, 'Save now');
  const cancel = button('Cancel', { onClick: () => dlg.close() });
  const dlg = h('dialog', { class: 'modal' },
    h('h2', {}, 'Save to GitHub'),
    h('p', { class: 'lead' }, 'This creates one commit. Cloudflare Pages then redeploys the site, usually within a minute.'),
    h('ul', { class: 'changes' },
      dirty.map((id) => h('li', {}, `${labelOf(id)} (data/${id}.json)`)),
      state.media.map((m) => h('li', {}, `New image: ${m.path}`))),
    h('div', { class: 'field' }, h('label', { for: 'commit-msg' }, 'Commit message'), msg),
    err,
    h('div', { class: 'modal-actions' }, cancel, go));

  go.addEventListener('click', async () => {
    showError(err, '');
    go.disabled = cancel.disabled = true;
    go.textContent = 'Saving…';
    try {
      const files = [
        ...dirty.map((id) => ({ path: `data/${id}.json`, content: pretty(state.files[id].draft) })),
        ...state.media.map((m) => ({ path: m.path, base64: m.base64 })),
      ];
      const commit = await state.gh.commit(files, msg.value.trim() || 'content: update via admin');
      dirty.forEach((id) => { state.files[id].orig = JSON.stringify(state.files[id].draft); });
      state.media = [];
      state.remoteMedia = null;
      refreshStatus();
      if (state.tab === 'media') showTab('media');
      dlg.close();
      toast('Saved. Cloudflare will redeploy in about a minute.', 'ok', commit.html_url);
    } catch (ex) {
      showError(err, ex.message);
      go.disabled = cancel.disabled = false;
      go.textContent = 'Try again';
    }
  });

  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
}

/* ------------------------------------------------------------------ */
/* Media                                                               */
/* ------------------------------------------------------------------ */

const IMAGE_TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif' };
const MAX_BYTES = 3 * 1024 * 1024;
const IMAGE_EXT = /\.(png|jpe?g|webp|gif|avif)$/i;

function toBase64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1]);
    r.onerror = () => reject(new Error(`Could not read ${file.name}`));
    r.readAsDataURL(file);
  });
}

function safeName(name) {
  const ext = name.includes('.') ? name.split('.').pop().toLowerCase() : 'png';
  const stem = name.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'image';
  return `${stem}.${ext}`;
}

// Shared by the Media tab and the "Upload image" buttons inside the editor.
async function addImageFile(file) {
  if (!IMAGE_TYPES[file.type]) { toast(`${file.name}: only PNG, JPG, WebP, GIF or AVIF images.`, 'error'); return null; }
  if (file.size > MAX_BYTES) { toast(`${file.name} is larger than 3 MB. Compress it first.`, 'error'); return null; }
  const path = `assets/img/uploads/${safeName(file.name)}`;
  const entry = { path, mime: file.type, size: file.size, base64: await toBase64(file) };
  const at = state.media.findIndex((m) => m.path === path);
  if (at >= 0) state.media[at] = entry; else state.media.push(entry);
  refreshStatus();
  schedulePreview();
  return path;
}

async function mediaView() {
  const grid = h('div', { class: 'media-grid' });
  const input = h('input', {
    type: 'file', id: 'upload', multiple: true, accept: Object.keys(IMAGE_TYPES).join(','),
    async onChange() {
      for (const file of input.files) {
        if (!IMAGE_TYPES[file.type]) { toast(`${file.name}: only PNG, JPG, WebP, GIF or AVIF images.`, 'error'); continue; }
        if (file.size > MAX_BYTES) { toast(`${file.name} is larger than 3 MB. Compress it first.`, 'error'); continue; }
        const path = `assets/img/uploads/${safeName(file.name)}`;
        const entry = { path, mime: file.type, size: file.size, base64: await toBase64(file) };
        const at = state.media.findIndex((m) => m.path === path);
        if (at >= 0) state.media[at] = entry; else state.media.push(entry);
      }
      input.value = '';
      refreshStatus();
      draw();
    },
  });

  ui.panel.append(
    h('div', { class: 'panel-head' }, h('div', {}, h('h1', {}, 'Media'),
      h('p', { class: 'lead' }, 'Upload images, then paste the path into a project\'s "Image path" field. Images go live when you publish.'))),
    h('div', { class: 'field' }, h('label', { for: 'upload' }, 'Add images (PNG, JPG, WebP, GIF, AVIF, up to 3 MB each)'), input),
    grid);

  const copy = async (path) => {
    try { await navigator.clipboard.writeText(path); toast(`Copied ${path}`); } catch { toast(path); }
  };

  function draw() {
    clear(grid);
    const pending = state.media.map((m) => h('figure', { class: 'media pending' },
      h('img', { src: `data:${m.mime};base64,${m.base64}`, alt: '' }),
      h('figcaption', {}, h('code', {}, m.path), h('span', { class: 'badge' }, 'Not published'),
        h('div', {}, button('Copy path', { class: 'btn-a small', onClick: () => copy(m.path) }),
          button('Remove', { class: 'btn-a small', onClick() { state.media = state.media.filter((x) => x !== m); refreshStatus(); draw(); } })))));
    const remote = (state.remoteMedia || []).map((f) => h('figure', { class: 'media' },
      h('img', { src: `../${f.path}`, alt: '', loading: 'lazy' }),
      h('figcaption', {}, h('code', {}, f.path), h('div', {}, button('Copy path', { class: 'btn-a small', onClick: () => copy(f.path) })))));
    const all = [...pending, ...remote];
    grid.append(...(all.length ? all : [h('p', { class: 'help' }, state.remoteMedia ? 'No images yet.' : 'Loading images…')]));
  }

  draw();
  if (!state.remoteMedia) {
    try {
      state.remoteMedia = (await state.gh.listDir('assets/img/uploads')).filter((f) => f.type === 'file' && IMAGE_EXT.test(f.name));
    } catch (err) {
      state.remoteMedia = [];
      toast(err.message, 'error');
    }
    if (state.tab === 'media') draw();
  }
}

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

function settingsView() {
  const cfg = vault.getConfig();

  const verify = button('Test connection', {
    async onClick() {
      verify.disabled = true;
      try { await state.gh.verify(); toast('Connected. The token can read and write this repository.'); } catch (e) { toast(e.message, 'error'); }
      verify.disabled = false;
    },
  });

  const tokenErr = errorBox();
  const tokenForm = h('form', { class: 'card', autocomplete: 'off', async onSubmit(e) {
    e.preventDefault();
    showError(tokenErr, '');
    const token = new FormData(tokenForm).get('token').trim();
    try {
      const next = { ...vault.getConfig(), token };
      await new GitHub(next).verify();
      await vault.updateConfig({ token });
      state.gh = new GitHub(next);
      tokenForm.reset();
      toast('Token replaced and re-encrypted.');
    } catch (ex) { showError(tokenErr, ex.message); }
  } }, h('h2', {}, 'Replace GitHub token'),
  inputRow('New token', 'token', { type: 'password', autocomplete: 'off', placeholder: 'github_pat_…' }), tokenErr,
  h('button', { type: 'submit', class: 'btn-a' }, 'Verify and save'));

  const passErr = errorBox();
  const passForm = h('form', { class: 'card', autocomplete: 'off', async onSubmit(e) {
    e.preventDefault();
    showError(passErr, '');
    const f = Object.fromEntries(new FormData(passForm));
    if (f.next !== f.again) return showError(passErr, 'The new passphrases do not match.');
    try {
      await vault.changePassphrase(f.current, f.next);
      passForm.reset();
      toast('Passphrase changed.');
    } catch (ex) { showError(passErr, ex.message); }
  } }, h('h2', {}, 'Change passphrase'),
  inputRow('Current passphrase', 'current', { type: 'password', autocomplete: 'current-password' }),
  inputRow('New passphrase', 'next', { type: 'password', autocomplete: 'new-password', minlength: vault.MIN_PASSPHRASE }),
  inputRow('Repeat new passphrase', 'again', { type: 'password', autocomplete: 'new-password' }),
  passErr, h('button', { type: 'submit', class: 'btn-a' }, 'Change passphrase'));

  ui.panel.append(
    h('div', { class: 'panel-head' }, h('div', {}, h('h1', {}, 'Settings'), h('p', { class: 'lead' }, 'Connection, security and backups.'))),
    h('div', { class: 'card' }, h('h2', {}, 'Connection'),
      h('dl', { class: 'facts' }, h('dt', {}, 'Repository'), h('dd', {}, `${cfg.owner}/${cfg.repo}`), h('dt', {}, 'Branch'), h('dd', {}, cfg.branch), h('dt', {}, 'Token'), h('dd', {}, 'Encrypted in this browser (AES-256-GCM)')),
      h('div', { class: 'row' }, verify,
        button('Reload from GitHub', {
          async onClick() {
            if (hasChanges() && !confirm('This replaces your unpublished changes with what is on GitHub. Continue?')) return;
            try { await loadContent(); showTab('settings'); refreshStatus(); sendPreview(); toast('Reloaded from GitHub.'); } catch (e) { toast(e.message, 'error'); }
          },
        }))),
    tokenForm,
    passForm,
    h('div', { class: 'card' }, h('h2', {}, 'Backup'),
      h('p', { class: 'help' }, 'Download all current content (including unpublished edits) as one JSON file.'),
      button('Download backup', {
        onClick() {
          const blob = new Blob([pretty(Object.fromEntries(DATA_FILES.map((id) => [id, state.files[id].draft])))], { type: 'application/json' });
          const a = h('a', { href: URL.createObjectURL(blob), download: `portfolio-backup-${new Date().toISOString().slice(0, 10)}.json` });
          document.body.append(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        },
      })),
    h('div', { class: 'card' }, h('h2', {}, 'Security'),
      h('ul', { class: 'notes' },
        h('li', {}, 'The token is encrypted with a key derived from your passphrase (PBKDF2, 310,000 rounds). It is never written to the repository.'),
        h('li', {}, 'The session locks after 15 minutes without activity.'),
        h('li', {}, 'Anyone who can open /admin still needs your passphrase and, to publish, a valid token. For an extra gate, protect /admin/* with Cloudflare Access.')),
      h('div', { class: 'row' }, button('Lock now', { onClick: vault.lock }),
        button('Forget this device', {
          class: 'btn-a danger',
          onClick() { if (confirm('Remove the saved connection from this device?')) vault.forget(); },
        }))));
}

/* ------------------------------------------------------------------ */
/* Boot                                                                */
/* ------------------------------------------------------------------ */

vault.onLock(() => {
  state.files = {};
  state.media = [];
  state.gh = null;
  renderGate();
});

window.addEventListener('beforeunload', (e) => {
  if (vault.isUnlocked() && hasChanges()) e.preventDefault();
});
window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && vault.isUnlocked() && ui.publish) {
    e.preventDefault();
    openPublish();
  }
});

renderGate();
