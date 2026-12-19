import { dotTexture, quality } from './util.js';

// Floating nodes that connect with lines when they come close to each other.
export default function create({ THREE, scene, camera, p }) {
  const count = Math.round(70 * p.density * quality());
  const maxSegments = count * 6;
  const maxDist = 3;
  const maxDist2 = maxDist * maxDist;

  const pos = new Float32Array(count * 3);
  const vel = new Float32Array(count * 3);
  const spreadX = () => Math.max(3, 5.5 * camera.aspect);
  const sx = spreadX();
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 2 * sx;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 11;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 6;
    vel[i * 3] = (Math.random() - 0.5) * 0.6;
    vel[i * 3 + 1] = (Math.random() - 0.5) * 0.6;
    vel[i * 3 + 2] = (Math.random() - 0.5) * 0.3;
  }

  const pointGeo = new THREE.BufferGeometry();
  pointGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  const pointMat = new THREE.PointsMaterial({
    size: 0.22, map: dotTexture(THREE), color: p.b, transparent: true,
    opacity: Math.min(1, p.intensity + 0.2), depthWrite: false,
  });

  const segments = new Float32Array(maxSegments * 6);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(segments, 3).setUsage(THREE.DynamicDrawUsage));
  lineGeo.setDrawRange(0, 0);
  const lineMat = new THREE.LineBasicMaterial({
    color: p.a, transparent: true, opacity: p.intensity * 0.45, depthWrite: false,
  });

  const group = new THREE.Group();
  group.add(new THREE.LineSegments(lineGeo, lineMat), new THREE.Points(pointGeo, pointMat));
  scene.add(group);
  const k = p.interactive ? 1 : 0;

  return {
    update(t, dt, m) {
      const bx = spreadX();
      const step = dt * p.speed;
      for (let i = 0; i < count; i++) {
        const o = i * 3;
        pos[o] += vel[o] * step;
        pos[o + 1] += vel[o + 1] * step;
        pos[o + 2] += vel[o + 2] * step;
        if (pos[o] > bx || pos[o] < -bx) { vel[o] *= -1; pos[o] = Math.max(-bx, Math.min(bx, pos[o])); }
        if (pos[o + 1] > 5.5 || pos[o + 1] < -5.5) vel[o + 1] *= -1;
        if (pos[o + 2] > 3 || pos[o + 2] < -3) vel[o + 2] *= -1;
      }

      let n = 0;
      for (let i = 0; i < count && n < maxSegments; i++) {
        for (let j = i + 1; j < count && n < maxSegments; j++) {
          const dx = pos[i * 3] - pos[j * 3];
          const dy = pos[i * 3 + 1] - pos[j * 3 + 1];
          const dz = pos[i * 3 + 2] - pos[j * 3 + 2];
          if (dx * dx + dy * dy + dz * dz < maxDist2) {
            const o = n * 6;
            segments[o] = pos[i * 3]; segments[o + 1] = pos[i * 3 + 1]; segments[o + 2] = pos[i * 3 + 2];
            segments[o + 3] = pos[j * 3]; segments[o + 4] = pos[j * 3 + 1]; segments[o + 5] = pos[j * 3 + 2];
            n++;
          }
        }
      }
      pointGeo.attributes.position.needsUpdate = true;
      lineGeo.attributes.position.needsUpdate = true;
      lineGeo.setDrawRange(0, n * 2);

      group.rotation.y = m.x * 0.2 * k;
      group.rotation.x = -m.y * 0.12 * k;
    },
    dispose() {
      scene.remove(group);
      pointGeo.dispose(); pointMat.dispose();
      lineGeo.dispose(); lineMat.dispose();
    },
  };
}
