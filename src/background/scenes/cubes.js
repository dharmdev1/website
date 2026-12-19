import { quality } from './util.js';

// A city-block grid of cubes rising and falling in waves.
export default function create({ THREE, scene, camera, p }) {
  const q = Math.sqrt(p.density) * quality();
  const cols = Math.round(24 * q);
  const rows = Math.round(16 * q);
  const gap = 0.9 / q;
  const count = cols * rows;

  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshBasicMaterial({ transparent: true, opacity: Math.min(0.8, p.intensity * 0.75 + 0.05), depthWrite: false });
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const ca = new THREE.Color(p.a);
  const cb = new THREE.Color(p.b);
  const c = new THREE.Color();
  const cell = [];
  let n = 0;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = (i - cols / 2) * gap;
      const z = (j - rows / 2) * gap;
      cell.push(x, z);
      mesh.setColorAt(n++, c.copy(ca).lerp(cb, i / cols));
    }
  }
  mesh.instanceColor.needsUpdate = true;

  const group = new THREE.Group();
  group.add(mesh);
  scene.add(group);
  camera.position.set(0, 9, 12);
  camera.lookAt(0, 0, 0);
  const dummy = new THREE.Object3D();
  const k = p.interactive ? 1 : 0;
  const side = 0.62 * (0.9 / gap > 0 ? gap / 0.9 : 1);

  return {
    update(t, dt, m) {
      const s = t * p.speed;
      for (let i = 0; i < count; i++) {
        const x = cell[i * 2];
        const z = cell[i * 2 + 1];
        const hgt = 0.25 + (Math.sin(x * 0.45 + s) + Math.cos(z * 0.5 + s * 0.8) + 2) * 0.75;
        dummy.position.set(x, hgt / 2 - 1.5, z);
        dummy.scale.set(side, hgt, side);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      group.rotation.y = s * 0.05 + m.x * 0.3 * k;
    },
    dispose() {
      scene.remove(group);
      geometry.dispose();
      material.dispose();
      mesh.dispose();
    },
  };
}
