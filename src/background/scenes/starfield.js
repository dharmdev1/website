import { dotTexture, quality, gradientColors } from './util.js';

// Stars streaming toward the viewer.
export default function create({ THREE, scene, camera, p }) {
  const count = Math.round(900 * p.density * quality());
  const near = 4;
  const far = -80;
  const positions = new Float32Array(count * 3);
  const reset = (i, anywhere) => {
    positions[i * 3] = (Math.random() - 0.5) * 48;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 28;
    positions[i * 3 + 2] = anywhere ? far + Math.random() * (near - far) : far;
  };
  for (let i = 0; i < count; i++) reset(i, true);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color', new THREE.BufferAttribute(gradientColors(THREE, count, p.a, p.b), 3));
  const material = new THREE.PointsMaterial({
    size: 0.28, map: dotTexture(THREE), vertexColors: true, transparent: true,
    opacity: p.intensity, depthWrite: false,
  });
  const points = new THREE.Points(geometry, material);
  scene.add(points);
  camera.position.set(0, 0, 6);
  const k = p.interactive ? 1 : 0;

  return {
    update(t, dt, m) {
      const dz = dt * p.speed * 6;
      for (let i = 0; i < count; i++) {
        positions[i * 3 + 2] += dz;
        if (positions[i * 3 + 2] > near) reset(i, false);
      }
      geometry.attributes.position.needsUpdate = true;
      camera.position.x += (m.x * 1.4 * k - camera.position.x) * 0.05;
      camera.position.y += (m.y * 0.9 * k - camera.position.y) * 0.05;
    },
    dispose() {
      scene.remove(points);
      geometry.dispose();
      material.dispose();
    },
  };
}
