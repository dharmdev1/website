import { dotTexture, quality } from './util.js';

// A spiral galaxy that slowly turns, tilted toward the viewer.
export default function create({ THREE, scene, camera, p }) {
  const count = Math.round(7000 * p.density * quality());
  const arms = 4;
  const radius = 9;
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const ca = new THREE.Color(p.a);
  const cb = new THREE.Color(p.b);
  const c = new THREE.Color();
  const jitter = (spread) => (Math.random() - 0.5) * spread * (Math.random() + 0.3);

  for (let i = 0; i < count; i++) {
    const r = Math.pow(Math.random(), 1.5) * radius;
    const angle = ((i % arms) / arms) * Math.PI * 2 + r * 0.55;
    const spread = 0.5 + r * 0.14;
    pos[i * 3] = Math.cos(angle) * r + jitter(spread);
    pos[i * 3 + 1] = jitter(spread * 0.45);
    pos[i * 3 + 2] = Math.sin(angle) * r + jitter(spread);
    c.copy(ca).lerp(cb, r / radius);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const material = new THREE.PointsMaterial({
    size: 0.09, map: dotTexture(THREE), vertexColors: true, transparent: true,
    opacity: p.intensity, depthWrite: false, sizeAttenuation: true,
    blending: p.dark === false ? THREE.NormalBlending : THREE.AdditiveBlending,
  });
  const galaxy = new THREE.Points(geometry, material);
  const group = new THREE.Group();
  group.add(galaxy);
  scene.add(group);
  const k = p.interactive ? 1 : 0;

  return {
    update(t, dt, m) {
      group.scale.setScalar(Math.min(1, 0.45 + camera.aspect * 0.4));
      group.position.set(camera.aspect > 1.1 ? Math.tan(Math.PI / 6) * 9 * camera.aspect * 0.42 : 0, camera.aspect > 1.1 ? 0 : 2.2, 0);
      galaxy.rotation.y = t * 0.06 * p.speed;
      group.rotation.x = 1.0 + m.y * 0.18 * k;
      group.rotation.z = m.x * 0.12 * k;
    },
    dispose() {
      scene.remove(group);
      geometry.dispose();
      material.dispose();
    },
  };
}
