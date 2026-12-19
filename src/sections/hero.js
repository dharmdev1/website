import { h, safeHref, text, list, isHex, roleClass } from '../core/dom.js';
import { renderPhoto, photoConfig } from './photo.js';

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

// Headline words that rotate (build, ship, prompt, automate...). Pausing on hover keeps them readable.
let cycleTimer = 0;

function startCycle(root, hero) {
  clearInterval(cycleTimer);
  const cfg = hero.cycle || {};
  if (cfg.enabled === false || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const words = [...root.querySelectorAll('.hl[data-alts]')];
  if (!words.length) return;
  let paused = false;
  let step = 0;
  root.addEventListener('pointerenter', () => { paused = true; });
  root.addEventListener('pointerleave', () => { paused = false; });
  const every = Math.min(10000, Math.max(1500, Number(cfg.interval) || 2800));
  cycleTimer = setInterval(() => {
    if (paused || document.hidden || !root.isConnected) return;
    step++;
    words.forEach((w, i) => {
      setTimeout(() => {
        w.classList.add('out');
        setTimeout(() => {
          const all = [w.dataset.base, ...JSON.parse(w.dataset.alts)];
          w.textContent = all[step % all.length];
          w.classList.remove('out');
        }, 250);
      }, i * 220);
    });
  }, every);
}

export function renderHero({ site }) {
  const hero = site.hero || {};
  const headline = h('h1', {}, list(hero.headline).map((p) => {
    if (!p.role) return text(p.text);
    const alts = list(p.alts).map((a) => text(a)).filter(Boolean);
    const span = h('span', { class: `hl ${roleClass(p.role)}` }, text(p.text));
    if (alts.length) { span.dataset.base = text(p.text); span.dataset.alts = JSON.stringify(alts); }
    span.addEventListener('pointerenter', () => window.dispatchEvent(new CustomEvent('role-tint', { detail: p.role })));
    span.addEventListener('pointerleave', () => window.dispatchEvent(new CustomEvent('role-tint', { detail: null })));
    return span;
  }));

  const tags = list(hero.aiTags?.items).filter(Boolean);
  const text_ = h('div', { class: 'hero-text' },
    hero.status ? h('span', { class: 'status' }, text(hero.status)) : null,
    headline,
    hero.lead ? h('p', { class: 'lead' }, text(hero.lead)) : null,
    tags.length
      ? h('ul', { class: 'aitags', 'aria-label': text(hero.aiTags.label, 'AI') }, tags.map((t) => h('li', { 'data-label': text(hero.aiTags.label, 'AI') }, text(t))))
      : null,
    list(hero.ctas).length
      ? h('div', { class: 'cta' }, list(hero.ctas).map((c) =>
        h('a', { class: `btn${c.style === 'ghost' ? ' ghost' : ''}`, href: safeHref(c.href) }, text(c.label))))
      : null,
    list(hero.stats).length
      ? h('div', { class: 'stats' }, list(hero.stats).map((s) =>
        h('div', {}, h('b', {}, text(s.value)), text(s.label))))
      : null);

  const photo = renderPhoto(hero.photo);
  const position = photoConfig(hero.photo).position;
  const copy = h('div', { class: `hero-copy pos-${photo ? position : 'above'}` }, photo, text_);
  startCycle(headline, hero);

  const layout = hero.layout === 'split' ? 'split' : 'open';
  return h('section', { class: 'hero', id: 'top' },
    h('div', { class: `wrap hero-grid ${layout}` }, copy, renderConsole(hero.console)));
}
