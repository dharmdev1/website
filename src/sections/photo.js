// Hero photo: ring, shape, crop, badge, 3D tilt with shine and the x-ray brain.
// One global pointer listener drives the effects, so re-rendering never stacks listeners.

import { h, imgSrc, text } from '../core/dom.js';

export const PHOTO_DEFAULTS = {
  enabled: true, image: '', alt: '', position: 'left', shape: 'circle', ring: 'roles', ringWidth: 4, size: 150,
  zoom: 1, offsetX: 0, offsetY: 0, brightness: 1, float: false, bw: false, badge: false,
  badgeText: 'Available for new projects', xray: true, tilt: true, in3d: true,
};

const SHAPES = {
  circle: { r: '50%' },
  rounded: { r: '22%' },
  squircle: { r: '34%' },
  hex: { clip: 'polygon(25% 5%,75% 5%,98% 50%,75% 95%,25% 95%,2% 50%)' },
  arch: { r: '999px 999px 18px 18px' },
};
const RINGS = ['roles', 'solid', 'glow', 'none'];
const POSITIONS = ['above', 'left', 'right'];
const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

export function photoConfig(raw = {}) {
  const c = { ...PHOTO_DEFAULTS, ...raw };
  return {
    ...c,
    position: POSITIONS.includes(c.position) ? c.position : 'left',
    shape: SHAPES[c.shape] ? c.shape : 'circle',
    ring: RINGS.includes(c.ring) ? c.ring : 'roles',
    ringWidth: num(c.ringWidth, 0, 12, 4),
    size: num(c.size, 72, 280, 150),
    zoom: num(c.zoom, 1, 3, 1),
    offsetX: num(c.offsetX, -100, 100, 0),
    offsetY: num(c.offsetY, -100, 100, 0),
    brightness: num(c.brightness, 0.6, 1.4, 1),
  };
}

// Fixed markup, no user data in it.
const XRAY = `<svg viewBox="0 0 100 100" focusable="false"><defs><pattern id="xg" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M6 0H0V6" fill="none" stroke="#9fe8ff" stroke-opacity=".14" stroke-width=".3"/></pattern><radialGradient id="xb" cx="50%" cy="45%" r="55%"><stop offset="0" stop-color="#9fe8ff" stop-opacity=".4"/><stop offset="1" stop-color="#9fe8ff" stop-opacity=".02"/></radialGradient></defs><rect width="100" height="100" fill="url(#xg)"/><g class="rg" fill="none" stroke="#9fe8ff" stroke-opacity=".35" stroke-width=".6" stroke-dasharray="3 4"><circle cx="50" cy="50" r="45"/></g><ellipse cx="50" cy="46" rx="34" ry="38" fill="none" stroke="#9fe8ff" stroke-opacity=".3" stroke-width=".7"/><path d="M38 80c4 8 20 8 24 0" fill="none" stroke="#9fe8ff" stroke-opacity=".3" stroke-width=".7"/><g class="brain"><path d="M50 24c-6-8-20-6-24 3-8 1-13 9-9 17-5 6-2 15 5 18 1 8 10 12 17 7 3 3 8 3 11 0 7 5 16 1 17-7 7-3 10-12 5-18 4-8-1-16-9-17-4-9-18-11-24-3z" fill="url(#xb)" stroke="#9fe8ff" stroke-width="1.2"/><path class="fold" d="M50 24v54M34 38c6 2 9 6 8 11M66 38c-6 2-9 6-8 11M30 56c7-1 12 2 14 8M70 56c-7-1-12 2-14 8M26 46c4 0 7 2 8 5M74 46c-4 0-7 2-8 5" fill="none" stroke="#9fe8ff" stroke-width=".8" opacity=".8"/></g><g stroke="#fff" stroke-width=".6" opacity=".6"><path d="M36 40L50 50M64 40L50 50M38 64L50 50M62 64L50 50"/></g><circle class="nd" cx="36" cy="40" r="2.6" fill="#6f8cff"/><circle class="nd d1" cx="64" cy="40" r="2.6" fill="#ff5fa5"/><circle class="nd d2" cx="38" cy="64" r="2.6" fill="#37d596"/><circle class="nd d3" cx="62" cy="64" r="2.6" fill="#ffd166"/><circle class="nd" cx="50" cy="50" r="2.2" fill="#fff"/><circle r="1.1" fill="#6f8cff"><animateMotion dur="1.6s" repeatCount="indefinite" path="M36 40L50 50"/></circle><circle r="1.1" fill="#ff5fa5"><animateMotion dur="1.8s" repeatCount="indefinite" path="M64 40L50 50"/></circle><circle r="1.1" fill="#37d596"><animateMotion dur="2s" repeatCount="indefinite" path="M38 64L50 50"/></circle><circle r="1.1" fill="#ffd166"><animateMotion dur="1.7s" repeatCount="indefinite" path="M62 64L50 50"/></circle><g class="lb"><text x="22" y="34" fill="#6f8cff">CODE</text></g><g class="lb l1"><text x="58" y="34" fill="#ff5fa5">DESIGN</text></g><g class="lb l2"><text x="28" y="74" fill="#37d596">QA</text></g><g class="lb l3"><text x="58" y="74" fill="#ffd166">AI</text></g></svg><div class="scan"></div>`;

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const isPreview = () => document.documentElement.classList.contains('is-preview');

// ----- global effects (one listener for the whole page) -----
let active = null; // { box, avatar, xr, shine, cfg }
let installed = false;

function installGlobal() {
  if (installed) return;
  installed = true;
  window.addEventListener('pointermove', (e) => {
    if (!active || !active.box.isConnected) return;
    const { avatar, xr, cfg } = active;
    const r = avatar.getBoundingClientRect();
    if (!r.width) return;
    if (cfg.xray && xr) {
      const dx = Math.max(r.left - e.clientX, 0, e.clientX - r.right);
      const dy = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom);
      const near = Math.hypot(dx, dy) < 70;
      xr.classList.toggle('on', near);
      if (near) {
        xr.style.setProperty('--mx', `${Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100))}%`);
        xr.style.setProperty('--my', `${Math.max(0, Math.min(100, ((e.clientY - r.top) / r.height) * 100))}%`);
      }
    }
  }, { passive: true });
}

function attachTilt(box, shine) {
  if (reduced()) return;
  box.addEventListener('pointermove', (e) => {
    if (box.dataset.dragging) return;
    const r = box.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    box.style.transform = `perspective(600px) rotateY(${((x - 0.5) * 22).toFixed(1)}deg) rotateX(${((0.5 - y) * 22).toFixed(1)}deg)`;
    shine.style.setProperty('--sx', `${x * 100}%`);
    shine.style.setProperty('--sy', `${y * 100}%`);
    shine.style.opacity = '1';
  });
  box.addEventListener('pointerleave', () => { box.style.transform = ''; shine.style.opacity = '0'; });
}

// Admin preview only: drag to move the photo inside its frame, wheel to zoom.
function attachDrag(box, avatar, cfg) {
  let start = null;
  const post = (patch) => window.parent.postMessage({ type: 'zi-photo', ...patch }, location.origin);
  avatar.addEventListener('pointerdown', (e) => {
    if (!cfg.image) return;
    start = { x: e.clientX, y: e.clientY, ox: cfg.offsetX, oy: cfg.offsetY, moved: false };
    avatar.setPointerCapture(e.pointerId);
    box.dataset.dragging = '1';
  });
  avatar.addEventListener('pointermove', (e) => {
    if (!start) return;
    const w = avatar.offsetWidth / 100;
    const lim = (cfg.zoom - 1) * 50;
    const nx = Math.max(-lim, Math.min(lim, start.ox + (e.clientX - start.x) / w / cfg.zoom));
    const ny = Math.max(-lim, Math.min(lim, start.oy + (e.clientY - start.y) / w / cfg.zoom));
    if (Math.abs(nx - start.ox) + Math.abs(ny - start.oy) > 0.6) start.moved = true;
    const img = avatar.querySelector('img');
    if (img) img.style.transform = `translate(${nx}%,${ny}%) scale(${cfg.zoom})`;
    start.nx = nx; start.ny = ny;
  });
  avatar.addEventListener('pointerup', () => {
    if (start?.moved) post({ offsetX: Math.round(start.nx * 10) / 10, offsetY: Math.round(start.ny * 10) / 10 });
    start = null;
    delete box.dataset.dragging;
  });
  avatar.addEventListener('wheel', (e) => {
    if (!cfg.image) return;
    e.preventDefault();
    post({ zoom: Math.round(Math.max(1, Math.min(3, cfg.zoom - e.deltaY * 0.002)) * 100) / 100 });
  }, { passive: false });
}

export function renderPhoto(raw) {
  const cfg = photoConfig(raw);
  if (cfg.enabled === false) return null;
  const src = imgSrc(cfg.image);
  const preview = isPreview();
  if (!src && !preview) return null;

  const shape = SHAPES[cfg.shape];
  const ringW = cfg.ring === 'none' ? 0 : cfg.ringWidth;
  const avatar = h('div', {
    class: `avatar ring-${cfg.ring}${src ? '' : ' empty'}${cfg.float ? ' float' : ''}${cfg.bw ? ' bw' : ''}`,
    ...(src ? {} : { dataset: { pick: 'photo' }, role: 'button', tabindex: '0', 'aria-label': 'Add your photo' }),
  });
  avatar.style.setProperty('--sz', `${cfg.size}px`);
  avatar.style.setProperty('--rw', `${ringW}px`);
  avatar.style.borderRadius = shape.r || '0';
  avatar.style.clipPath = shape.clip || 'none';
  if (cfg.ring === 'glow' && shape.clip) avatar.style.boxShadow = 'none';

  const frame = h('div', { class: 'fr' });
  frame.style.borderRadius = shape.r || '0';
  frame.style.clipPath = shape.clip || 'none';
  if (src) {
    const img = h('img', { src, alt: text(cfg.alt), decoding: 'async', draggable: 'false' });
    img.style.transform = `translate(${cfg.offsetX}%,${cfg.offsetY}%) scale(${cfg.zoom})`;
    if (!cfg.bw && cfg.brightness !== 1) img.style.filter = `brightness(${cfg.brightness})`;
    frame.append(img);
  } else {
    frame.append(h('span', {}, 'Click to add your photo'));
  }
  avatar.append(frame);

  const box = h('div', { class: 'avbox' }, avatar);
  let xr = null;
  let shine = null;
  if (src) {
    shine = h('div', { class: 'shine', 'aria-hidden': 'true' });
    avatar.append(shine);
    if (cfg.xray) {
      xr = h('div', { class: 'xr', 'aria-hidden': 'true' });
      xr.append(document.createRange().createContextualFragment(XRAY));
      avatar.append(xr);
    }
    if (cfg.badge && cfg.badgeText) box.append(h('div', { class: 'badge' }, h('i'), h('span', {}, text(cfg.badgeText))));
    if (cfg.tilt) attachTilt(box, shine);
  }
  if (preview) attachDrag(box, avatar, cfg);

  installGlobal();
  active = { box, avatar, xr, shine, cfg };
  return box;
}
