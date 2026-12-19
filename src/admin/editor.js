// Generic JSON form editor. It builds a form from the data itself, so every string, number,
// switch, list item and nested object can be edited, including a single letter.
// Mutates `data` in place and calls onChange() after each edit.

import { h, clear, isHex } from '../core/dom.js';

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const TITLE_KEYS = ['title', 'label', 'name', 'text', 'hex', 'when', 'id', 'status'];

export function humanize(key) {
  return String(key)
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/^./, (c) => c.toUpperCase());
}

function blank(v) {
  if (typeof v === 'string') return '';
  if (typeof v === 'number') return 0;
  if (typeof v === 'boolean') return false;
  if (Array.isArray(v)) return [];
  if (isObj(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, blank(x)]));
  return '';
}

const options = (list) => list.map((o) => (Array.isArray(o) ? { value: o[0], label: o[1] } : { value: o, label: String(o) }));

export function mountEditor(host, data, { hints = {}, onChange, uploadImage, imageUrl } = {}) {
  let uid = 0;
  const opened = new Set(); // remember which list items the user opened across re-renders
  const normalize = (path) => path.replace(/\[\d+\]/g, '[]');
  const hintFor = (path) => hints[normalize(path)] || {};
  const join = (path, key) => (path ? `${path}.${key}` : String(key));
  const changed = () => onChange?.();

  function rerender() {
    const scroller = host.closest('.panel') || host.parentElement;
    const top = scroller ? scroller.scrollTop : 0;
    clear(host);
    host.append(node({ v: data }, 'v', '', 0));
    if (scroller) scroller.scrollTop = top;
  }

  function node(parent, key, path, depth, labelOverride) {
    const value = parent[key];
    if (Array.isArray(value)) return arrayNode(parent, key, path, depth);
    if (isObj(value)) return objectNode(parent, key, path, depth);
    return primitiveNode(parent, key, path, labelOverride);
  }

  function labelFor(key, path) {
    return hintFor(path).label || (typeof key === 'number' ? `Item ${key + 1}` : humanize(key));
  }

  function field(id, label, control, help) {
    return h('div', { class: 'field' },
      h('label', { for: id }, label),
      control,
      help ? h('small', { class: 'help' }, help) : null);
  }

  // ----- primitives -----
  function primitiveNode(parent, key, path, labelOverride) {
    const value = parent[key];
    const hint = hintFor(path);
    const id = `f${++uid}`;
    const label = labelOverride || labelFor(key, path);

    if (typeof value === 'boolean') {
      const box = h('input', { type: 'checkbox', id, checked: value, onChange: () => { parent[key] = box.checked; changed(); } });
      return h('div', { class: 'field toggle' }, box, h('label', { for: id }, label), hint.help ? h('small', { class: 'help' }, hint.help) : null);
    }

    if (typeof value === 'number') {
      if (hint.range) {
        const [min, max, step] = hint.range;
        const out = h('output', { for: id }, String(value));
        const slider = h('input', {
          type: 'range', id, min, max, step, value: String(value),
          onInput: () => { parent[key] = Number(slider.value); out.textContent = slider.value; changed(); },
        });
        return field(id, label, h('div', { class: 'range' }, slider, out), hint.help);
      }
      const input = h('input', {
        type: 'number', id, step: 'any', value: String(value),
        onInput: () => { parent[key] = input.value === '' ? 0 : Number(input.value); changed(); },
      });
      return field(id, label, input, hint.help);
    }

    let str = typeof value === 'string' ? value : String(value ?? '');

    if (hint.enum) {
      const opts = options(hint.enum);
      if (!opts.some((o) => o.value === str)) opts.push({ value: str, label: str || '(empty)' });
      const select = h('select', { id, onChange: () => { parent[key] = select.value; changed(); } },
        opts.map((o) => h('option', { value: o.value, selected: o.value === str }, o.label)));
      return field(id, label, select, hint.help);
    }

    if (hint.image && uploadImage) {
      const thumb = h('img', { class: 'img-thumb', alt: '' });
      const sync = () => {
        const url = str && imageUrl ? imageUrl(parent[key]) : '';
        thumb.hidden = !url;
        if (url) thumb.src = url;
      };
      const input = h('input', { type: 'text', id, placeholder: 'assets/img/uploads/me.jpg', spellcheck: 'false',
        onInput: () => { parent[key] = input.value; changed(); sync(); } });
      input.value = str;
      const file = h('input', {
        type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif,image/avif', hidden: true,
        async onChange() {
          const f = file.files[0];
          file.value = '';
          if (!f) return;
          const path = await uploadImage(f);
          if (path) { parent[key] = path; input.value = path; sync(); changed(); }
        },
      });
      const pick = h('button', { type: 'button', class: 'btn-a small', onClick: () => file.click() }, 'Upload image');
      const clearBtn = h('button', { type: 'button', class: 'btn-a small', onClick() { parent[key] = ''; input.value = ''; sync(); changed(); } }, 'Remove');
      sync();
      return field(id, label, h('div', { class: 'img-field' }, thumb, h('div', { class: 'img-ctl' }, input, h('div', {}, pick, clearBtn, file))), hint.help);
    }

    const looksColor = isHex(str) && (hint.color || /colou?r|^(a|b|light|dark|hex)$/i.test(String(key)));
    if (looksColor) {
      const picker = h('input', { type: 'color', value: str.toLowerCase(), 'aria-label': `${label} picker` });
      const textBox = h('input', { type: 'text', id, value: str, maxlength: '7', spellcheck: 'false' });
      picker.addEventListener('input', () => { textBox.value = picker.value; parent[key] = picker.value; textBox.classList.remove('bad'); changed(); });
      textBox.addEventListener('input', () => {
        const ok = isHex(textBox.value);
        textBox.classList.toggle('bad', !ok);
        if (ok) { parent[key] = textBox.value; picker.value = textBox.value.toLowerCase(); changed(); }
      });
      return field(id, label, h('div', { class: 'color' }, picker, textBox), hint.help);
    }

    if (hint.textarea || hint.code || str.length > 70 || str.includes('\n')) {
      const rows = Math.max(3, Math.min(14, str.split('\n').length + 1));
      const area = h('textarea', {
        id, rows, spellcheck: hint.code ? 'false' : 'true', class: hint.code ? 'mono' : '',
        onInput: () => { parent[key] = area.value; changed(); },
      });
      area.value = str;
      return field(id, label, area, hint.help);
    }

    const input = h('input', { type: 'text', id, onInput: () => { parent[key] = input.value; changed(); } });
    input.value = str;
    return field(id, label, input, hint.help);
  }

  // ----- objects -----
  function objectNode(parent, key, path, depth) {
    const value = parent[key];
    const kids = Object.keys(value).map((k) => node(value, k, join(path, k), depth + 1));
    if (depth === 0) return h('div', { class: 'ed-root' }, kids);
    const hint = hintFor(path);
    const isItem = typeof key === 'number';
    const id = `o:${path}`;
    const details = h('details', {
      class: 'group', open: isItem ? opened.has(id) : depth < 2 || opened.has(id),
      onToggle: () => { if (details.open) opened.add(id); else opened.delete(id); },
    }, h('summary', {}, hint.label || (isItem ? `Item ${key + 1}` : humanize(key))), h('div', { class: 'group-body' }, kids));
    return details;
  }

  // ----- arrays -----
  function itemTitle(item, i) {
    if (isObj(item)) {
      for (const k of TITLE_KEYS) {
        if (typeof item[k] === 'string' && item[k].trim()) return `${i + 1}. ${item[k].trim().slice(0, 56)}`;
      }
    }
    return `Item ${i + 1}`;
  }

  function arrayNode(parent, key, path, depth) {
    const arr = parent[key];
    const hint = hintFor(path);
    const label = labelFor(key, path);

    if (hint.multi) {
      const allowed = options(hint.multi);
      return h('fieldset', { class: 'field multi' },
        h('legend', {}, label),
        allowed.map((o) => {
          const id = `f${++uid}`;
          const box = h('input', {
            type: 'checkbox', id, checked: arr.includes(o.value),
            onChange: () => {
              const picked = allowed.filter((a) => (a.value === o.value ? box.checked : arr.includes(a.value))).map((a) => a.value);
              arr.splice(0, arr.length, ...picked);
              changed();
            },
          });
          return h('span', { class: 'chip' }, box, h('label', { for: id }, o.label));
        }),
        hint.help ? h('small', { class: 'help' }, hint.help) : null);
    }

    const move = (i, dir) => {
      const j = i + dir;
      if (j < 0 || j >= arr.length) return;
      [arr[i], arr[j]] = [arr[j], arr[i]];
      rerender();
      changed();
    };

    const rows = arr.map((item, i) => {
      const itemPath = `${path}[${i}]`;
      const tools = h('span', { class: 'tools' },
        toolButton('↑', 'Move up', () => move(i, -1), i === 0),
        toolButton('↓', 'Move down', () => move(i, 1), i === arr.length - 1),
        toolButton('⧉', 'Duplicate', () => { arr.splice(i + 1, 0, structuredClone(item)); rerender(); changed(); }),
        toolButton('✕', 'Delete', () => {
          if (!confirm('Delete this item? You can still discard all unpublished changes later.')) return;
          arr.splice(i, 1);
          rerender();
          changed();
        }));

      if (isObj(item) || Array.isArray(item)) {
        const id = `o:${itemPath}`;
        const body = isObj(item)
          ? Object.keys(item).map((k) => node(item, k, join(itemPath, k), depth + 2))
          : [node(arr, i, itemPath, depth + 2)];
        const details = h('details', {
          class: 'group item', open: opened.has(id),
          onToggle: () => { if (details.open) opened.add(id); else opened.delete(id); },
        }, h('summary', {}, h('span', { class: 'sum-title' }, itemTitle(item, i)), tools), h('div', { class: 'group-body' }, body));
        return details;
      }
      return h('div', { class: 'prim-row' }, primitiveNode(arr, i, itemPath, `${label} ${i + 1}`), tools);
    });

    const addBtn = h('button', {
      type: 'button', class: 'btn-add',
      onClick() {
        const tpl = hint.template !== undefined
          ? structuredClone(hint.template)
          : arr.length ? blank(arr[arr.length - 1]) : '';
        arr.push(tpl);
        if (isObj(tpl)) opened.add(`o:${path}[${arr.length - 1}]`);
        rerender();
        changed();
      },
    }, `+ Add to ${label.toLowerCase()}`);

    return h('div', { class: 'field list' },
      h('div', { class: 'list-head' }, h('span', { class: 'list-title' }, label), h('span', { class: 'count' }, `${arr.length}`)),
      hint.help ? h('small', { class: 'help' }, hint.help) : null,
      h('div', { class: 'list-body' }, rows),
      addBtn);
  }

  function toolButton(symbol, title, fn, disabled = false) {
    return h('button', {
      type: 'button', class: 'tool', title, 'aria-label': title, disabled,
      onClick(e) { e.preventDefault(); e.stopPropagation(); fn(); },
    }, symbol);
  }

  // ----- jump to a field (used when you click something in the live preview) -----
  const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

  function reveal(el) {
    for (let d = el.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el.focus({ preventScroll: true });
    el.classList.add('flash');
    setTimeout(() => el.classList.remove('flash'), 1800);
  }

  function focusText(raw) {
    const want = norm(raw);
    if (!want) return false;
    const year = String(new Date().getFullYear());
    const variants = [want, want.replace(year, '{year}')];
    const els = [...host.querySelectorAll('input[type=text], textarea')];
    let hit = els.find((e) => variants.includes(norm(e.value)));
    if (!hit && want.length >= 3) {
      hit = els.find((e) => e.tagName === 'TEXTAREA' && variants.some((v) => norm(e.value).includes(v)));
    }
    if (!hit) return false;
    reveal(hit);
    return true;
  }

  function focusImage(path) {
    const hit = [...host.querySelectorAll('.img-field input[type=text]')].find((e) => e.value === path);
    if (!hit) return false;
    reveal(hit);
    return true;
  }

  rerender();
  return { rerender, focusText, focusImage };
}
