import { loadAll } from './core/store.js';
import { h, clear, text, list, setPreviewMedia } from './core/dom.js';
import { applyPalette, resolveMode, setMode } from './core/theme.js';
import { SECTIONS } from './sections/index.js';
import { renderNav } from './sections/nav.js';
import { renderFooter } from './sections/footer.js';
import { createBackground } from './background/manager.js';

const isPreview = new URLSearchParams(location.search).has('preview');
const app = document.getElementById('app');
const background = createBackground(document.getElementById('bg'));

let modeReady = false;
let lastDefaultMode = null;

function mount(data) {
  const { site, theme } = data;

  document.documentElement.lang = text(site.meta?.language, 'en');
  document.title = text(site.meta?.title, text(site.brand?.name));
  document.querySelector('meta[name="description"]')?.setAttribute('content', text(site.meta?.description));

  applyPalette(theme);
  // In the admin preview, changing "default mode" should be visible straight away.
  const defaultChanged = isPreview && lastDefaultMode !== null && lastDefaultMode !== theme.defaultMode;
  if (!modeReady || defaultChanged) {
    setMode(resolveMode(theme, { ignoreSaved: defaultChanged }));
    modeReady = true;
  }
  lastDefaultMode = theme.defaultMode;

  const main = h('main', { id: 'main', tabindex: '-1' });
  for (const item of list(site.layout)) {
    if (item.enabled === false) continue;
    const render = SECTIONS[item.id];
    if (render) main.append(render(data));
  }

  const y = window.scrollY;
  clear(app);
  app.append(
    h('a', { class: 'skip', href: '#main' }, 'Skip to content'),
    renderNav(data),
    main,
    renderFooter(data),
  );
  window.scrollTo(0, y);

  background.update(theme.background);
}

async function boot() {
  try {
    mount(await loadAll('data/'));
  } catch (err) {
    console.error(err);
    clear(app).append(h('div', { class: 'wrap boot-error' },
      h('h1', {}, 'The portfolio could not load'),
      h('p', {}, 'Check that the files in /data exist and contain valid JSON.'),
      h('pre', {}, String(err.message || err))));
  }
}

if (isPreview) {
  document.documentElement.classList.add('is-preview');
  window.addEventListener('message', (event) => {
    if (event.origin !== location.origin || event.data?.type !== 'zi-preview') return;
    setPreviewMedia(event.data.media);
    try { mount(event.data.data); } catch (err) { console.error(err); }
  });
}

boot().then(() => {
  if (isPreview && window.parent !== window) window.parent.postMessage({ type: 'zi-ready' }, location.origin);
});
