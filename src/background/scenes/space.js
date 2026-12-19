import { dotTexture, quality } from './util.js';

// Deep space: a banded planet with a ring and a moon, a star field and the odd shooting star.
export default function create({ THREE, scene, camera, p }) {
  const dark = p.dark !== false;
  const disposables = [];
  const track = (o) => { disposables.push(o); return o; };
  const a = new THREE.Color(p.a);
  const b = new THREE.Color(p.b);

  function bandTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    for (let y = 0; y < 128; y++) {
      const v = 0.5 + 0.5 * Math.sin(y * 0.22 + Math.sin(y * 0.07) * 2.4);
      const col = a.clone().lerp(b, v);
      g.fillStyle = `rgb(${col.r * 255 | 0},${col.g * 255 | 0},${col.b * 255 | 0})`;
      g.fillRect(0, y, 256, 1);
    }
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`;
      g.fillRect(Math.random() * 256, Math.random() * 128, 30 + Math.random() * 80, 2);
    }
    return track(new THREE.CanvasTexture(c));
  }

  function ringTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 4;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 256, 0);
    for (let i = 0; i <= 16; i++) grad.addColorStop(i / 16, `rgba(255,255,255,${i % 3 === 0 ? 0.05 : 0.3 + Math.random() * 0.5})`);
    g.fillStyle = grad; g.fillRect(0, 0, 256, 4);
    return track(new THREE.CanvasTexture(c));
  }

  const system = new THREE.Group();
  scene.add(system);
  const alpha = Math.min(1, 0.35 + p.intensity);

  const planetGeo = track(new THREE.SphereGeometry(2, 48, 32));
  const planetMat = track(new THREE.MeshLambertMaterial({ map: bandTexture(), transparent: true, opacity: alpha }));
  const planet = new THREE.Mesh(planetGeo, planetMat);
  system.add(planet);

  const ringGeo = track(new THREE.RingGeometry(2.8, 4.4, 96, 1));
  const uv = ringGeo.attributes.uv; const posA = ringGeo.attributes.position;
  for (let i = 0; i < uv.count; i++) {
    const r = Math.hypot(posA.getX(i), posA.getY(i));
    uv.setXY(i, (r - 2.8) / 1.6, 0.5);
  }
  const ringMat = track(new THREE.MeshBasicMaterial({
    map: ringTexture(), color: b, side: THREE.DoubleSide, transparent: true, opacity: alpha * 0.8, depthWrite: false,
  }));
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = Math.PI / 2 - 0.35;
  ring.rotation.y = -0.25;
  system.add(ring);

  const moonGeo = track(new THREE.SphereGeometry(0.35, 24, 16));
  const moonMat = track(new THREE.MeshLambertMaterial({ color: dark ? 0xcfd6e4 : 0x8892a6, transparent: true, opacity: alpha }));
  const moon = new THREE.Mesh(moonGeo, moonMat);
  system.add(moon);

  const sun = new THREE.DirectionalLight(0xffffff, 2.1);
  sun.position.set(-6, 3, 5);
  const ambient = new THREE.AmbientLight(dark ? 0x334466 : 0x8899bb, dark ? 1.0 : 1.4);
  scene.add(sun, ambient);

  // Stars.
  const n = Math.round(700 * p.density * quality());
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 40;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 24;
    pos[i * 3 + 2] = -6 - Math.random() * 20;
  }
  const starGeo = track(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const starMat = track(new THREE.PointsMaterial({
    color: dark ? 0xffffff : 0x3a4566, size: 0.12, map: dotTexture(THREE), transparent: true,
    opacity: Math.min(1, p.intensity + 0.3), depthWrite: false,
  }));
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // Shooting stars.
  const shooters = Array.from({ length: 3 }, () => {
    const geo = track(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(-1.6, 0.5, 0)]));
    const mat = track(new THREE.LineBasicMaterial({ color: dark ? 0xffffff : 0x2a3558, transparent: true, opacity: 0 }));
    const line = new THREE.Line(geo, mat);
    scene.add(line);
    return { line, mat, life: 0, wait: Math.random() * 6, vx: 0, vy: 0 };
  });

  const k = p.interactive ? 1 : 0;

  return {
    update(t, dt, m) {
      const wide = camera.aspect > 1.1;
      system.position.set(wide ? 4.2 : 0, wide ? 0 : 2.2, 0);
      system.scale.setScalar(wide ? 1 : 0.6);
      system.rotation.z = -0.18;
      planet.rotation.y = t * 0.12 * p.speed;
      ring.rotation.z = t * 0.03 * p.speed;
      const ma = t * 0.45 * p.speed;
      moon.position.set(Math.cos(ma) * 5.4, Math.sin(ma * 0.5) * 0.8, Math.sin(ma) * 3.4);
      system.rotation.y = m.x * 0.25 * k;
      system.rotation.x = -m.y * 0.15 * k;
      stars.position.x = -m.x * 0.6 * k;
      stars.position.y = -m.y * 0.4 * k;
      stars.rotation.z = t * 0.004 * p.speed;

      for (const s of shooters) {
        s.wait -= dt;
        if (s.life <= 0 && s.wait <= 0) {
          s.life = 1; s.wait = 4 + Math.random() * 6;
          s.line.position.set((Math.random() - 0.2) * 14, 3 + Math.random() * 4, -4);
          s.vx = -(7 + Math.random() * 4); s.vy = -(2.5 + Math.random() * 2);
          s.line.rotation.z = Math.atan2(-s.vy, -s.vx) + Math.PI;
        }
        if (s.life > 0) {
          s.life -= dt * 1.4 * Math.max(0.3, p.speed);
          s.line.position.x += s.vx * dt * p.speed; s.line.position.y += s.vy * dt * p.speed;
          s.mat.opacity = Math.max(0, s.life) * Math.min(1, p.intensity + 0.3);
        } else s.mat.opacity = 0;
      }
    },
    dispose() {
      scene.remove(system, stars, sun, ambient, ...shooters.map((s) => s.line));
      disposables.forEach((d) => d.dispose());
    },
  };
}
