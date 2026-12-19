import { h, text } from '../core/dom.js';

export function sectionHead(heading, intro) {
  return h('div', { class: 'sec-head' },
    h('h2', {}, text(heading)),
    intro ? h('p', {}, text(intro)) : null);
}
