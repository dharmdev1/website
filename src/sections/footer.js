import { h, text } from '../core/dom.js';

export function renderFooter({ site }) {
  const f = site.footer || {};
  const line = text(f.text).replace('{year}', String(new Date().getFullYear()));
  return h('footer', { class: 'footer' },
    h('div', { class: 'wrap footer-row' },
      h('span', {}, line),
      f.backLabel ? h('a', { href: '#top' }, `${text(f.backLabel)} ↑`) : null));
}
