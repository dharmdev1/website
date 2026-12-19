// Retro "synthwave" landscape: a scrolling wireframe terrain with a glowing sun.
export default function create({ THREE, scene, camera, p }) {
  const geometry = new THREE.PlaneGeometry(44, 36, 64, 40);
  geometry.rotateX(-Math.PI / 2);
  const attr = geometry.attributes.position;
  const base = Float32Array.from(attr.array);

  const mat = new THREE.MeshBasicMaterial({
    color: p.a, wireframe: true, transparent: true, opacity: Math.min(1, p.intensity + 0.25), depthWrite: false,
  });
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(0, -2.4, -10);
  scene.add(mesh);

  const sunGeo = new THREE.CircleGeometry(4.5, 48);
  const sunMat = new THREE.MeshBasicMaterial({ color: p.b, transparent: true, opacity: p.intensity * 0.85, depthWrite: false });
  const sun = new THREE.Mesh(sunGeo, sunMat);
  sun.position.set(0, 1.6, -27);
  scene.add(sun);

  camera.position.set(0, 1.2, 6);
  camera.lookAt(0, 0, -12);
  const k = p.interactive ? 1 : 0;

  const height = (x, z) => {
    const edge = Math.min(1, Math.max(0, (Math.abs(x) - 4) / 8));
    return edge * (2.6 + Math.sin(x * 0.5 + z * 0.35) * 1.2 + Math.sin(z * 0.6) * 0.9)
      + (1 - edge) * Math.sin(z * 0.9) * 0.08;
  };

  return {
    update(t, dt, m) {
      const scroll = t * p.speed * 2.5;
      const arr = attr.array;
      for (let i = 0; i < attr.count; i++) arr[i * 3 + 1] = height(base[i * 3], base[i * 3 + 2] - scroll);
      attr.needsUpdate = true;
      camera.position.x += (m.x * 1.2 * k - camera.position.x) * 0.05;
    },
    dispose() {
      scene.remove(mesh, sun);
      geometry.dispose(); mat.dispose();
      sunGeo.dispose(); sunMat.dispose();
    },
  };
}
