// Puts the portrait inside the 3D wallpaper: a textured disc with a ring in the wallpaper colors.
// Robot: the robot raises a hand and holds it. Galaxy: it orbits. Everything else: it floats in the corner.

export function createPhoto3D({ THREE, scene, camera, mouse, image, p, zoom = 1, offsetX = 0, offsetY = 0, speed = 1, onReady, onFail }) {
  let mesh = null;
  let dead = false;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.decoding = 'async';
  img.onload = () => {
    if (dead) return;
    try {
      const S = 512;
      const c = document.createElement('canvas');
      c.width = c.height = S;
      const g = c.getContext('2d');
      const gr = g.createLinearGradient(0, 0, S, S);
      gr.addColorStop(0, p.a);
      gr.addColorStop(1, p.b);
      g.fillStyle = gr;
      g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 4, 0, Math.PI * 2); g.fill();
      g.save();
      g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 26, 0, Math.PI * 2); g.clip();
      const sc = Math.max(S / img.width, S / img.height) * zoom;
      const w = img.width * sc;
      const h = img.height * sc;
      g.drawImage(img, (S - w) / 2 + (offsetX / 100) * S, (S - h) / 2 + (offsetY / 100) * S, w, h);
      g.restore();
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(2.4, 2.4),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }),
      );
      mesh.renderOrder = 10;
      scene.add(mesh);
      onReady?.();
    } catch {
      onFail?.();
    }
  };
  img.onerror = () => { if (!dead) onFail?.(); };
  img.src = image;

  return {
    // `instance` is the running scene; it may offer photoAnchor() and holdPhoto().
    place(t, instance, type) {
      if (!mesh) return;
      const hh = Math.tan(Math.PI / 6) * 7;
      const hw = hh * camera.aspect;
      const wide = camera.aspect > 1.1;
      const hold = type === 'robot' && instance?.holdPhoto;
      instance?.holdPhoto?.(type === 'robot');
      if (hold) {
        const k = wide ? 0.62 : 0.42;
        const v = instance.photoAnchor(new THREE.Vector3());
        mesh.scale.setScalar(k);
        mesh.position.set(v.x, v.y + 0.75 * k + 0.2, 0.5);
        mesh.rotation.set(-mouse.y * 0.2, mouse.x * 0.35, Math.sin(t * 3) * 0.08);
        return;
      }
      if (type === 'galaxy') {
        const a = t * 0.35 * speed;
        const gs = wide ? 0.9 : 0.55;
        mesh.scale.setScalar(gs);
        mesh.position.set((wide ? hw * 0.5 : 0) + Math.cos(a) * 1.8 * gs, (wide ? 0 : hh * 0.5) + Math.sin(a) * 0.9 * gs, 0);
        mesh.rotation.set(-mouse.y * 0.2, Math.sin(a) * 0.5 + mouse.x * 0.3, a * 0.2);
        return;
      }
      mesh.scale.setScalar(wide ? 1 : 0.6);
      mesh.position.set(wide ? hw - 1.7 : hw - 0.9, (wide ? hh - 1.9 : hh - 1.1) + Math.sin(t * 0.9) * 0.15, 2);
      mesh.rotation.set(-mouse.y * 0.2, mouse.x * 0.35, 0);
    },
    dispose() {
      dead = true;
      if (mesh) {
        scene.remove(mesh);
        mesh.material.map.dispose();
        mesh.material.dispose();
        mesh.geometry.dispose();
        mesh = null;
      }
    },
    get ready() { return Boolean(mesh); },
  };
}
