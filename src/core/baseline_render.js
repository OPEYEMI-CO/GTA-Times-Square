// Baseline renderer: plain forward rendering with the dusk sky, one shadowed sun and fog.
// It exists so every module can be seen and screenshotted before the full pipeline
// (src/render/index.js) lands, and as the fallback if that pipeline fails to start.
// It implements the same interface the full pipeline must implement.
import * as THREE from 'three';
import { createSky } from './sky.js';

export async function create(G, canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = Number(G.params.exposure || 1.0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.debug.onShaderError = (gl, program, vs, fs) => {
    console.error('[shader] ' + (gl.getProgramInfoLog(program) || '') + ' ' + (gl.getShaderInfoLog(vs) || '') + ' ' + (gl.getShaderInfoLog(fs) || ''));
  };
  G.renderer = renderer;

  const scene = G.scene, camera = G.camera;
  const sky = await createSky(G);
  scene.add(sky.dome);
  scene.environment = sky.buildEnv(renderer);
  scene.environmentIntensity = 0.9;
  scene.fog = new THREE.FogExp2(0x6e6478, 0.0042);

  const sunDir = new THREE.Vector3(...G.level.sun.dir).normalize();
  const sun = new THREE.DirectionalLight(G.level.sun.color, G.level.sun.intensity);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
  const sc = sun.shadow.camera; sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70; sc.near = 1; sc.far = 500;
  scene.add(sun, sun.target);
  const fill = new THREE.HemisphereLight(0x8fa3c8, 0x2a2622, 0.35);
  scene.add(fill);

  // ---- managed local lights ----------------------------------------------------------------
  // The world registers as many lamps, signs and headlights as it likes; a fixed pool of real
  // lights is re-pointed at the nearest ones each frame, so the shader light count never changes.
  const registered = [];
  const POINTS = 10, SPOTS = 4;
  const pointPool = [], spotPool = [];
  for (let i = 0; i < POINTS; i++) { const l = new THREE.PointLight(0xffffff, 0, 30, 2); l.visible = true; scene.add(l); pointPool.push(l); }
  for (let i = 0; i < SPOTS; i++) { const l = new THREE.SpotLight(0xffffff, 0, 60, 0.5, 0.5, 2); scene.add(l, l.target); spotPool.push(l); }
  let haloTex = null;
  function getHaloTex() {
    if (haloTex) return haloTex;
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.15, 'rgba(255,255,255,0.45)'); grad.addColorStop(0.5, 'rgba(255,255,255,0.08)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    haloTex = new THREE.CanvasTexture(c); return haloTex;
  }
  function addLight(o = {}) {
    const h = {
      type: o.type || 'point', pos: new THREE.Vector3(...(o.pos || [0, 3, 0])), dir: new THREE.Vector3(...(o.dir || [0, -1, 0])).normalize(),
      color: new THREE.Color(o.color ?? 0xffd2a0), intensity: o.intensity ?? 40, distance: o.distance ?? 30,
      angle: o.angle ?? 0.6, penumbra: o.penumbra ?? 0.6, on: o.on ?? true, halo: !!o.halo, haloSize: o.haloSize ?? 1.2, sprite: null,
      set(p) { for (const k in p) { if (k === 'pos') h.pos.set(...p.pos); else if (k === 'dir') h.dir.set(...p.dir).normalize(); else if (k === 'color') h.color.set(p.color); else h[k] = p[k]; } return h; },
      remove() { const i = registered.indexOf(h); if (i >= 0) registered.splice(i, 1); if (h.sprite) scene.remove(h.sprite); },
    };
    if (h.halo) {
      h.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: getHaloTex(), color: h.color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
      h.sprite.layers.set(0); scene.add(h.sprite);
    }
    registered.push(h); return h;
  }
  function assignLights() {
    const cp = camera.position;
    for (const h of registered) {
      h._d = h.on ? h.pos.distanceToSquared(cp) : Infinity;
      if (h.sprite) { h.sprite.visible = h.on; h.sprite.position.copy(h.pos); h.sprite.scale.setScalar(h.haloSize * (1 + Math.sqrt(h._d) * 0.02)); h.sprite.material.color.copy(h.color); }
    }
    const pts = registered.filter((h) => h.type === 'point' && h.on).sort((a, b) => a._d - b._d);
    const sps = registered.filter((h) => h.type === 'spot' && h.on).sort((a, b) => a._d - b._d);
    pointPool.forEach((l, i) => { const h = pts[i]; if (!h) { l.intensity = 0; return; } l.position.copy(h.pos); l.color.copy(h.color); l.intensity = h.intensity; l.distance = h.distance; });
    spotPool.forEach((l, i) => { const h = sps[i]; if (!h) { l.intensity = 0; return; } l.position.copy(h.pos); l.target.position.copy(h.pos).add(h.dir); l.color.copy(h.color); l.intensity = h.intensity; l.distance = h.distance; l.angle = h.angle; l.penumbra = h.penumbra; });
  }

  const fwd = new THREE.Vector3();
  let w = 0, h = 0;
  const api = {
    kind: 'baseline', sun, sunDir, sky, planar: null, addLight, lights: registered,
    resize(width, height, pixelRatio = 1) {
      w = width; h = height;
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(width, height, false);
      camera.aspect = width / height; camera.updateProjectionMatrix();
    },
    setExposure(v) { renderer.toneMappingExposure = v; },
    frame() {
      // keep the shadow box centred a little ahead of the camera
      camera.getWorldDirection(fwd); fwd.y = 0; if (fwd.lengthSq() > 1e-6) fwd.normalize();
      sun.target.position.copy(camera.position).addScaledVector(fwd, 35); sun.target.position.y = 0;
      sun.position.copy(sun.target.position).addScaledVector(sunDir, 220);
      sky.dome.position.copy(camera.position);
      assignLights();
      renderer.render(scene, camera);
    },
    stats() { const i = renderer.info; return { calls: i.render.calls, tris: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures, programs: i.programs?.length || 0 }; },
  };
  return api;
}
