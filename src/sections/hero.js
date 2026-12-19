import { h, safeHref, imgSrc, text, list, isHex, roleClass } from '../core/dom.js';

const KEYWORDS = 'export|async|function|const|let|var|return|if|else|throw|new|await|import|from|class|for|while|type|interface|def|print';
const TOKEN = new RegExp(
  `(\\/\\/[^\\n]*|#[^\\n]*)|("(?:[^"\\\\]|\\\\.)*"|'(?:[^'\\\\]|\\\\.)*'|\`(?:[^\`\\\\]|\\\\.)*\`)|\\b(${KEYWORDS})\\b|\\b([A-Za-z_$][\\w$]*)(?=\\()`,
  'g',
);

// Minimal syntax highlighter that builds DOM nodes (no innerHTML).
function highlight(code) {
  const frag = document.createDocumentFragment();
  let last = 0;
  for (const m of code.matchAll(TOKEN)) {
    if (m.index > last) frag.append(code.slice(last, m.index));
    const cls = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'k' : 'f';
    frag.append(h('span', { class: cls }, m[0]));
    last = m.index + m[0].length;
  }
  if (last < code.length) frag.append(code.slice(last));
  return frag;
}

function labelColor(hex) {
  if (!isHex(hex)) return '#fff';
  const n = parseInt(hex.slice(1), 16);
  const lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.62 ? '#111' : '#fff';
}

function caption(left, right) {
  return h('div', { class: 'caption' }, h('span', {}, text(left)), h('span', {}, text(right)));
}

function devPane(d) {
  return [
    h('pre', { class: 'code' }, h('code', {}, highlight(text(d.code)))),
    caption(d.caption, d.status),
  ];
}

function designPane(d) {
  const swatches = h('div', { class: 'sw' }, list(d.swatches).map((s) => {
    const el = h('span', {}, text(s.hex).toUpperCase());
    if (isHex(s.hex)) {
      el.style.background = s.hex;
      el.style.color = labelColor(s.hex);
    }
    return el;
  }));
  const scale = h('div', { class: 'scale', 'aria-hidden': 'true' }, list(d.scale).map((n) => {
    const bar = h('i');
    bar.style.height = `${Math.max(2, Math.min(120, Number(n) || 0))}px`;
    return bar;
  }));
  return [
    swatches,
    h('div', { class: 'spec' },
      h('div', { class: 'aa' }, text(d.specimen?.sample)),
      h('div', { class: 'spec-text' }, text(d.specimen?.text))),
    scale,
    caption(d.caption, d.note),
  ];
}

function qaPane(d) {
  return [
    h('ul', { class: 'tests' }, list(d.tests).map((t) => {
      const pass = t.status !== 'fail';
      return h('li', { class: pass ? 'pass' : 'fail' },
        h('em', {}, pass ? 'PASS' : 'FAIL'),
        h('span', { class: 'test-name' }, text(t.name)),
        h('time', {}, text(t.time)));
    })),
    d.bug ? h('p', { class: 'bug' }, text(d.bug)) : null,
    caption(d.caption, d.summary),
  ];
}

const PANES = { dev: devPane, design: designPane, qa: qaPane };

function renderConsole(consoleData = {}) {
  const ids = ['dev', 'design', 'qa'].filter((id) => consoleData[id]);
  if (!ids.length) return null;

  const tabs = h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'My three roles' });
  const root = h('div', { class: 'console' }, tabs);
  const buttons = [];
  const panes = [];

  const select = (i, focus) => {
    buttons.forEach((b, j) => {
      b.setAttribute('aria-selected', String(i === j));
      b.tabIndex = i === j ? 0 : -1;
      panes[j].hidden = i !== j;
    });
    if (focus) buttons[i].focus();
  };

  ids.forEach((id, i) => {
    const btn = h('button', {
      class: `tab ${roleClass(id)}`,
      role: 'tab',
      type: 'button',
      id: `tab-${id}`,
      'aria-controls': `pane-${id}`,
      'aria-selected': 'false',
      onClick: () => select(i),
      onKeydown(e) {
        if (e.key === 'ArrowRight') { e.preventDefault(); select((i + 1) % ids.length, true); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); select((i + ids.length - 1) % ids.length, true); }
      },
    }, text(consoleData[id].label, id));
    const pane = h('div', { class: 'pane', role: 'tabpanel', id: `pane-${id}`, 'aria-labelledby': `tab-${id}`, hidden: true },
      PANES[id](consoleData[id]));
    buttons.push(btn);
    panes.push(pane);
    tabs.append(btn);
    root.append(pane);
  });

  select(0);
  return root;
}

export function renderHero({ site }) {
  const hero = site.hero || {};
  const headline = h('h1', {}, list(hero.headline).map((p) =>
    p.role ? h('span', { class: `hl ${roleClass(p.role)}` }, text(p.text)) : text(p.text)));

  const photo = hero.photo || {};
  const photoSrc = photo.enabled !== false ? imgSrc(photo.image) : '';
  const size = ['small', 'medium', 'large'].includes(photo.size) ? photo.size : 'medium';
  const shape = photo.shape === 'rounded' ? 'rounded' : 'circle';
  const portrait = photoSrc
    ? h('div', { class: `portrait ${size} ${shape}` },
      h('img', { src: photoSrc, alt: text(photo.alt), decoding: 'async', fetchpriority: 'high' }))
    : (photo.enabled !== false && document.documentElement.classList.contains('is-preview')
      ? h('div', { class: 'portrait placeholder', dataset: { pick: 'photo' } }, 'Click to add your photo')
      : null);

  const copy = h('div', { class: 'hero-copy' },
    portrait,
    hero.status ? h('span', { class: 'status' }, text(hero.status)) : null,
    headline,
    hero.lead ? h('p', { class: 'lead' }, text(hero.lead)) : null,
    list(hero.ctas).length
      ? h('div', { class: 'cta' }, list(hero.ctas).map((c) =>
        h('a', { class: `btn${c.style === 'ghost' ? ' ghost' : ''}`, href: safeHref(c.href) }, text(c.label))))
      : null,
    list(hero.stats).length
      ? h('div', { class: 'stats' }, list(hero.stats).map((s) =>
        h('div', {}, h('b', {}, text(s.value)), text(s.label))))
      : null);

  return h('section', { class: 'hero', id: 'top' },
    h('div', { class: 'wrap hero-grid' }, copy, renderConsole(hero.console)));
}
