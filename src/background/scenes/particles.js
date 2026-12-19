import { dotTexture, quality, gradientColors } from './util.js';

// Drifting cloud of glowing dots that tilts with the pointer.
export default function create({ THREE, scene, p }) {
  const count = Math.round(1200 * p.density * quality());
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 26;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 16;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 14;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(gradientColors(THREE, count, p.a, p.b), 3));

  const material = new THREE.PointsMaterial({
    size: 0.16,
    map: dotTexture(THREE),
    vertexColors: true,
    transparent: true,
    opacity: p.intensity,
    depthWrite: false,
    sizeAttenuation: true,
  });

  const points = new THREE.Points(geometry, material);
  scene.add(points);
  const k = p.interactive ? 1 : 0;

  return {
    update(t, dt, m) {
      points.rotation.y = t * 0.04 * p.speed + m.x * 0.25 * k;
      points.rotation.x = Math.sin(t * 0.05 * p.speed) * 0.1 - m.y * 0.15 * k;
      points.position.y = Math.sin(t * 0.2 * p.speed) * 0.3;
    },
    dispose() {
      scene.remove(points);
      geometry.dispose();
      material.dispose();
    },
  };
}
