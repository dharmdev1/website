import { dotTexture, quality } from './util.js';

// A friendly wireframe robot that hovers beside the content. Its eyes follow the mouse,
// it blinks now and then, and a few small drones orbit around it.
export default function create({ THREE, scene, camera, p }) {
  const root = new THREE.Group();
  scene.add(root);
  const disposables = [];
  const track = (o) => { disposables.push(o); return o; };

  const fillMat = track(new THREE.MeshBasicMaterial({
    color: p.a, transparent: true, opacity: p.intensity * (p.dark === false ? 0.16 : 0.1), depthWrite: false,
  }));
  const lineMat = track(new THREE.LineBasicMaterial({ color: p.a, transparent: true, opacity: Math.min(1, p.intensity * 1.4) }));
  const eyeMat = track(new THREE.MeshBasicMaterial({ color: p.b }));
  const accentMat = track(new THREE.LineBasicMaterial({ color: p.b, transparent: true, opacity: Math.min(1, p.intensity * 1.4) }));

  function part(geo, x, y, z, accent) {
    track(geo);
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geo, fillMat));
    const edges = track(new THREE.EdgesGeometry(geo));
    g.add(new THREE.LineSegments(edges, accent ? accentMat : lineMat));
    g.position.set(x, y, z);
    root.add(g);
    return g;
  }

  const head = new THREE.Group();
  root.add(head);
  function headPart(geo, x, y, z, accent) {
    const g = part(geo, x, y, z, accent);
    root.remove(g);
    head.add(g);
    return g;
  }

  headPart(new THREE.BoxGeometry(2.2, 1.7, 1.8, 3, 2, 2), 0, 0, 0);
  headPart(new THREE.CylinderGeometry(0.28, 0.28, 0.45, 12), -1.35, 0, 0, true).rotation.z = Math.PI / 2;
  headPart(new THREE.CylinderGeometry(0.28, 0.28, 0.45, 12), 1.35, 0, 0, true).rotation.z = Math.PI / 2;
  headPart(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 6), 0, 1.2, 0);
  const bulb = headPart(new THREE.SphereGeometry(0.15, 12, 8), 0, 1.65, 0, true);

  const eyeGeo = track(new THREE.PlaneGeometry(0.5, 0.36));
  const eyes = [-0.55, 0.55].map((x) => {
    const e = new THREE.Mesh(eyeGeo, eyeMat);
    e.position.set(x, 0.1, 0.92);
    head.add(e);
    return e;
  });
  const mouthGeo = track(new THREE.BufferGeometry().setFromPoints(
    Array.from({ length: 9 }, (_, i) => new THREE.Vector3(-0.5 + i * 0.125, -0.45 + (i % 2 ? 0.08 : -0.02), 0.92)),
  ));
  head.add(new THREE.Line(mouthGeo, accentMat));
  head.position.y = 1.5;

  part(new THREE.CylinderGeometry(0.3, 0.4, 0.4, 10), 0, 0.45, 0);
  part(new THREE.BoxGeometry(2.4, 1.9, 1.3, 3, 3, 2), 0, -0.75, 0);
  part(new THREE.BoxGeometry(0.9, 0.5, 0.1), 0, -0.6, 0.68, true);
  const shoulderL = part(new THREE.SphereGeometry(0.42, 12, 8), -1.55, -0.2, 0);
  const shoulderR = part(new THREE.SphereGeometry(0.42, 12, 8), 1.55, -0.2, 0);
  const armL = part(new THREE.CylinderGeometry(0.22, 0.2, 1.5, 10), -1.7, -1.1, 0);
  const armR = part(new THREE.CylinderGeometry(0.22, 0.2, 1.5, 10), 1.7, -1.1, 0);
  const hand = part(new THREE.SphereGeometry(0.3, 12, 8), 2.32, 1.2, 0, true);
  hand.scale.setScalar(0.001);
  part(new THREE.ConeGeometry(0.7, 0.9, 10), 0, -2.2, 0, true).rotation.x = Math.PI;

  // Small drones.
  const droneGeo = track(new THREE.OctahedronGeometry(0.18));
  const droneEdges = track(new THREE.EdgesGeometry(droneGeo));
  const drones = Array.from({ length: Math.max(2, Math.round(4 * p.density * quality())) }, (_, i) => {
    const d = new THREE.Group();
    d.add(new THREE.Mesh(droneGeo, fillMat), new THREE.LineSegments(droneEdges, accentMat));
    root.add(d);
    return { d, r: 2.8 + i * 0.5, s: 0.6 + i * 0.15, o: (i / 4) * Math.PI * 2, y: (i % 2 ? 1 : -1) * (0.5 + i * 0.2) };
  });

  // Faint dust.
  const n = Math.round(140 * p.density * quality());
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 22;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 12;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 8 - 2;
  }
  const dustGeo = track(new THREE.BufferGeometry());
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dustMat = track(new THREE.PointsMaterial({
    color: p.b, size: 0.09, map: dotTexture(THREE), transparent: true, opacity: p.intensity * 0.7, depthWrite: false,
  }));
  const dust = new THREE.Points(dustGeo, dustMat);
  scene.add(dust);

  const k = p.interactive ? 1 : 0;
  let raise = 0;
  let holding = false;
  let blink = 0;
  let nextBlink = 2;

  return {
    update(t, dt, m) {
      const wide = camera.aspect > 1.1;
      root.position.x = wide ? 3.7 : 0;
      root.position.y = (wide ? 1.1 : 1.6) + Math.sin(t * 0.9 * p.speed) * 0.25;
      root.scale.setScalar(wide ? 0.85 : 0.62);
      root.rotation.y = (wide ? -0.3 : 0) + m.x * 0.5 * k + Math.sin(t * 0.4 * p.speed) * 0.12;
      head.rotation.y = m.x * 0.35 * k;
      head.rotation.x = -m.y * 0.25 * k;
      for (const e of eyes) e.position.x += ((e.position.x > 0 ? 0.55 : -0.55) + m.x * 0.12 * k - e.position.x) * 0.2;
      armL.rotation.z = 0.15 + Math.sin(t * 1.1 * p.speed) * 0.08;
      armR.rotation.z = -0.15 - Math.sin(t * 1.1 * p.speed + 1) * 0.08;
      // When the portrait is shown in 3D, the right arm lifts and the hand holds it up.
      raise += ((holding ? 1 : 0) - raise) * Math.min(1, dt * 4);
      const wave = Math.sin(t * 2.2 * p.speed) * 0.05 * raise;
      armR.position.set(1.7 + 0.23 * raise, -1.1 + 1.6 * raise + wave, 0);
      armR.rotation.z = (1 - raise) * armR.rotation.z + raise * -0.5;
      hand.scale.setScalar(Math.max(0.001, raise));
      hand.position.set(2.32, 1.2 + wave, 0);
      shoulderL.rotation.y = shoulderR.rotation.y = t * 0.5 * p.speed;
      bulb.scale.setScalar(1 + Math.sin(t * 4 * p.speed) * 0.25);

      nextBlink -= dt;
      if (nextBlink <= 0) { blink = 0.14; nextBlink = 2 + Math.random() * 3; }
      blink = Math.max(0, blink - dt);
      for (const e of eyes) e.scale.y = blink > 0 ? 0.1 : 1;

      for (const o of drones) {
        const a = t * o.s * p.speed + o.o;
        o.d.position.set(Math.cos(a) * o.r, o.y + Math.sin(a * 2) * 0.2, Math.sin(a) * o.r * 0.6);
        o.d.rotation.x = a * 2; o.d.rotation.y = a;
      }
      dust.rotation.y = t * 0.02 * p.speed;
    },
    holdPhoto(on) { holding = on; },
    // World position of the raised hand.
    photoAnchor(out) {
      root.updateMatrixWorld(true);
      return root.localToWorld(out.set(2.32, 1.2, 0));
    },
    dispose() {
      scene.remove(root, dust);
      disposables.forEach((d) => d.dispose());
    },
  };
}
