import { dotTexture, quality, fadePointsMaterial } from './util.js';

// Falling streams of glowing dots with fading tails.
export default function create({ THREE, scene, camera, p }) {
  const streams = Math.round(90 * p.density * quality());
  const len = 16;
  const spacing = 0.36;
  const total = streams * len;
  const spreadX = Math.max(10, 6.5 * camera.aspect);

  const pos = new Float32Array(total * 3);
  const size = new Float32Array(total);
  const alpha = new Float32Array(total);
  const color = new Float32Array(total * 3);
  const head = new Float32Array(streams);
  const speed = new Float32Array(streams);
  const sx = new Float32Array(streams);
  const sz = new Float32Array(streams);

  const ca = new THREE.Color(p.a);
  const cb = new THREE.Color(p.b);
  const c = new THREE.Color();
  const white = new THREE.Color('#ffffff');

  for (let s = 0; s < streams; s++) {
    sx[s] = (Math.random() - 0.5) * 2 * spreadX;
    sz[s] = -5 + Math.random() * 7;
    head[s] = (Math.random() - 0.5) * 16;
    speed[s] = 1.2 + Math.random() * 2.4;
    const mix = Math.random();
    for (let k = 0; k < len; k++) {
      const i = s * len + k;
      const fade = 1 - k / len;
      pos[i * 3] = sx[s];
      pos[i * 3 + 2] = sz[s];
      alpha[i] = Math.pow(fade, 1.6);
      size[i] = k === 0 ? 0.34 : 0.14 + 0.12 * fade;
      c.copy(ca).lerp(cb, mix);
      if (k === 0) c.lerp(white, 0.6);
      color[i * 3] = c.r; color[i * 3 + 1] = c.g; color[i * 3 + 2] = c.b;
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(color, 3));
  const material = fadePointsMaterial(THREE, {
    map: dotTexture(THREE), opacity: Math.min(1, p.intensity + 0.15), additive: p.dark !== false,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);
  const k2 = p.interactive ? 1 : 0;

  return {
    update(t, dt, m) {
      for (let s = 0; s < streams; s++) {
        head[s] -= speed[s] * dt * p.speed;
        if (head[s] < -7.5) head[s] = 7.5 + Math.random() * 4;
        for (let k = 0; k < len; k++) pos[(s * len + k) * 3 + 1] = head[s] + k * spacing;
      }
      geometry.attributes.position.needsUpdate = true;
      points.position.x = m.x * 0.8 * k2;
    },
    dispose() {
      scene.remove(points);
      geometry.dispose();
      material.dispose();
    },
  };
}
