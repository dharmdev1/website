import { h, clear } from '../core/dom.js';
import { DATA_FILES } from '../core/store.js';
import * as vault from './vault.js';
import { GitHub } from './github.js';
import * as remote from './remote.js';
import { mountEditor } from './editor.js';
import { FILES, HINTS } from './schema.js';
import { wallpaperStudio } from './studio.js';

const root = document.getElementById('admin');
const toasts = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' });
document.body.append(toasts);

const state = { gh: null, mode: 'vault', session: null, files: {}, media: [], remoteMedia: null, tab: 'wallpaper', device: 'desktop' };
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


function loginView() {
  const err = errorBox();
  const submit = h('button', { type: 'submit', class: 'btn-a primary' }, 'Sign in');
  const form = h('form', { class: 'card gate', autocomplete: 'on', async onSubmit(e) {
    e.preventDefault();
    showError(err, '');
    const f = Object.fromEntries(new FormData(form));
    submit.disabled = true;
    submit.textContent = 'Signing in…';
    try {
      await remote.login(f.username, f.password);
      form.reset();
      state.session = await remote.getSession();
      await startApp();
    } catch (ex) {
      showError(err, ex.message);
    } finally {
      submit.disabled = false;
      submit.textContent = 'Sign in';
    }
  } },
  h('h1', {}, 'Admin'),
  h('p', { class: 'lead' }, 'Sign in to edit your portfolio.'),
  inputRow('Username', 'username', { autocomplete: 'username', autofocus: true }),
  inputRow('Password', 'password', { type: 'password', autocomplete: 'current-password' }),
  err,
  submit);
  return form;
}

function notConfiguredView() {
  return h('div', { class: 'card gate' },
    h('h1', {}, 'Sign-in is not set up yet'),
    h('p', { class: 'lead' }, 'The username and password login needs a few settings in Cloudflare Pages (one time, about five minutes). The steps are in the README under "Admin login".'),
    h('p', { class: 'help' }, 'Until then you can connect with a GitHub token that stays encrypted in this browser.'),
    button('Use a GitHub token in this browser instead', {
      class: 'btn-a primary',
      onClick() { clear(root); root.append(h('div', { class: 'gate-wrap' }, vault.hasVault() ? unlockView() : setupView())); },
    }));
}

async function renderGate() {
  clear(root);
  if (!window.isSecureContext) {
    root.append(h('div', { class: 'card gate' }, h('h1', {}, 'Secure connection needed'),
      h('p', { class: 'lead' }, 'Open this page from your deployed site (https) or a local server.')));
    return;
  }
  root.append(h('div', { class: 'loading' }, 'Checking sign-in…'));
  const sess = await remote.getSession();
  state.session = sess;
  clear(root);
  if (sess.configured && sess.authed) { await startApp(); return; }
  root.append(h('div', { class: 'gate-wrap' }, sess.configured ? loginView() : notConfiguredView()));
}

async function signOut() {
  if (state.mode === 'server') { try { await remote.logout(); } catch { /* already gone */ } }
  state.files = {}; state.media = []; state.gh = null; state.session = null;
  if (state.mode === 'vault') vault.lock(); else renderGate();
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

const repoInfo = () => (state.mode === 'server' ? state.session?.repo : vault.getConfig()) || {};

async function startApp() {
  clear(root);
  root.append(h('div', { class: 'loading' }, 'Loading content from GitHub…'));
  if (state.session?.authed) { state.mode = 'server'; state.gh = new remote.ServerRepo(state.session); }
  else { state.mode = 'vault'; state.gh = new GitHub(vault.getConfig()); }
  try {
    await loadContent();
    renderShell();
  } catch (err) {
    clear(root);
    if (err.status === 401) { renderGate(); return; }
    root.append(h('div', { class: 'gate-wrap' }, h('div', { class: 'card gate' },
      h('h1', {}, 'Could not load content'),
      h('div', { class: 'alert', role: 'alert' }, err.message),
      h('p', { class: 'help' }, 'Check that data/*.json exist on the selected branch.'),
      button('Try again', { class: 'btn-a primary', onClick: startApp }),
      button('Sign out', { onClick: signOut }))));
  }
}

// Dock tabs. Each one is either a custom panel or the generic editor on one data file.
const TABS = [
  { id: 'wallpaper', label: 'Wallpaper', file: 'theme' },
  { id: 'text', label: 'Text and name', file: 'site' },
  { id: 'photo', label: 'Photo', file: 'site' },
  { id: 'links', label: 'Links and email', file: 'contact' },
  { id: 'projects', label: 'Projects', file: 'projects' },
  { id: 'skills', label: 'Skills', file: 'skills' },
  { id: 'experience', label: 'Experience', file: 'experience' },
  { id: 'chat', label: 'Vondu chat', file: 'chat' },
  { id: 'colors', label: 'Colors and mode', file: 'theme' },
  { id: 'media', label: 'Media' },
  { id: 'settings', label: 'Settings' },
];
const tabForFile = { chat: 'chat', site: 'text', contact: 'links', theme: 'colors', projects: 'projects', skills: 'skills', experience: 'experience' };
const tabMeta = (id) => TABS.find((t) => t.id === id);

function renderShell() {
  clear(root);
  const cfg = repoInfo();

  ui.publish = button('Save', { class: 'btn-a primary', onClick: openPublish, title: 'Save to GitHub (Ctrl+S)' });
  ui.saveText = h('span', { class: 'dirty' }, '');
  ui.saveBtn = null;
  const deviceBtns = [['desktop', 'Desktop', '100%'], ['tablet', 'Tablet', '820px'], ['phone', 'Phone', '390px']].map(([id, label, width]) =>
    button(label, {
      class: 'pill', 'aria-pressed': String(id === state.device),
      onClick() {
        state.device = id;
        ui.frame.style.width = width;
        deviceBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === this)));
      },
    }));
  ui.top = h('header', { class: 'a-top' },
    h('div', { class: 'brand' }, h('i', { 'aria-hidden': 'true' }, h('b'), h('b'), h('b')), 'Admin'),
    h('span', { class: 'chip-repo', title: 'Repository and branch' }, `${cfg.owner}/${cfg.repo} · ${cfg.branch}`),
    h('div', { class: 'seg' }, deviceBtns),
    h('div', { class: 'a-actions' }, ui.saveText, ui.publish, button('Sign out', { class: 'pill', onClick: signOut })));

  ui.frame = h('iframe', { class: 'frame', src: '../?preview=1', title: 'Live preview of your site' });
  ui.stage = h('div', { class: 'stage' }, ui.frame);

  ui.tabs = {};
  const tabBtns = TABS.map((t) => {
    const b = h('button', { type: 'button', class: 'tab', role: 'tab', onClick: () => showTab(t.id) }, t.label, h('span', { class: 'dot', hidden: true }));
    ui.tabs[t.id] = b;
    return b;
  });
  ui.hide = h('button', {
    type: 'button', class: 'tab', 'aria-expanded': 'true',
    onClick() {
      const c = ui.dock.classList.toggle('collapsed');
      ui.hide.textContent = c ? 'Show panel' : 'Hide panel';
      ui.hide.setAttribute('aria-expanded', String(!c));
    },
  }, 'Hide panel');
  ui.panel = h('section', { class: 'panel', 'aria-live': 'off' });
  ui.dock = h('div', { class: 'dock' },
    h('div', { class: 'tabs', role: 'tablist' }, tabBtns, h('span', { class: 'sp2' }), ui.hide),
    ui.panel);

  root.append(ui.stage, ui.top, ui.dock);
  showTab(state.tab);
  refreshStatus();
}

function showTab(id) {
  if (!tabMeta(id)) id = 'wallpaper';
  state.tab = id;
  if (ui.dock?.classList.contains('collapsed')) ui.hide.click();
  Object.entries(ui.tabs).forEach(([k, b]) => b.setAttribute('aria-selected', String(k === id)));
  clear(ui.panel);
  ui.panel.scrollTop = 0;
  ui.editor = null;

  const meta = tabMeta(id);
  const onChange = () => { refreshStatus(); schedulePreview(); };
  const editorOpts = (fileId, extra = {}) => ({
    hints: HINTS[fileId],
    onChange,
    uploadImage: addImageFile,
    imageUrl: mediaUrl,
    ...extra,
  });
  const head = (title, help, fileId) => h('div', { class: 'panel-head' },
    h('div', {}, h('h1', {}, title), help ? h('p', { class: 'lead' }, help) : null),
    fileId ? button('Discard changes', {
      class: 'pill',
      onClick() {
        if (!isDirty(fileId) || !confirm(`Discard unsaved changes in "${labelOf(fileId)}"?`)) return;
        state.files[fileId].draft = JSON.parse(state.files[fileId].orig);
        showTab(id);
        refreshStatus();
        sendPreview();
      },
    }) : null);

  if (id === 'wallpaper') {
    const draft = state.files.theme.draft;
    draft.background ??= { type: 'none', speed: 0.6, density: 1, intensity: 0.5, interactive: true, colors: {} };
    ui.panel.append(wallpaperStudio(draft.background, onChange));
  } else if (id === 'photo') {
    ui.panel.append(photoPanel(onChange));
  } else if (id === 'text') {
    const host = h('div', { class: 'editor' });
    ui.panel.append(head('Text and name', 'Your name, headline, intro, AI tags, buttons, numbers, the three role panels, menu and footer. The photo has its own tab.', 'site'), host);
    // The photo group has its own tab, so hide it from this form.
    const site = state.files.site.draft;
    const view = new Proxy(site, {
      get: (t, k) => (k === 'hero' ? new Proxy(t.hero, { ownKeys: (h2) => Reflect.ownKeys(h2).filter((x) => x !== 'photo') }) : t[k]),
    });
    ui.editor = mountEditor(host, view, editorOpts('site'));
  } else if (id === 'colors') {
    const host = h('div', { class: 'editor' });
    ui.panel.append(head('Colors and mode', 'Role colors and the default light or dark mode. Pick the wallpaper in the Wallpaper tab.', 'theme'), host);
    const view = new Proxy(state.files.theme.draft, { ownKeys: (t) => Reflect.ownKeys(t).filter((k) => k !== 'background') });
    ui.editor = mountEditor(host, view, editorOpts('theme'));
  } else if (meta.file) {
    const file = FILES.find((f) => f.id === meta.file);
    const host = h('div', { class: 'editor' });
    ui.panel.append(head(meta.label, file.help, meta.file), host);
    ui.editor = mountEditor(host, state.files[meta.file].draft, editorOpts(meta.file));
  } else if (id === 'media') {
    mediaView();
  } else {
    settingsView();
  }
}

function mediaUrl(path) {
  const m = state.media.find((x) => x.path === path);
  if (m) return `data:${m.mime};base64,${m.base64}`;
  return /^https:\/\//i.test(path) ? path : `../${String(path).replace(/^\/+/, '')}`;
}

function refreshStatus() {
  const dirty = dirtyIds();
  const count = dirty.length + state.media.length;
  ui.publish.textContent = count ? `Save (${count})` : 'Save';
  ui.publish.disabled = count === 0;
  ui.saveText.textContent = count ? `${count} unsaved ${count === 1 ? 'change' : 'changes'}` : 'All changes saved';
  const mark = (tab, on) => { ui.tabs[tab].querySelector('.dot').hidden = !on; };
  const has = (f) => dirty.includes(f);
  mark('wallpaper', has('theme') && JSON.stringify(state.files.theme.draft.background) !== JSON.stringify(JSON.parse(state.files.theme.orig).background));
  mark('colors', has('theme'));
  mark('text', has('site'));
  mark('photo', has('site') && JSON.stringify(state.files.site.draft.hero?.photo) !== JSON.stringify(JSON.parse(state.files.site.orig).hero?.photo));
  mark('links', has('contact'));
  mark('chat', has('chat'));
  mark('projects', has('projects'));
  mark('skills', has('skills'));
  mark('experience', has('experience'));
  mark('media', state.media.length > 0);
}

/* ------------------------------------------------------------------ */
/* Photo panel                                                         */
/* ------------------------------------------------------------------ */

function photoPanel(onChange) {
  const hero = state.files.site.draft.hero;
  hero.photo ??= {};
  const ph = hero.photo;
  const set = (k, v) => { ph[k] = v; onChange(); };

  const chips = (label, key, options) => {
    const row = h('div', { class: 'studio-row' });
    const draw = () => row.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === String(ph[key]))));
    options.forEach(([v, text]) => row.append(h('button', { type: 'button', class: 'chip-btn', dataset: { v }, onClick() { set(key, v); draw(); } }, text)));
    draw();
    return h('div', { class: 'field' }, h('label', {}, label), row);
  };
  const slider = (label, key, min, max, step) => {
    const out = h('output');
    const input = h('input', { type: 'range', min, max, step, onInput() { ph[key] = Number(input.value); out.textContent = input.value; onChange(); } });
    input.value = ph[key] ?? min;
    out.textContent = input.value;
    ui.photoSliders[key] = [input, out];
    return h('label', { class: 'studio-ctl' }, label, input, out);
  };
  const check = (label, key) => {
    const input = h('input', { type: 'checkbox', onChange() { set(key, input.checked); } });
    input.checked = Boolean(ph[key]);
    return h('label', { class: 'studio-ctl' }, input, label);
  };
  ui.photoSliders = {};

  const img = h('img', { class: 'img-thumb', alt: '', hidden: !ph.image });
  const showThumb = () => { if (ph.image) { img.src = mediaUrl(ph.image); img.hidden = false; } else img.hidden = true; };
  showThumb();
  const file = h('input', { type: 'file', accept: Object.keys(IMAGE_TYPES).join(','), hidden: true, async onChange() {
    const f = file.files[0];
    file.value = '';
    if (!f) return;
    const path = await addImageFile(f);
    if (path) { ph.image = path; ph.offsetX = 0; ph.offsetY = 0; ph.zoom = 1; showThumb(); syncSliders(); onChange(); }
  } });
  const syncSliders = () => Object.entries(ui.photoSliders).forEach(([k, [i, o]]) => { i.value = ph[k] ?? i.min; o.textContent = i.value; });
  ui.syncPhoto = syncSliders;

  const alt = h('input', { type: 'text', value: ph.alt || '', onInput() { set('alt', alt.value); } });
  const badgeText = h('input', { type: 'text', value: ph.badgeText || '', maxlength: '40', onInput() { set('badgeText', badgeText.value); } });

  return h('div', { class: 'studio photo-panel' },
    h('h2', {}, 'Your photo'),
    h('div', { class: 'img-field' }, img,
      h('div', { class: 'img-ctl' },
        h('div', {}, button('Upload photo', { class: 'chip-btn', onClick: () => file.click() }), file,
          button('Remove', { class: 'chip-btn', onClick() { ph.image = ''; showThumb(); onChange(); } })),
        h('small', { class: 'help' }, 'PNG, JPG, WebP or AVIF, up to 3 MB. Drag the photo in the preview to move it, scroll over it to zoom.'))),
    h('div', { class: 'field' }, h('label', {}, 'Photo description (for screen readers)'), alt),
    check('Show my photo', 'enabled'),
    chips('Place', 'position', [['left', 'Left of headline'], ['right', 'Right of headline'], ['above', 'Above headline']]),
    chips('Shape', 'shape', [['circle', 'Circle'], ['rounded', 'Rounded'], ['squircle', 'Squircle'], ['hex', 'Hexagon'], ['arch', 'Arch']]),
    chips('Ring', 'ring', [['roles', 'Role colors'], ['solid', 'Solid'], ['glow', 'Glow'], ['none', 'None']]),
    h('div', { class: 'studio-row' },
      slider('Size', 'size', 72, 280, 2), slider('Zoom', 'zoom', 1, 3, 0.05), slider('Ring width', 'ringWidth', 0, 12, 1), slider('Brightness', 'brightness', 0.6, 1.4, 0.05)),
    h('div', { class: 'studio-row' },
      check('Floating motion', 'float'), check('Black and white until hovered', 'bw'), check('3D tilt and shine', 'tilt'), check('Inside the 3D wallpaper', 'in3d'),
      check('X-ray brain when the pointer comes near', 'xray')),
    h('div', { class: 'studio-row' }, check('Status badge', 'badge'), h('label', { class: 'studio-ctl' }, 'Badge text', badgeText)));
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
  if (e.data?.type === 'zi-photo') {
    const ph = state.files.site.draft.hero.photo ??= {};
    for (const k of ['offsetX', 'offsetY', 'zoom']) if (Number.isFinite(e.data[k])) ph[k] = e.data[k];
    if (state.tab === 'photo') ui.syncPhoto?.();
    refreshStatus();
    schedulePreview();
  }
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
  const order = [tabMeta(state.tab)?.file, ...DATA_FILES].filter((id) => state.files[id]);
  return order.find((id) => strings(state.files[id].draft).some(test));
}

function handlePick(d) {
  if (d.photo) {
    showTab('photo');
    return;
  }
  if (d.image) {
    const m = state.media.find((x) => d.image.startsWith('data:') && d.image.endsWith(x.base64.slice(-40)));
    const path = m ? m.path : String(d.image).replace(/^(\.\.?\/)+/, '');
    const file = findFileFor((s) => s === path);
    if (!file) { toast('This image is not set in a field you can edit.', 'error'); return; }
    showTab(tabForFile[file] || 'text');
    setTimeout(() => ui.editor?.focusImage(path), 60);
    return;
  }
  const want = norm(d.text);
  if (!want) return;
  const year = String(new Date().getFullYear());
  const hit = (s) => { const v = norm(s); return v === want || v === want.replace(year, '{year}') || (want.length >= 3 && v.length > 60 && v.includes(want)); };
  const file = findFileFor(hit);
  if (!file) { toast('That text is built automatically, so there is nothing to edit.', 'error'); return; }
  showTab(tabForFile[file] || 'text');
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


function settingsView() {
  const cfg = repoInfo();
  const server = state.mode === 'server';

  const verify = button('Test connection', {
    async onClick() {
      verify.disabled = true;
      try { await state.gh.verify(); toast('Connected. The token can read and write this repository.'); } catch (e) { toast(e.message, 'error'); }
      verify.disabled = false;
    },
  });
  const reload = button('Reload from GitHub', {
    async onClick() {
      if (hasChanges() && !confirm('This replaces your unsaved changes with what is on GitHub. Continue?')) return;
      try { await loadContent(); showTab('settings'); refreshStatus(); sendPreview(); toast('Reloaded from GitHub.'); } catch (e) { toast(e.message, 'error'); }
    },
  });

  const cards = [
    h('div', { class: 'card' }, h('h2', {}, 'Connection'),
      h('dl', { class: 'facts' },
        h('dt', {}, 'Repository'), h('dd', {}, `${cfg.owner}/${cfg.repo}`),
        h('dt', {}, 'Branch'), h('dd', {}, cfg.branch),
        h('dt', {}, 'Signed in as'), h('dd', {}, server ? (state.session?.user || '') : 'GitHub token in this browser'),
        h('dt', {}, 'GitHub token'), h('dd', {}, server ? 'Kept on the server (Cloudflare secret). This browser never sees it.' : 'Encrypted in this browser (AES-256-GCM)')),
      h('div', { class: 'row' }, verify, reload, button('Sign out', { onClick: signOut }))),
  ];

  if (!server) {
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
      try { await vault.changePassphrase(f.current, f.next); passForm.reset(); toast('Passphrase changed.'); } catch (ex) { showError(passErr, ex.message); }
    } }, h('h2', {}, 'Change passphrase'),
    inputRow('Current passphrase', 'current', { type: 'password', autocomplete: 'current-password' }),
    inputRow('New passphrase', 'next', { type: 'password', autocomplete: 'new-password', minlength: vault.MIN_PASSPHRASE }),
    inputRow('Repeat new passphrase', 'again', { type: 'password', autocomplete: 'new-password' }),
    passErr, h('button', { type: 'submit', class: 'btn-a' }, 'Change passphrase'));
    cards.push(tokenForm, passForm);
  }

  cards.push(
    h('div', { class: 'card' }, h('h2', {}, 'Backup'),
      h('p', { class: 'help' }, 'Download all current content (including unsaved edits) as one JSON file.'),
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
      h('ul', { class: 'notes' }, server
        ? [
          h('li', {}, 'Your password is checked on the server against a salted PBKDF2 hash. The GitHub token never reaches this browser.'),
          h('li', {}, 'The sign-in cookie is HttpOnly, Secure and SameSite=Strict, and expires after 8 hours.'),
          h('li', {}, 'After 8 wrong tries from one address, sign-in is paused for 15 minutes.'),
          h('li', {}, 'For a second gate, protect /admin/* and /api/admin/* with Cloudflare Access.'),
        ]
        : [
          h('li', {}, 'The token is encrypted with a key derived from your passphrase (PBKDF2, 310,000 rounds). It is never written to the repository.'),
          h('li', {}, 'The session locks after 15 minutes without activity.'),
        ]),
      !server ? h('div', { class: 'row' }, button('Forget this device', {
        class: 'btn-a danger',
        onClick() { if (confirm('Remove the saved connection from this device?')) vault.forget(); },
      })) : null));

  ui.panel.append(h('div', { class: 'panel-head' }, h('div', {}, h('h1', {}, 'Settings'), h('p', { class: 'lead' }, 'Connection, security and backups.'))), ...cards);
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
  if (state.gh && hasChanges()) e.preventDefault();
});
window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && state.gh && ui.publish) {
    e.preventDefault();
    openPublish();
  }
});

renderGate();
