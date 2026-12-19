// A slowly turning wireframe torus knot, offset to the side on wide screens.
export default function create({ THREE, scene, camera, p }) {
  const outerGeo = new THREE.TorusKnotGeometry(1.7, 0.5, 180, 20);
  const innerGeo = new THREE.TorusKnotGeometry(0.8, 0.25, 120, 12);
  const outerMat = new THREE.MeshBasicMaterial({
    color: p.a, wireframe: true, transparent: true, opacity: p.intensity * 0.5, depthWrite: false,
  });
  const innerMat = new THREE.MeshBasicMaterial({
    color: p.b, wireframe: true, transparent: true, opacity: p.intensity * 0.6, depthWrite: false,
  });

  const group = new THREE.Group();
  group.add(new THREE.Mesh(outerGeo, outerMat), new THREE.Mesh(innerGeo, innerMat));
  scene.add(group);
  const k = p.interactive ? 1 : 0;

  return {
    update(t, dt, m) {
      const wide = camera.aspect > 1.1;
      group.position.x = wide ? 3.6 : 0;
      group.scale.setScalar(wide ? 1 : 0.8);
      group.rotation.x = t * 0.15 * p.speed + m.y * 0.2 * k;
      group.rotation.y = t * 0.2 * p.speed + m.x * 0.3 * k;
    },
    dispose() {
      scene.remove(group);
      outerGeo.dispose(); innerGeo.dispose();
      outerMat.dispose(); innerMat.dispose();
    },
  };
}
