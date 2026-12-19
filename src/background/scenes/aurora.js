// Soft flowing northern-lights curtains, drawn by a fragment shader (very light on the GPU).
export default function create({ THREE, scene, p }) {
  const geometry = new THREE.PlaneGeometry(2, 2);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uA: { value: new THREE.Color(p.a) },
      uB: { value: new THREE.Color(p.b) },
      uOpacity: { value: Math.min(1, p.intensity + 0.3) },
      uMouse: { value: new THREE.Vector2() },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      uniform float uTime; uniform vec3 uA; uniform vec3 uB; uniform float uOpacity; uniform vec2 uMouse;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.0; a *= 0.5; }
        return v;
      }
      void main() {
        vec2 q = vec2(vUv.x * 2.4 + uMouse.x * 0.25, vUv.y * 1.3);
        float t = uTime;
        float n = fbm(vec2(q.x + t * 0.06, q.y * 1.6 - t * 0.04) + fbm(q * 1.5 + t * 0.1) * 0.8);
        float curtain = smoothstep(0.38, 0.78, n) * smoothstep(0.05, 0.7, vUv.y);
        vec3 col = mix(uA, uB, clamp(vUv.y * 1.1 + n * 0.5 - 0.2, 0.0, 1.0));
        gl_FragColor = vec4(col, curtain * uOpacity * (0.45 + 0.55 * n));
        #include <colorspace_fragment>
      }`,
    transparent: true, depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(geometry, material);
  quad.frustumCulled = false;
  scene.add(quad);
  const k = p.interactive ? 1 : 0;

  return {
    update(t, dt, m) {
      material.uniforms.uTime.value = t * p.speed;
      material.uniforms.uMouse.value.set(m.x * k, m.y * k);
    },
    dispose() {
      scene.remove(quad);
      geometry.dispose();
      material.dispose();
    },
  };
}
