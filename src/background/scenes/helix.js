import { dotTexture } from './util.js';

// A rotating DNA-style double helix with rungs, offset to the side on wide screens.
export default function create({ THREE, scene, camera, p }) {
  const n = 90;
  const radius = 1.7;
  const rungEvery = 3;
  const rungs = Math.floor(n / rungEvery);
  const pos = new Float32Array(n * 2 * 3);
  const segs = new Float32Array(rungs * 6);

  const pointGeo = new THREE.BufferGeometry();
  pointGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  const col = new Float32Array(n * 2 * 3);
  const ca = new THREE.Color(p.a);
  const cb = new THREE.Color(p.b);
  for (let i = 0; i < n * 2; i++) {
    const c = i < n ? ca : cb;
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  pointGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pointMat = new THREE.PointsMaterial({
    size: 0.26, map: dotTexture(THREE), vertexColors: true, transparent: true,
    opacity: Math.min(1, p.intensity + 0.3), depthWrite: false,
  });

  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(segs, 3).setUsage(THREE.DynamicDrawUsage));
  const lineMat = new THREE.LineBasicMaterial({ color: p.b, transparent: true, opacity: p.intensity * 0.5, depthWrite: false });

  const group = new THREE.Group();
  group.add(new THREE.LineSegments(lineGeo, lineMat), new THREE.Points(pointGeo, pointMat));
  group.rotation.z = 0.35;
  scene.add(group);
  const k = p.interactive ? 1 : 0;

  return {
    update(t, dt, m) {
      const phase = t * 0.6 * p.speed;
      let r = 0;
      for (let i = 0; i < n; i++) {
        const y = (i - n / 2) * 0.17;
        const a = i * 0.32 + phase;
        const x1 = Math.cos(a) * radius, z1 = Math.sin(a) * radius;
        const x2 = -x1, z2 = -z1;
        pos[i * 3] = x1; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z1;
        pos[(n + i) * 3] = x2; pos[(n + i) * 3 + 1] = y; pos[(n + i) * 3 + 2] = z2;
        if (i % rungEvery === 0 && r < rungs) {
          segs[r * 6] = x1; segs[r * 6 + 1] = y; segs[r * 6 + 2] = z1;
          segs[r * 6 + 3] = x2; segs[r * 6 + 4] = y; segs[r * 6 + 5] = z2;
          r++;
        }
      }
      pointGeo.attributes.position.needsUpdate = true;
      lineGeo.attributes.position.needsUpdate = true;
      const wide = camera.aspect > 1.1;
      group.position.x = wide ? 3.8 : 0;
      group.rotation.y = m.x * 0.35 * k;
      group.rotation.x = -m.y * 0.15 * k;
    },
    dispose() {
      scene.remove(group);
      pointGeo.dispose(); pointMat.dispose();
      lineGeo.dispose(); lineMat.dispose();
    },
  };
}
