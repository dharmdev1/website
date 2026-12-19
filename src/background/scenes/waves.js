import { dotTexture, quality, gradientColors } from './util.js';

// A rolling field of dots, like a wave surface seen from above.
export default function create({ THREE, scene, camera, p }) {
  const q = Math.sqrt(p.density) * quality();
  const cols = Math.round(70 * q);
  const rows = Math.round(44 * q);
  const spacing = 0.5 / q;
  const count = cols * rows;

  const positions = new Float32Array(count * 3);
  let n = 0;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      positions[n++] = (i - cols / 2) * spacing;
      positions[n++] = 0;
      positions[n++] = (j - rows / 2) * spacing - 2;
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color', new THREE.BufferAttribute(
    gradientColors(THREE, count, p.a, p.b, (i) => (i % cols) / cols), 3));

  const material = new THREE.PointsMaterial({
    size: 0.13, map: dotTexture(THREE), vertexColors: true, transparent: true,
    opacity: p.intensity, depthWrite: false,
  });
  const points = new THREE.Points(geometry, material);
  scene.add(points);

  camera.position.set(0, 4.5, 9);
  camera.lookAt(0, 0, -2);
  const k = p.interactive ? 1 : 0;

  return {
    update(t, dt, m) {
      const s = t * p.speed;
      const px = m.x * 8;
      let o = 1;
      for (let idx = 0; idx < count; idx++, o += 3) {
        const x = positions[o - 1];
        const z = positions[o + 1];
        positions[o] =
          Math.sin(x * 0.45 + s * 0.9) * 0.55 +
          Math.cos(z * 0.5 + s * 0.7) * 0.55 +
          Math.sin(Math.hypot(x - px, z + 2) * 0.8 - s * 2) * 0.25 * k;
      }
      geometry.attributes.position.needsUpdate = true;
    },
    dispose() {
      scene.remove(points);
      geometry.dispose();
      material.dispose();
    },
  };
}
