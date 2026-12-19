// Tiny, safe DOM helpers. Content is only ever written with textContent / setAttribute,
// never innerHTML, so values from the JSON files cannot inject markup.

const PROP_KEYS = new Set(['value', 'checked', 'disabled', 'hidden', 'selected', 'open']);

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, val] of Object.entries(props || {})) {
    if (val === null || val === undefined || val === false) continue;
    if (key === 'class') el.className = val;
    else if (key === 'text') el.textContent = val;
    else if (key === 'style') {
      // setAttribute('style') is blocked by the strict CSP, but the CSSOM is allowed.
      for (const decl of String(val).split(';')) {
        const i = decl.indexOf(':');
        if (i > 0) el.style.setProperty(decl.slice(0, i).trim(), decl.slice(i + 1).trim());
      }
    }
    else if (key === 'dataset') Object.assign(el.dataset, val);
    else if (key.startsWith('on') && typeof val === 'function') el.addEventListener(key.slice(2).toLowerCase(), val);
    else if (PROP_KEYS.has(key)) el[key] = val;
    else el.setAttribute(key, val === true ? '' : String(val));
  }
  append(el, children);
  return el;
}

export function append(el, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

export function clear(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
  return el;
}

// Only allow http(s), mailto, tel, in-page and relative links. Blocks javascript: and data: URLs.
export function safeHref(url) {
  const s = String(url ?? '').trim();
  if (!s) return '#';
  if (/^(https?:|mailto:|tel:|#|\/|\.\/|\.\.\/)/i.test(s)) return s;
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return '#';
  return s;
}

export function safeSrc(url) {
  const s = String(url ?? '').trim();
  if (!s) return '';
  if (/^https:\/\//i.test(s) || /^(\/|\.\/|\.\.\/)/.test(s)) return s;
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return '';
  return s;
}

// Admin preview only: images uploaded but not yet published are shown from memory.
let previewMedia = {};
export function setPreviewMedia(map) { previewMedia = map && typeof map === 'object' ? map : {}; }
export function imgSrc(url) {
  const s = safeSrc(url);
  return previewMedia[s] || s;
}

export function isExternal(href) {
  return /^https?:\/\//i.test(href) && new URL(href, location.href).origin !== location.origin;
}

export function isHex(v) {
  return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v.trim());
}

export function roleClass(role) {
  return ['dev', 'design', 'qa'].includes(role) ? role : '';
}

export function text(v, fallback = '') {
  return typeof v === 'string' ? v : v == null ? fallback : String(v);
}

export function list(v) {
  return Array.isArray(v) ? v : [];
}
