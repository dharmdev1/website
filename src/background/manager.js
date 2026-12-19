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

  function stopLoop() {
    cancelAnimationFrame(raf);
    raf = 0;
  }

  function disposeScene() {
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
    instance.update((now - clock.start) / 1000, dt, mouse);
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

  async function update(raw) {
    lastConfig = raw || {};
    const p = normalize(lastConfig, currentMode());
    const key = JSON.stringify(p);
    if (key === lastKey && (instance || p.type === 'none')) return;
    lastKey = key;

    const mine = ++token;
    if (p.type === 'none' || broken) {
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
      host.classList.add('on');
      start();
    } catch (err) {
      console.warn('3D background disabled:', err);
      broken = true;
      teardown();
    }
  }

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
