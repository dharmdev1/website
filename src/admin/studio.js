// Wallpaper studio: the visual picker shown at the top of the Appearance tab.
// It edits theme.background in place; the live preview updates as you click.

import { h } from '../core/dom.js';
import { BACKGROUNDS } from './schema.js';

const PALETTES = [
  { n: 'Site', dark: ['#6f8cff', '#ff5fa5'], light: ['#2a55ff', '#d92a7f'] },
  { n: 'Aqua', dark: ['#37d5ff', '#8a6bff'], light: ['#0a8fb8', '#5a3be0'] },
  { n: 'Mint', dark: ['#37d596', '#d4ff6a'], light: ['#13935c', '#7a9a00'] },
  { n: 'Sunset', dark: ['#ff8a4c', '#ff4f8b'], light: ['#d9570f', '#d92a60'] },
  { n: 'Ice', dark: ['#bfe6ff', '#6f8cff'], light: ['#4a7fb0', '#2a55ff'] },
];

// Light-mode colors need to be darker to stay visible on a light page.
function darken(hex, amount = 0.22) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.round(v * (1 - amount))));
  return `#${ch.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export function wallpaperStudio(bg, onChange) {
  bg.colors ??= {};
  bg.colors.dark ??= { a: '#6f8cff', b: '#ff5fa5' };
  bg.colors.light ??= { a: '#2a55ff', b: '#d92a7f' };

  const chips = BACKGROUNDS.map(([id, label]) => h('button', {
    type: 'button', class: 'chip-btn', 'aria-pressed': 'false', dataset: { type: id },
    onClick() { bg.type = id; sync(); onChange(); },
  }, label));

  const swatches = PALETTES.map((pl) => h('button', {
    type: 'button', class: 'sw-btn', title: pl.n, 'aria-label': `Palette ${pl.n}`, 'aria-pressed': 'false',
    style: `background:linear-gradient(135deg,${pl.dark[0]},${pl.dark[1]})`,
    onClick() {
      [bg.colors.dark.a, bg.colors.dark.b] = pl.dark;
      [bg.colors.light.a, bg.colors.light.b] = pl.light;
      sync(); onChange();
    },
  }));

  const pickers = {};
  const picker = (mode, key, label) => {
    const input = h('input', {
      type: 'color',
      onInput() {
        bg.colors[mode][key] = input.value;
        if (mode === 'dark' && !separateLight.open) bg.colors.light[key] = darken(input.value);
        sync(); onChange();
      },
    });
    pickers[`${mode}.${key}`] = input;
    return h('label', { class: 'studio-ctl' }, input, label);
  };

  const sliders = {};
  const slider = (key, label, min, max, step) => {
    const out = h('output');
    const input = h('input', {
      type: 'range', min, max, step,
      onInput() { bg[key] = Number(input.value); out.textContent = input.value; onChange(); },
    });
    sliders[key] = { input, out };
    return h('label', { class: 'studio-ctl' }, label, input, out);
  };

  const interactive = h('input', { type: 'checkbox', onChange() { bg.interactive = interactive.checked; onChange(); } });

  function sync() {
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.type === bg.type)));
    swatches.forEach((s, i) => {
      const pl = PALETTES[i];
      s.setAttribute('aria-pressed', String(bg.colors.dark.a === pl.dark[0] && bg.colors.dark.b === pl.dark[1]));
    });
    for (const mode of ['dark', 'light']) {
      for (const key of ['a', 'b']) pickers[`${mode}.${key}`].value = String(bg.colors[mode][key] || '#888888').toLowerCase();
    }
    for (const [key, { input, out }] of Object.entries(sliders)) {
      input.value = String(bg[key] ?? 1);
      out.textContent = input.value;
    }
    interactive.checked = bg.interactive !== false;
  }

  const separateLight = h('details', { class: 'studio-adv' },
    h('summary', {}, 'Set light-mode colors separately (otherwise made automatically)'),
    h('div', { class: 'studio-row' }, picker('light', 'a', 'Light: main'), picker('light', 'b', 'Light: second')));

  const root = h('section', { class: 'studio', 'aria-label': 'Wallpaper studio' },
    h('h2', {}, 'Wallpaper studio'),
    h('p', { class: 'help' }, 'Pick a wallpaper and tune it. The preview on the right changes instantly. Press Save when you like it.'),
    h('div', { class: 'chips-row', role: 'group', 'aria-label': 'Wallpaper style' }, chips),
    h('div', { class: 'studio-row' },
      h('div', { class: 'pal-row', role: 'group', 'aria-label': 'Color palette' }, swatches),
      picker('dark', 'a', 'Main'), picker('dark', 'b', 'Second')),
    separateLight,
    h('div', { class: 'studio-row' },
      slider('speed', 'Speed', 0, 4, 0.1),
      slider('density', 'Amount', 0.2, 2.5, 0.1),
      slider('intensity', 'Brightness', 0, 1, 0.05),
      h('label', { class: 'studio-ctl' }, interactive, 'Follows the mouse')));

  sync();
  return root;
}
