import { h, text, list } from '../core/dom.js';
import { sectionHead } from './shared.js';

export function renderExperience({ experience }) {
  return h('section', { class: 'sec', id: 'experience' },
    h('div', { class: 'wrap' },
      sectionHead(experience.heading, experience.intro),
      h('ol', { class: 'tl' }, list(experience.items).map((e) =>
        h('li', {},
          h('div', { class: 'when' }, text(e.when)),
          h('div', {},
            h('h3', {}, text(e.title)),
            e.org ? h('div', { class: 'org' }, text(e.org)) : null,
            e.text ? h('p', {}, text(e.text)) : null))))));
}
