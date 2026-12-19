import { isHex } from './dom.js';

const KEY = 'zi.theme';
const ROLES = ['dev', 'design', 'qa'];

function read() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}
function write(v) {
  try { localStorage.setItem(KEY, v); } catch { /* storage may be blocked */ }
}

export function currentMode() {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

// Saved visitor choice wins, then the default set in theme.json, then the system setting.
export function resolveMode(theme, { ignoreSaved = false } = {}) {
  const saved = ignoreSaved ? null : read();
  if (saved === 'light' || saved === 'dark') return saved;
  const def = theme?.defaultMode;
  if (def === 'light' || def === 'dark') return def;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function setMode(mode, persist = false) {
  const next = mode === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', next === 'light' ? '#eceee9' : '#0e1114');
  if (persist) write(next);
  window.dispatchEvent(new CustomEvent('themechange', { detail: next }));
}

export function applyPalette(theme) {
  const root = document.documentElement;
  for (const role of ROLES) {
    const c = theme?.colors?.[role];
    if (isHex(c?.light)) root.style.setProperty(`--${role}-l`, c.light.trim());
    if (isHex(c?.dark)) root.style.setProperty(`--${role}-d`, c.dark.trim());
  }
}
