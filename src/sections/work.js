import { h, safeHref, text, list, roleClass, isExternal } from '../core/dom.js';
import { renderThumb } from './thumbs.js';
import { sectionHead } from './shared.js';

export function renderWork({ projects }) {
  const filters = list(projects.filters);
  const labels = Object.fromEntries(filters.map((f) => [f.id, f.label]));
  const cards = [];

  const grid = h('div', { class: 'grid', id: 'project-grid' });
  list(projects.items).forEach((p) => {
    const roles = list(p.roles);
    const href = text(p.href).trim();
    const card = h('article', { class: 'proj', dataset: { roles: roles.join(' ') } },
      renderThumb(p.thumb),
      h('div', { class: 'body' },
        h('div', { class: 'tags' }, roles.map((r) =>
          h('span', { class: `tag ${roleClass(r)}` }, text(labels[r], r)))),
        h('h3', {}, text(p.title)),
        h('p', {}, text(p.summary)),
        h('div', { class: 'result' },
          h('span', {}, text(p.result)),
          href && p.linkLabel
            ? h('a', { href: safeHref(href), ...(isExternal(href) ? { target: '_blank', rel: 'noopener noreferrer' } : {}) }, text(p.linkLabel))
            : null)));
    cards.push(card);
    grid.append(card);
  });

  const bar = h('div', { class: 'filters', role: 'group', 'aria-label': 'Filter projects' });
  const buttons = filters.map((f, i) => {
    const btn = h('button', {
      type: 'button',
      'aria-pressed': String(i === 0),
      onClick() {
        buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        cards.forEach((c) => {
          c.hidden = !(f.id === 'all' || c.dataset.roles.split(' ').includes(f.id));
        });
      },
    }, text(f.label));
    return btn;
  });
  bar.append(...buttons);

  return h('section', { class: 'sec', id: 'work' },
    h('div', { class: 'wrap' },
      sectionHead(projects.heading, projects.intro),
      buttons.length > 1 ? bar : null,
      grid,
      projects.note ? h('p', { class: 'note' }, text(projects.note)) : null));
}
