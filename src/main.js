import { loadAll } from './core/store.js';
import { h, clear, text, list, setPreviewMedia, imgSrc } from './core/dom.js';
import { photoConfig } from './sections/photo.js';
import { applyPalette, resolveMode, setMode } from './core/theme.js';
import { SECTIONS } from './sections/index.js';
import { renderNav } from './sections/nav.js';
import { renderFooter } from './sections/footer.js';
import { mountChat } from './chat/chat.js';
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

  const ph = photoConfig(data.site?.hero?.photo);
  mountChat(data);
  background.update(theme.background, {
    enabled: ph.enabled, in3d: ph.in3d, src: ph.image ? imgSrc(ph.image) : '',
    zoom: ph.zoom, offsetX: ph.offsetX, offsetY: ph.offsetY,
  });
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

  // Click-to-edit: tell the admin panel what was clicked so it can jump to that field.
  const hasOwnText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const pickable = (start) => {
    let el = start instanceof Element ? start : start?.parentElement;
    while (el && el !== document.body) {
      if (el.id === 'theme-toggle' || el.classList.contains('menu-btn')) return null;
      if (el.tagName === 'IMG' || el.dataset?.pick || hasOwnText(el)) return el;
      el = el.parentElement;
    }
    return null;
  };
  let hovered = null;
  document.addEventListener('mouseover', (e) => {
    const el = pickable(e.target);
    if (hovered && hovered !== el) hovered.classList.remove('zi-hover');
    hovered = el;
    el?.classList.add('zi-hover');
  });
  document.addEventListener('click', (e) => {
    const el = pickable(e.target);
    if (!el) return;
    if (e.target.closest('a')) e.preventDefault();
    let text = el.textContent.trim();
    let node = null;
    if (document.caretPositionFromPoint) node = document.caretPositionFromPoint(e.clientX, e.clientY)?.offsetNode;
    else if (document.caretRangeFromPoint) node = document.caretRangeFromPoint(e.clientX, e.clientY)?.startContainer;
    if (node?.nodeType === 3 && el.contains(node) && node.textContent.trim()) text = node.textContent.trim();
    const msg = el.dataset?.pick === 'photo' ? { photo: true }
      : el.tagName === 'IMG' ? { image: el.getAttribute('src') }
        : { text: text.slice(0, 600) };
    window.parent.postMessage({ type: 'zi-pick', ...msg }, location.origin);
  }, true);

  window.addEventListener('message', (event) => {
    if (event.origin !== location.origin || event.data?.type !== 'zi-preview') return;
    setPreviewMedia(event.data.media);
    try { mount(event.data.data); } catch (err) { console.error(err); }
  });
}

boot().then(() => {
  if (isPreview && window.parent !== window) window.parent.postMessage({ type: 'zi-ready' }, location.origin);
});
