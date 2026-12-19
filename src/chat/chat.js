// Vondu: the small chat assistant. DOM is built with h() (no innerHTML). It reads only public content.

import { h, text, safeHref } from '../core/dom.js';
import { createEngine } from './engine.js';

const SVG = 'http://www.w3.org/2000/svg';
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function bubbleIcon() {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z');
  svg.append(path);
  return svg;
}

let inst = null; // one chat per page; it survives live-preview re-renders

export function mountChat(data) {
  const cfg = data.chat || {};
  if (cfg.enabled === false) {
    inst?.root.remove();
    inst = null;
    return;
  }
  const engine = createEngine(data);
  if (!inst) inst = create();
  inst.configure(cfg, engine);
}

function create() {
  const state = { cfg: {}, engine: null, busy: false, greeted: false };

  const fabLabel = h('span');
  const fab = h('button', { class: 'vd-fab', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'vd-panel' }, bubbleIcon(), fabLabel);
  const title = h('b');
  const closeBtn = h('button', { class: 'vd-x', type: 'button', 'aria-label': 'Close chat' }, '×');
  const msgs = h('div', { class: 'vd-msgs', 'aria-live': 'polite' });
  const chips = h('div', { class: 'vd-chips' });
  const input = h('input', { type: 'text', maxlength: '200', autocomplete: 'off' });
  const send = h('button', { type: 'submit', 'aria-label': 'Send' }, '➤');
  const note = h('p', { class: 'vd-fine' });
  const form = h('form', { class: 'vd-in' }, input, send);
  const panel = h('section', { class: 'vd-panel', id: 'vd-panel', role: 'dialog' },
    h('div', { class: 'vd-head' },
      h('div', { class: 'vd-av' }, bubbleIcon()),
      h('div', { class: 'vd-title' }, title, h('small', {}, h('span', { class: 'vd-dot' }), 'Answers from this website')),
      closeBtn),
    msgs, chips, form, note);
  const root = h('div', { class: 'vd', id: 'vondu' }, fab, panel);
  document.body.append(root);

  const scrollDown = () => { msgs.scrollTop = msgs.scrollHeight; };
  const add = (cls, ...nodes) => { const m = h('div', { class: `vd-m ${cls}` }, ...nodes); msgs.append(m); scrollDown(); return m; };

  function open() {
    panel.classList.add('open');
    fab.setAttribute('aria-expanded', 'true');
    if (!state.greeted) { add('bot', text(state.cfg.greeting)); state.greeted = true; }
    setTimeout(() => input.focus(), 40);
  }
  function close() {
    panel.classList.remove('open');
    fab.setAttribute('aria-expanded', 'false');
    fab.focus();
  }
  fab.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && panel.classList.contains('open')) close(); });

  function goto(href, e) {
    const safe = safeHref(href);
    if (!safe.startsWith('#')) return;
    e.preventDefault();
    const el = document.getElementById(safe.slice(1));
    if (el) el.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
    if (matchMedia('(max-width: 520px)').matches) close();
  }

  function linkChip(label, href, cls = '') {
    const safe = safeHref(href);
    if (!safe) return null;
    const external = /^https?:/i.test(safe);
    return h('a', { class: cls, href: safe, ...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {}), onClick: (e) => goto(safe, e) }, text(label));
  }

  function answer(question) {
    const cfg = state.cfg;
    if (/^\s*(hi|hello|hey|namaste|hola)\b[\s!.?]*$/i.test(question)) {
      return h('div', {}, text(cfg.greeting));
    }
    const hits = state.engine.search(question, Math.max(1, Math.min(3, Number(cfg.maxResults) || 2)));
    const box = h('div');
    if (!hits.length) {
      box.append(text(cfg.fallback));
    } else if (hits.length > 1 && hits.every((d) => d.group === 'project')) {
      box.append(h('div', {}, 'Here is some of his work:'), h('ul', {}, hits.map((d) => h('li', {}, d.answer))));
    } else {
      hits.forEach((d, i) => box.append(h('div', i ? { class: 'vd-more' } : {}, d.answer)));
    }
    const src = h('div', { class: 'vd-src' });
    const seen = new Set();
    for (const d of hits) {
      const key = `${d.href}|${d.linkLabel}`;
      if (!d.href || seen.has(key)) continue;
      seen.add(key);
      const a = linkChip(d.linkLabel || `See ${d.title}`, d.href);
      if (a) src.append(a);
    }
    const cb = cfg.contactButton;
    if (cb && cb.enabled !== false) {
      const a = linkChip(text(cb.label, 'Contact me'), cb.href || '#contact', 'vd-cta');
      if (a) src.append(a);
    }
    if (src.children.length) box.append(src);
    return box;
  }

  function ask(q) {
    q = String(q || '').trim().slice(0, 200);
    if (!q || state.busy) return;
    state.busy = true;
    add('me', q);
    const typing = add('bot', h('div', { class: 'vd-typing' }, h('i'), h('i'), h('i')));
    setTimeout(() => {
      typing.remove();
      add('bot', answer(q));
      state.busy = false;
    }, reduced() ? 0 : 320);
  }
  form.addEventListener('submit', (e) => { e.preventDefault(); const v = input.value; input.value = ''; ask(v); });

  return {
    root,
    configure(cfg, engine) {
      state.cfg = cfg;
      state.engine = engine;
      const name = text(cfg.name, 'Vondu');
      fabLabel.textContent = name;
      title.textContent = name;
      panel.setAttribute('aria-label', `${name}, ask about this site`);
      input.placeholder = text(cfg.placeholder, 'Ask about my work…');
      input.setAttribute('aria-label', 'Your question');
      note.textContent = text(cfg.privacyNote);
      chips.replaceChildren(...(Array.isArray(cfg.suggestions) ? cfg.suggestions : []).slice(0, 8).map((q) =>
        h('button', { type: 'button', onClick: () => ask(q) }, text(q))));
      chips.hidden = !chips.children.length;
    },
  };
}
