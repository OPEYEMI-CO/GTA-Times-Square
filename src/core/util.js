// Small shared helpers: URL params, seeded RNG, event bus, quality tiers.

export function readParams() {
  const p = Object.fromEntries(new URLSearchParams(location.search));
  if (location.hash === '#bench') p.bench = '1';
  return p;
}

function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// Deterministic RNG. makeRng(seed) -> r() in [0,1), with helpers. r.fork('label') gives an
// independent stream, so adding draws in one module never shifts another module's layout.
export function makeRng(seed) {
  let a = (typeof seed === 'string' ? hashStr(seed) : seed >>> 0) || 1;
  const base = a;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (lo, hi) => lo + (hi - lo) * r();
  r.int = (lo, hi) => Math.floor(r.range(lo, hi + 1));
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.chance = (p) => r() < p;
  r.fork = (label) => makeRng(hashStr(String(label)) ^ base);
  return r;
}

export function makeEvents() {
  const map = new Map();
  return {
    on(name, fn) { (map.get(name) || map.set(name, []).get(name)).push(fn); return () => this.off(name, fn); },
    off(name, fn) { const l = map.get(name); if (l) { const i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); } },
    emit(name, payload) {
      const l = map.get(name); if (!l) return;
      for (const fn of [...l]) { try { fn(payload); } catch (e) { console.error(`[event ${name}] ${e && e.stack || e}`); } }
    },
  };
}

// Quality tiers. 'test' is what the screenshot harness uses: full quality, fixed resolution scale.
const TIERS = {
  low: { name: 'low', scale: 0.7, shadow: 2048, cascades: 2, ao: false, planar: 0.5, bloom: true, volumetric: false, msaa: 0 },
  medium: { name: 'medium', scale: 0.85, shadow: 2048, cascades: 3, ao: true, planar: 0.5, bloom: true, volumetric: true, msaa: 2 },
  high: { name: 'high', scale: 1, shadow: 4096, cascades: 3, ao: true, planar: 0.75, bloom: true, volumetric: true, msaa: 4 },
  ultra: { name: 'ultra', scale: 1, shadow: 4096, cascades: 4, ao: true, planar: 1, bloom: true, volumetric: true, msaa: 4 },
};
TIERS.test = { ...TIERS.ultra, name: 'test' };
export function pickQuality(name) { return { ...(TIERS[name] || TIERS.high) }; }

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export function angleDelta(a, b) { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }
