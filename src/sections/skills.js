import { h, text, list, roleClass } from '../core/dom.js';
import { sectionHead } from './shared.js';

export function renderSkills({ skills }) {
  return h('section', { class: 'sec', id: 'skills' },
    h('div', { class: 'wrap' },
      sectionHead(skills.heading, skills.intro),
      h('div', { class: 'skills' }, list(skills.groups).map((g) =>
        h('div', { class: `sk ${roleClass(g.role)}` },
          h('h3', {}, text(g.title)),
          g.blurb ? h('p', {}, text(g.blurb)) : null,
          h('ul', {}, list(g.items).map((i) => h('li', {}, text(i)))))))));
}
