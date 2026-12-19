import { h, imgSrc, text } from '../core/dom.js';

const KINDS = {
  browser: () => h('div', { class: 'win' },
    h('i', { class: 'a' }), h('i', { class: 'm' }),
    h('div', { class: 'row' }, h('b', { class: 'on' }), h('b'), h('b'), h('b')),
    h('i', { class: 's' })),
  phone: () => [h('div', { class: 'phone' }, h('i', { class: 'a' }), h('i', { class: 'm' }), h('b'), h('b')), h('div', { class: 'phone2' })],
  report: () => h('div', { class: 'rep' }, h('div', {}, '✓ cart.add'), h('div', {}, '✓ cart.remove'), h('div', { class: 'bad' }, '✗ checkout.320px'), h('div', {}, '✓ a11y.keyboard')),
  system: () => h('div', { class: 'sys' }, h('i'), h('i'), h('i'), h('i'), h('i'), h('i')),
};

export function renderThumb(thumb = {}) {
  const src = imgSrc(thumb.image);
  if (src) {
    return h('div', { class: 'thumb t-image' },
      h('img', { src, alt: text(thumb.alt), loading: 'lazy', decoding: 'async' }));
  }
  const kind = KINDS[thumb.kind] ? thumb.kind : 'browser';
  return h('div', { class: `thumb t-${kind}`, role: 'img', 'aria-label': text(thumb.alt, 'Project preview') }, KINDS[kind]());
}
