import { h, safeHref, text, list } from '../core/dom.js';
import { currentMode, setMode } from '../core/theme.js';

function syncToggle() {
  const btn = document.getElementById('theme-toggle');
  if (!btn) return;
  const dark = currentMode() === 'dark';
  btn.textContent = dark ? 'Light' : 'Dark';
  btn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
}
window.addEventListener('themechange', syncToggle);

export function renderNav({ site, theme }) {
  const header = h('header', { class: 'nav' });

  const closeMenu = () => {
    header.classList.remove('menu-open');
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.setAttribute('aria-label', 'Open menu');
  };

  const menuBtn = h(
    'button',
    {
      class: 'menu-btn',
      type: 'button',
      'aria-expanded': 'false',
      'aria-controls': 'nav-links',
      'aria-label': 'Open menu',
      onClick() {
        const open = header.classList.toggle('menu-open');
        menuBtn.setAttribute('aria-expanded', String(open));
        menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      },
    },
    h('span'), h('span'), h('span'),
  );

  const links = h(
    'ul',
    { class: 'nav-links', id: 'nav-links' },
    list(site.nav).map((l) => h('li', {}, h('a', { href: safeHref(l.href), onClick: closeMenu }, text(l.label)))),
  );

  const toggle = theme?.allowToggle === false ? null : h('button', {
    class: 'tgl',
    id: 'theme-toggle',
    type: 'button',
    onClick() { setMode(currentMode() === 'dark' ? 'light' : 'dark', true); },
  });

  const cta = site.cta?.label
    ? h('a', { class: 'btn nav-cta', href: safeHref(site.cta.href) }, text(site.cta.label))
    : null;

  header.append(
    h('div', { class: 'wrap nav-row' },
      h('a', { class: 'logo', href: '#top' },
        h('i', { 'aria-hidden': 'true' }, h('b'), h('b'), h('b')),
        h('span', {}, text(site.brand?.name))),
      links,
      h('div', { class: 'nav-right' }, toggle, cta, menuBtn)),
  );

  header.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
  queueMicrotask(syncToggle);
  return header;
}
