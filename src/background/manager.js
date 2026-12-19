import { createPhoto3D } from './photo3d.js';
// Three.js background manager.
// Three.js and each scene are loaded lazily, so "none" costs nothing and a missing WebGL
// context just leaves the plain CSS background.

import { isHex } from '../core/dom.js';
import { currentMode } from '../core/theme.js';

const LOADERS = {
  particles: () => import('./scenes/particles.js'),
  network: () => import('./scenes/network.js'),
  waves: () => import('./scenes/waves.js'),
  starfield: () => import('./scenes/starfield.js'),
  knot: () => import('./scenes/knot.js'),
  galaxy: () => import('./scenes/galaxy.js'),
  matrix: () => import('./scenes/matrix.js'),
  terrain: () => import('./scenes/terrain.js'),
  aurora: () => import('./scenes/aurora.js'),
  cubes: () => import('./scenes/cubes.js'),
  helix: () => import('./scenes/helix.js'),
  robot: () => import('./scenes/robot.js'),
  space: () => import('./scenes/space.js'),
};

export const BACKGROUND_TYPES = ['none', ...Object.keys(LOADERS)];

const clamp = (v, lo, hi, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
};

export function normalize(cfg = {}, mode = 'dark') {
  const set = cfg.colors?.[mode] || {};
  return {
    type: LOADERS[cfg.type] ? cfg.type : 'none',
    a: isHex(set.a) ? set.a.trim() : '#6f8cff',
    b: isHex(set.b) ? set.b.trim() : '#ff5fa5',
    speed: clamp(cfg.speed, 0, 4, 0.6),
    density: clamp(cfg.density, 0.2, 2.5, 1),
    intensity: clamp(cfg.intensity, 0, 1, 0.55),
    interactive: cfg.interactive !== false,
    dark: mode !== 'light',
  };
}

export function createBackground(host) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  const clock = { start: performance.now(), last: performance.now() };

  let THREE = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let instance = null;
  let raf = 0;
  let token = 0;
  let lastKey = '';
  let lastConfig = null;
  let broken = false;
  let photoCfg = null;
  let photo3d = null;
  let photoKey = '';

  function stopLoop() {
    cancelAnimationFrame(raf);
    raf = 0;
  }

  function dropPhoto() {
    photo3d?.dispose();
    photo3d = null;
    photoKey = '';
    document.documentElement.classList.remove('photo-3d');
  }

  function disposeScene() {
    dropPhoto();
    if (instance) {
      instance.dispose();
      instance = null;
    }
  }

  function teardown() {
    stopLoop();
    disposeScene();
    if (renderer) {
      renderer.dispose();
      renderer.domElement.remove();
      renderer = null;
    }
    scene = null;
    camera = null;
    host.classList.remove('on');
  }

  function ensureRenderer() {
    if (renderer) return;
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x000000, 0);
    host.append(renderer.domElement);
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (document.hidden || !renderer || !instance) return;
    const dt = Math.min(0.05, (now - clock.last) / 1000);
    clock.last = now;
    mouse.x += (mouse.tx - mouse.x) * 0.05;
    mouse.y += (mouse.ty - mouse.y) * 0.05;
    const t = (now - clock.start) / 1000;
    instance.update(t, dt, mouse);
    photo3d?.place(t, instance, currentType);
    renderer.render(scene, camera);
  }

  function start() {
    stopLoop();
    if (!instance) return;
    if (reduced.matches) {
      // Respect reduced motion: draw one still frame.
      instance.update(2, 0.016, mouse);
      renderer.render(scene, camera);
      return;
    }
    clock.last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  let currentType = 'none';

  // Show the portrait inside the 3D scene when asked, otherwise leave the normal photo on the page.
  function syncPhoto() {
    const want = photoCfg && photoCfg.in3d !== false && photoCfg.enabled !== false && photoCfg.src && instance && currentType !== 'none';
    const key = want ? JSON.stringify([photoCfg.src, photoCfg.zoom, photoCfg.offsetX, photoCfg.offsetY, lastKey]) : '';
    if (key === photoKey) return;
    dropPhoto();
    if (!want) return;
    photoKey = key;
    const p = normalize(lastConfig, currentMode());
    if (tint) p.a = tint;
    photo3d = createPhoto3D({
      THREE, scene, camera, mouse, image: photoCfg.src, p,
      zoom: photoCfg.zoom, offsetX: photoCfg.offsetX, offsetY: photoCfg.offsetY, speed: p.speed,
      onReady() {
        document.documentElement.classList.add('photo-3d');
        if (reduced.matches && instance) { photo3d.place(2, instance, currentType); renderer.render(scene, camera); }
      },
      onFail() { dropPhoto(); },
    });
  }

  async function update(raw, photo) {
    if (photo !== undefined) photoCfg = photo;
    lastConfig = raw || {};
    const p = normalize(lastConfig, currentMode());
    if (tint) p.a = tint;
    const key = JSON.stringify(p);
    if (key === lastKey && (instance || p.type === 'none')) { syncPhoto(); return; }
    lastKey = key;

    const mine = ++token;
    if (p.type === 'none' || broken) {
      currentType = 'none';
      teardown();
      return;
    }

    try {
      if (!THREE) THREE = await import('../../vendor/three.module.min.js');
      const mod = await LOADERS[p.type]();
      if (mine !== token) return;

      ensureRenderer();
      disposeScene();
      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200);
      camera.position.set(0, 0, 9);
      instance = mod.default({ THREE, scene, camera, p });
      currentType = p.type;
      host.classList.add('on');
      start();
      syncPhoto();
    } catch (err) {
      console.warn('3D background disabled:', err);
      broken = true;
      teardown();
    }
  }

  // Hovering a role word in the headline shifts the wallpaper color toward that role.
  const ROLE_COLORS = { dev: '#6f8cff', design: '#ff5fa5', qa: '#37d596' };
  let tint = null;
  let tintTimer = 0;
  window.addEventListener('role-tint', (e) => {
    clearTimeout(tintTimer);
    tintTimer = setTimeout(() => {
      tint = ROLE_COLORS[e.detail] || null;
      if (lastConfig) update(lastConfig);
    }, 140);
  });

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (!renderer || !camera) return;
      renderer.setSize(window.innerWidth, window.innerHeight);
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      if (reduced.matches && instance) {
        instance.update(2, 0.016, mouse);
        renderer.render(scene, camera);
      }
    }, 120);
  });

  window.addEventListener('pointermove', (e) => {
    mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.ty = -((e.clientY / window.innerHeight) * 2 - 1);
  }, { passive: true });

  // Colors differ between light and dark mode, so rebuild when the theme flips.
  window.addEventListener('themechange', () => { if (lastConfig) update(lastConfig); });

  return { update, destroy: teardown };
}
