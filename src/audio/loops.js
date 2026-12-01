// Continuous sounds, built as small node graphs so they can be steered live (engine rpm, tyre
// speed, siren pitch). Anything with irregular events (drips, radio bursts, far horns) carries a
// scheduler that the mixer pumps a third of a second ahead of the clock.
//   bus: which bus it feeds     level: gain at setGain(1)     ref: full-level distance (m)
//   send: reverb send           stereo: true = a non-positional bed that pans its own parts
import { makeRand, N, TAU, clamp, smooth, filt, noise, pinkNoise, burst, ring, put, drive, normalize, fade, drip, voiced, Biquad } from './dsp.js';
import { engineCycles } from './oneshots.js';

const mk = {
  gain(E, v) { const g = E.ctx.createGain(); g.gain.value = v; return g; },
  biq(E, type, f, q = 0.707, dB = 0) { const b = E.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = dB; return b; },
  src(E, buffer, nodes, { loop = true, rate = 1, offset = 0, at } = {}) {
    const s = E.ctx.createBufferSource(); s.buffer = buffer; s.loop = loop; s.playbackRate.value = rate;
    s.start(at === undefined ? E.now() : at, offset); nodes.push(s); return s;
  },
  osc(E, type, f, nodes, at) { const o = E.ctx.createOscillator(); o.type = type; o.frequency.value = f; o.start(at === undefined ? E.now() : at); nodes.push(o); return o; },
  lfo(E, f, depth, param, nodes, type = 'sine') { const o = mk.osc(E, type, f, nodes), g = mk.gain(E, depth); o.connect(g); g.connect(param); return o; },
  pan(E, v) { const p = E.ctx.createStereoPanner(); p.pan.value = v; return p; },
  chain(...n) { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; },
  stopAll(nodes) { return (t) => { for (const n of nodes) { try { n.stop(t); } catch { /* not started */ } } }; },
};
// A scheduled one-off inside a loop (a drip, a horn, a radio burst).
function fire(E, buf, dest, t, g, pan = 0, rate = 1, send = 0) {
  const ctx = E.ctx, s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate;
  const gn = mk.gain(E, g); s.connect(gn);
  if (pan) { const p = mk.pan(E, pan); gn.connect(p); p.connect(dest); } else gn.connect(dest);
  if (send) { const sg = mk.gain(E, send); gn.connect(sg); sg.connect(E.revIn); }
  s.start(t);
}

// ---- pre-rendered material -------------------------------------------------------------------
const dripBuf = (E, v) => E.dataBuffer('drip_' + v, (sr) => {
  const r = makeRand(50 + v);
  return normalize(drip(sr, r, 700 + 260 * v, 1500 + 520 * v, 0.03 + 0.008 * v, 1), 0.6);
});
const tickBuf = (E, v) => E.dataBuffer('tick_' + v, (sr) => {
  const r = makeRand(70 + v), o = new Float32Array(N(sr, 0.09));
  put(o, burst(sr, r, 0.02, { type: 'bp', f: 2300 + 700 * v, q: 1.5, tau: 0.003, amp: 1 }), sr);
  put(o, ring(sr, 0.08, r, v % 2 ? [[1340 + 300 * v, 0.02, 0.5], [3120, 0.012, 0.3]] : [[420 + 60 * v, 0.012, 0.6]]), sr, 0, 0.6);
  return normalize(o, 0.6);
});
// Running water: hundreds of tiny bubble chirps, placed cyclically so the buffer loops cleanly.
const trickleBuf = (E, seed) => E.dataBuffer('trickle_' + seed, (sr) => {
  const r = makeRand(seed), o = new Float32Array(N(sr, 5.9));
  for (let k = 0; k < 620; k++) {
    const d = drip(sr, r, r.range(1100, 3800), r.range(2400, 7200), r.range(0.006, 0.02), r.range(0.05, 0.3));
    const at = Math.floor(r() * o.length);
    for (let i = 0; i < d.length; i++) o[(at + i) % o.length] += d[i];
  }
  const nz = noise(o.length, r, 0.02); filt(nz, sr, 'hp', 3500, 0.7);
  for (let i = 0; i < o.length; i++) o[i] += nz[i] * (0.6 + 0.4 * Math.sin(TAU * 3 * i / o.length));
  return normalize(o, 0.5);
});
const hornBuf = (E, v) => E.dataBuffer('horn_' + v, (sr) => {
  const len = v ? 0.75 : 0.6, n = N(sr, len), o = new Float32Array(n), f1 = v ? 392 : 349, f2 = f1 * 1.26;
  for (let i = 0; i < n; i++) {
    const t = i / sr; let s = 0;
    for (let k = 1; k <= 10; k++) s += (Math.sin(TAU * f1 * k * t) + Math.sin(TAU * f2 * k * t + k)) / k;
    const e = v ? (t < 0.16 ? smooth(0, 0.015, t) * (1 - smooth(0.11, 0.16, t)) : smooth(0.24, 0.26, t) * (1 - smooth(len - 0.1, len, t)))
      : smooth(0, 0.02, t) * (1 - smooth(len - 0.09, len, t));
    o[i] = s * e;
  }
  filt(o, sr, 'lp', 1300, 0.7); filt(o, sr, 'hp', 250, 0.7);
  return normalize(o, 0.5);
});
const farSirenBuf = (E) => E.dataBuffer('far_siren', (sr) => {
  const len = 7, n = N(sr, len), o = new Float32Array(n); let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr, f = (975 + 375 * Math.sin(TAU * 0.21 * t - 1)) * (1.02 - 0.05 * smooth(2, 5, t));
    ph += f / sr; const p = ph % 1;
    o[i] = ((p * 2 - 1) * 0.5 + (p < 0.5 ? 0.5 : -0.5)) * smooth(0, 2.2, t) * (1 - smooth(3.8, len, t));
  }
  filt(o, sr, 'lp', 950, 0.7); filt(o, sr, 'lp', 1400, 0.7);
  return normalize(o, 0.5);
});
const passBuf = (E, v) => E.dataBuffer('pass_' + v, (sr) => {
  const r = makeRand(88 + v), len = 6, o = pinkNoise(N(sr, len), r), b = new Biquad(sr, 'bp', 600, 0.6);
  for (let i = 0; i < o.length; i++) {
    const u = i / o.length, w = Math.sin(Math.PI * u);
    if ((i & 63) === 0) b.set('bp', 450 + 900 * w * w, 0.6);
    o[i] = b.run(o[i]) * w * w * w;
  }
  return normalize(o, 0.5);
});
// A burst of two-way radio traffic: squelch opens, a clipped band-limited voice, squelch tail.
const radioBuf = (E, v) => E.dataBuffer('radio_' + v, (sr) => {
  const r = makeRand(130 + v * 7), syl = 4 + v + r.int(0, 2), o = new Float32Array(N(sr, 0.5 + syl * 0.24));
  const vowels = [[[650, 5, 1], [1080, 6, 0.8], [2450, 7, 0.3]], [[400, 5, 1], [1900, 7, 0.7], [2550, 8, 0.4]], [[300, 5, 1], [2250, 8, 0.6], [2900, 8, 0.4]],
    [[500, 5, 1], [900, 6, 0.8], [2400, 7, 0.3]], [[730, 5, 1], [1250, 6, 0.7], [2500, 7, 0.3]]];
  let t = 0.06; const fBase = r.range(105, 150);
  for (let s = 0; s < syl; s++) {
    const d = r.range(0.09, 0.2), fa = fBase * r.range(0.9, 1.25), fb = fa * r.range(0.85, 1.05);
    const y = voiced(sr, d, r, { f0: (tt) => fa + (fb - fa) * tt / d, formants: r.pick(vowels), breath: 0.05, rough: 0.15, jitter: 0.012 });
    for (let i = 0; i < y.length; i++) { const u = i / y.length; y[i] *= Math.min(1, u * 8) * Math.min(1, (1 - u) * 6); }
    if (r.chance(0.6)) put(o, burst(sr, r, 0.04, { type: 'hp', f: 3000, tau: 0.012, amp: 0.2 }), sr, t - 0.02);
    put(o, y, sr, t); t += d + r.range(0.015, 0.09);
  }
  const speechEnd = t;
  filt(o, sr, 'hp', 380, 0.8); filt(o, sr, 'lp', 2700, 0.8); filt(o, sr, 'pk', 1400, 1.2, 6); drive(o, 3.5);
  const hiss = noise(o.length, r); filt(hiss, sr, 'bp', 2100, 0.6);
  for (let i = 0; i < o.length; i++) { const tt = i / sr; o[i] = o[i] * 0.8 + hiss[i] * (tt < speechEnd ? 0.07 : 0); }
  put(o, burst(sr, r, 0.03, { type: 'bp', f: 1800, q: 0.7, tau: 0.006, amp: 0.8 }), sr, 0.0);                    // key-up click
  put(o, burst(sr, r, 0.16, { type: 'hp', f: 1500, q: 0.6, tau: 0.05, att: 0.002, amp: 0.55 }), sr, speechEnd);   // squelch tail
  if (v % 2 === 0) { const b = ring(sr, 0.09, r, [[1050, 0.2, 0.35]]); fade(b, sr, 0.004, 0.012); put(o, b, sr, speechEnd + 0.18); }
  filt(o, sr, 'lp', 3300, 0.7); filt(o, sr, 'lp', 3600, 0.7); // a radio speaker passes nothing above about 3.4 kHz
  return normalize(o, 0.6);
});

// ---- the loops -------------------------------------------------------------------------------
function buildEngine(E) {
  const nodes = [], t0 = E.now(), out = mk.gain(E, 0.5);
  const lowB = E.dataBuffer('eng_low', (sr) => engineCycles(sr, { firingHz: 30, cycles: 8, seed: 21 }));
  const highB = E.dataBuffer('eng_high', (sr) => engineCycles(sr, { firingHz: 120, cycles: 32, seed: 22, bright: 1 }));
  const low = mk.src(E, lowB, nodes, { at: t0 }), high = mk.src(E, highB, nodes, { at: t0 });
  const lowG = mk.gain(E, 1), highG = mk.gain(E, 0), sum = mk.gain(E, 1);
  const shaper = E.ctx.createWaveShaper(); { const c = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; c[i] = Math.tanh(1.6 * x) / Math.tanh(1.6); } shaper.curve = c; }
  const tone = mk.biq(E, 'lowpass', 700, 0.7), body = mk.biq(E, 'peaking', 310, 1.2, 3);
  const rumbleLP = mk.biq(E, 'lowpass', 140, 0.6), rumbleG = mk.gain(E, 0.8);
  const intake = mk.src(E, E.noiseBuffer('white', 3.7, 33), nodes), intakeBP = mk.biq(E, 'bandpass', 500, 1.1), intakeG = mk.gain(E, 0.02);
  low.connect(lowG); lowG.connect(sum); high.connect(highG); highG.connect(sum);
  mk.chain(sum, shaper, body, tone, out); mk.chain(sum, rumbleLP, rumbleG, out); mk.chain(intake, intakeBP, intakeG, out);
  mk.chain(sum, mk.biq(E, 'highpass', 1700, 0.7), mk.gain(E, 0.55), out); // mechanical ticking bypasses the tone filter
  // idle lope: two slow wobbles on the speed, deepest at idle, gone by mid revs
  const wobL = mk.gain(E, 0), wobH = mk.gain(E, 0);
  for (const [f, a] of [[1.7, 1], [0.43, 0.7], [6.1, 0.35]]) { const o = mk.osc(E, 'sine', f, nodes, t0), g = mk.gain(E, a); o.connect(g); g.connect(wobL); g.connect(wobH); }
  wobL.connect(low.playbackRate); wobH.connect(high.playbackRate);
  // rate = revs 0..1; load = how hard it is being driven 0..1 (throttle): on load the intake roars
  // and the note opens up, off load it is muffled and quieter at the same revs.
  let first = true, lastR = -1, lastL = -1, rate = 0.06, load = 0.6;
  function apply() {
    const r = rate, t = E.now(), hz = 27 + 165 * r, L = load;
    const set = (p, v) => { if (first) p.value = v; else p.setTargetAtTime(v, t, 0.07); };
    set(low.playbackRate, hz / 30); set(high.playbackRate, hz / 120);
    const wob = 0.005 * (1 - smooth(0.05, 0.45, r)) + 0.001;
    set(wobL.gain, wob * hz / 30); set(wobH.gain, wob * hz / 120);
    set(lowG.gain, 0.12 + 0.88 * (1 - smooth(0.2, 0.8, r))); set(highG.gain, 0.05 + 0.95 * smooth(0.08, 0.85, r));
    set(tone.frequency, (650 + 5600 * Math.pow(r, 1.4)) * (0.62 + 0.63 * L)); set(rumbleG.gain, 0.9 - 0.5 * r);
    set(intakeBP.frequency, 480 + 1500 * r); set(intakeG.gain, (0.012 + 0.22 * r * r) * (0.25 + 1.25 * L));
    set(out.gain, (0.3 + 0.7 * r) * (0.72 + 0.47 * L));
    first = false;
  }
  function setRate(r) { r = clamp(r, 0, 1); if (Math.abs(r - lastR) < 0.0015) return; lastR = rate = r; apply(); }
  function setLoad(l) { l = clamp(l, 0, 1); if (Math.abs(l - lastL) < 0.01) return; lastL = load = l; apply(); }
  apply();
  return { out, setRate, setLoad, stop: mk.stopAll(nodes), firingHz: (r) => 27 + 165 * clamp(r, 0, 1) };
}

function buildTires(E) {
  const nodes = [], out = mk.gain(E, 0);
  const n1 = mk.src(E, E.noiseBuffer('pink', 5.3, 34), nodes), hp = mk.biq(E, 'highpass', 600, 0.6), bp = mk.biq(E, 'bandpass', 1500, 0.45), g1 = mk.gain(E, 1.6);
  const n2 = mk.src(E, E.noiseBuffer('brown', 4.1, 35), nodes), lp = mk.biq(E, 'lowpass', 240, 0.7), g2 = mk.gain(E, 0.5);
  const spray = mk.src(E, E.noiseBuffer('white', 3.7, 33), nodes, { offset: 1.3 }), sHP = mk.biq(E, 'highpass', 4500, 0.6), g3 = mk.gain(E, 0.12);
  mk.chain(n1, hp, bp, g1, out); mk.chain(n2, mk.biq(E, 'highpass', 50, 0.7), lp, g2, out); mk.chain(spray, sHP, mk.biq(E, 'lowpass', 9000, 0.6), g3, out);
  mk.lfo(E, 0.83, 0.2, g1.gain, nodes); mk.lfo(E, 6.7, 0.07, g1.gain, nodes); mk.lfo(E, 0.31, 0.04, g3.gain, nodes);
  let first = true, lastR = -1;
  function setRate(r) {
    r = clamp(r, 0, 1); if (Math.abs(r - lastR) < 0.002) return; lastR = r;
    const t = E.now();
    const set = (p, v) => { if (first) p.value = v; else p.setTargetAtTime(v, t, 0.08); };
    set(out.gain, Math.pow(r, 1.25)); set(bp.frequency, 1100 + 2700 * r); set(sHP.frequency, 5200 - 2000 * r);
    first = false;
  }
  setRate(0.5);
  return { out, setRate, stop: mk.stopAll(nodes) };
}

// Electronic siren: square + saw into a horn-shaped band. setRate(m) is a pitch multiplier
// (1 = normal), for Doppler.
function buildSiren(E, yelp) {
  const nodes = [], out = mk.gain(E, 0.5), t0 = E.now();
  const centre = yelp ? 1075 : 975, depth = yelp ? 425 : 375;
  // (the two oscillators are phase-locked: a detuned pair beats, and the tone pinched to nothing every few seconds)
  const o1 = mk.osc(E, 'square', centre, nodes, t0), o2 = mk.osc(E, 'sawtooth', centre, nodes, t0);
  const lfo = mk.osc(E, yelp ? 'sawtooth' : 'sine', yelp ? 3.3 : 0.21, nodes, t0), lfoG = mk.gain(E, depth);
  // yelp: an inverted, smoothed ramp, so the pitch jumps up fast and falls back more slowly
  if (yelp) { const sm = mk.biq(E, 'lowpass', 9, 0.6); lfo.connect(sm); sm.connect(lfoG); lfoG.gain.value = -depth * 1.25; } else lfo.connect(lfoG);
  lfoG.connect(o1.frequency); lfoG.connect(o2.frequency);
  const g1 = mk.gain(E, 0.5), g2 = mk.gain(E, 0.6), lp = mk.biq(E, 'lowpass', 1900, 0.9), lp2 = mk.biq(E, 'lowpass', 2600, 0.6), horn = mk.biq(E, 'peaking', 1150, 0.9, 5), hp = mk.biq(E, 'highpass', 480, 0.7);
  o1.connect(g1); o2.connect(g2); g1.connect(lp); g2.connect(lp); mk.chain(lp, lp2, horn, hp, out);
  let lastM = 1;
  return {
    out, stop: mk.stopAll(nodes),
    setRate(m) {
      m = clamp(m || 1, 0.5, 2); if (Math.abs(m - lastM) < 0.002) return; lastM = m;
      const c = 1200 * Math.log2(m), t = E.now(); o1.detune.setTargetAtTime(c, t, 0.08); o2.detune.setTargetAtTime(c, t, 0.08);
    },
  };
}

function buildRadio(E) {
  const nodes = [], out = mk.gain(E, 1), rng = makeRand(E.rand() * 1e9);
  const bed = mk.src(E, E.noiseBuffer('white', 3.7, 33), nodes, { offset: 0.7 });
  mk.chain(bed, mk.biq(E, 'bandpass', 1800, 1.2), mk.biq(E, 'lowpass', 2800, 0.7), mk.biq(E, 'highpass', 500, 0.7), mk.gain(E, 0.02), out);
  let next = E.now() + 0.25, k = 0;
  return {
    out, stop: mk.stopAll(nodes),
    schedule(h) {
      const now = E.now(); if (next < now - 0.5) next = now + 0.1;
      while (next < h) { const b = radioBuf(E, k++ % 5); fire(E, b, out, next, rng.range(0.7, 1)); next += b.duration + rng.range(0.5, 3.2); }
    },
  };
}

function buildAmbience(E) {
  const nodes = [], out = mk.gain(E, 1), rng = makeRand(E.rand() * 1e9), t0 = E.now();
  // Every looped buffer below also has its playback speed drifting by a few percent on its own
  // slow clock, so no layer ever repeats exactly and the layers never line up the same way twice.
  const drift = (s, f, d) => { mk.lfo(E, f, d, s.playbackRate, nodes); return s; };
  // distant traffic wash, never steady
  const washG = mk.gain(E, 0.5);
  mk.chain(drift(mk.src(E, E.noiseBuffer('brown', 9.7, 31), nodes), 0.0131, 0.05), mk.biq(E, 'highpass', 55, 0.7), mk.biq(E, 'lowpass', 430, 0.5), washG, out);
  mk.lfo(E, 0.043, 0.17, washG.gain, nodes); mk.lfo(E, 0.11, 0.09, washG.gain, nodes);
  // far tyres on wet road, drifting across the stereo field
  const hissG = mk.gain(E, E.privateMix ? 0.08 : 0.15), hissP = mk.pan(E, 0);
  mk.chain(drift(mk.src(E, E.noiseBuffer('pink', 7.3, 32), nodes), 0.0173, 0.06), mk.biq(E, 'bandpass', 1150, 0.5), hissG, hissP, out);
  mk.lfo(E, 0.027, 0.07, hissG.gain, nodes); mk.lfo(E, 0.019, 0.6, hissP.pan, nodes);
  // low hum: mains transformers and rooftop plant, two close tones beating slowly
  for (const [f, type, g] of [[60, 'sine', 0.03], [120, 'sine', 0.02], [180, 'sine', 0.006], [97.3, 'triangle', 0.016], [98.05, 'triangle', 0.016]]) {
    mk.chain(mk.osc(E, type, f, nodes), mk.gain(E, g), out);
  }
  // a breath of wind between the buildings
  const windBP = mk.biq(E, 'bandpass', 430, 1.3), windG = mk.gain(E, 0.08);
  mk.chain(drift(mk.src(E, E.noiseBuffer('pink', 7.3, 32), nodes, { offset: 3.1, rate: 0.9 }), 0.0091, 0.05), windBP, windG, out);
  mk.lfo(E, 0.06, 170, windBP.frequency, nodes); mk.lfo(E, 0.083, 0.05, windG.gain, nodes); mk.lfo(E, 0.19, 0.02, windG.gain, nodes);
  // gutter water, one stream to each side
  const gutter = mk.gain(E, E.privateMix ? 0 : 1); gutter.connect(out);
  mk.chain(drift(mk.src(E, trickleBuf(E, 301), nodes), 0.021, 0.07), mk.gain(E, 0.09), mk.pan(E, -0.6), gutter);
  mk.chain(drift(mk.src(E, trickleBuf(E, 302), nodes, { rate: 0.84 }), 0.0157, 0.06), mk.gain(E, 0.05), mk.pan(E, 0.7), gutter);
  const T = { drip: t0 + 0.2, horn: t0 + 2.4, siren: t0 + 14, pass: t0 + 0.6 };
  return {
    out, stop: mk.stopAll(nodes),
    setLoad(wet) { gutter.gain.setTargetAtTime(wet, E.now(), .15); },
    schedule(h) {
      const now = E.now();
      for (const k in T) if (T[k] < now - 0.5) T[k] = now + 0.05;
      while (T.drip < h) {
        const metal = rng.chance(0.3);
        fire(E, metal ? tickBuf(E, rng.int(0, 3)) : dripBuf(E, rng.int(0, 4)), gutter, T.drip, rng.range(0.04, 0.16), rng.range(-0.9, 0.9), rng.range(0.8, 1.3), 0.3);
        T.drip += rng.range(0.12, 1.1);
      }
      while (T.pass < h) { fire(E, passBuf(E, rng.int(0, 2)), out, T.pass, rng.range(0.1, 0.24), rng.range(-0.7, 0.7), rng.range(0.75, 1.2), 0.2); T.pass += rng.range(4, 11); }
      while (T.horn < h) { fire(E, hornBuf(E, rng.int(0, 1)), out, T.horn, rng.range(0.035, 0.08), rng.range(-0.8, 0.8), rng.range(0.9, 1.12), 1.4); T.horn += rng.range(14, 38); }
      while (T.siren < h) { fire(E, farSirenBuf(E), out, T.siren, rng.range(0.03, 0.06), rng.range(-0.6, 0.6), rng.range(0.94, 1.05), 1.2); T.siren += rng.range(45, 100); }
    },
  };
}

function buildSteam(E) {
  const nodes = [], out = mk.gain(E, 0.5);
  const g = mk.gain(E, 0.6);
  mk.chain(mk.src(E, E.noiseBuffer('white', 3.7, 33), nodes, { offset: 2.2 }), mk.biq(E, 'highpass', 1900, 0.7), mk.biq(E, 'peaking', 5200, 1, 7), mk.biq(E, 'lowpass', 10500, 0.6), g, out);
  mk.chain(mk.src(E, E.noiseBuffer('pink', 5.3, 34), nodes, { offset: 1 }), mk.biq(E, 'bandpass', 320, 1), mk.gain(E, 0.25), out);
  mk.lfo(E, 0.37, 0.12, g.gain, nodes); mk.lfo(E, 9.1, 0.04, g.gain, nodes); mk.lfo(E, 0.13, 0.08, g.gain, nodes);
  return { out, stop: mk.stopAll(nodes) };
}

// Rain, synthesised: a broadband hiss of drops on the road (pink noise, shaped), a softer low wash, and
// patter: single drops ticking on near things, scheduled. setRate(r) is how much of it reaches the ear
// unmuffled: 1 standing in it, 0 inside a car (the hiss closes down to a dull drumming on the roof).
function buildRain(E) {
  const nodes = [], out = mk.gain(E, 1), rng = makeRand(E.rand() * 1e9);
  const lp = mk.biq(E, 'lowpass', 9000, 0.5), roof = mk.gain(E, 0);
  const recording = E.privateMix?.take('rainStreet');
  if (recording) {
    // Downtown Los Santos street patter in stereo, recorded in GTA V on PS4.
    // This track already contains drops on pavement and their reflections.
    mk.chain(mk.src(E, recording, nodes), mk.gain(E, .82), lp);
  } else {
    const hiss = mk.gain(E, 0.55), wash = mk.gain(E, 0.35);
    mk.chain(mk.src(E, E.noiseBuffer('pink', 6.1, 41), nodes), mk.biq(E, 'highpass', 700, 0.6), mk.biq(E, 'peaking', 3800, 0.8, 4), hiss, lp);
    mk.chain(mk.src(E, E.noiseBuffer('brown', 8.3, 42), nodes, { offset: 1.3 }), mk.biq(E, 'lowpass', 900, 0.6), wash, lp);
    mk.lfo(E, 0.07, 0.08, hiss.gain, nodes); mk.lfo(E, 0.031, 0.06, wash.gain, nodes);
  }
  // on the roof of a car: low thumps through the panel
  mk.chain(mk.src(E, E.noiseBuffer('pink', 5.7, 43), nodes, { offset: 0.7 }), mk.biq(E, 'bandpass', 260, 1.4), mk.biq(E, 'lowpass', 600, 0.7), roof, out);
  lp.connect(out);
  let next = E.now() + 0.05, inside = 0;
  return {
    out, stop: mk.stopAll(nodes),
    setRate(r) {
      const k = clamp(r, 0, 1), t = E.now(); inside = 1 - k;
      lp.frequency.setTargetAtTime(500 + 8500 * k * k, t, 0.15);
      roof.gain.setTargetAtTime(0.9 * inside, t, 0.15);
    },
    schedule(h) {
      if (recording) return;
      if (next < E.now() - 0.3) next = E.now() + 0.02;
      while (next < h) {
        fire(E, tickBuf(E, (rng() * 4) | 0), lp, next, (0.05 + 0.08 * rng()) * (1 - 0.7 * inside), (rng() - 0.5) * 1.6, 0.8 + 0.6 * rng(), 0.05);
        next += 0.02 + 0.06 * rng();
      }
    },
  };
}

function buildDrips(E) {
  const nodes = [], out = mk.gain(E, 1), rng = makeRand(E.rand() * 1e9);
  mk.chain(mk.src(E, trickleBuf(E, 303), nodes, { rate: 0.92 }), mk.gain(E, 0.12), out);
  let next = E.now() + 0.05;
  return {
    out, stop: mk.stopAll(nodes),
    schedule(h) {
      const now = E.now(); if (next < now - 0.5) next = now + 0.05;
      while (next < h) {
        const metal = rng.chance(0.4);
        fire(E, metal ? tickBuf(E, rng.int(0, 3)) : dripBuf(E, rng.int(0, 4)), out, next, rng.range(0.25, 0.9), 0, rng.range(0.8, 1.35));
        next += rng.range(0.06, 0.5);
      }
    },
  };
}

export const LOOPS = {
  engine: { bus: 'sfx', level: 0.36, ref: 4, send: 0.1, build: buildEngine },
  tires_wet: { bus: 'sfx', level: 0.2, ref: 4, send: 0.1, build: buildTires },
  siren_wail: { bus: 'sfx', level: 0.23, ref: 25, send: 0.4, build: (E) => buildSiren(E, false) },
  siren_yelp: { bus: 'sfx', level: 0.23, ref: 25, send: 0.4, build: (E) => buildSiren(E, true) },
  police_radio: { bus: 'sfx', level: 0.4, ref: 2.5, send: 0.08, build: buildRadio },
  ambience_city: { bus: 'ambience', level: 0.15, ref: 1, send: 0, stereo: true, build: buildAmbience },
  steam_hiss: { bus: 'sfx', level: 0.22, ref: 2.5, send: 0.1, build: buildSteam },
  rain_drips: { bus: 'sfx', level: 0.5, ref: 2.5, send: 0.15, build: buildDrips },
  rain_bed: { bus: 'ambience', level: 0.42, ref: 1, send: 0, stereo: true, build: buildRain },
};
export const LOOP_NAMES = Object.keys(LOOPS);

// Every buffer the loops use, as separate small jobs, so they can be synthesised in idle time
// before the context exists. E only needs { sr, dataBuffer, noiseBuffer }.
export function loopBufferJobs(E) {
  const jobs = [
    () => E.dataBuffer('eng_low', (sr) => engineCycles(sr, { firingHz: 30, cycles: 8, seed: 21 })),
    () => E.dataBuffer('eng_high', (sr) => engineCycles(sr, { firingHz: 120, cycles: 32, seed: 22, bright: 1 })),
    () => { E.noiseBuffer('white', 3.7, 33); E.noiseBuffer('pink', 5.3, 34); }, () => { E.noiseBuffer('brown', 4.1, 35); E.noiseBuffer('brown', 9.7, 31); E.noiseBuffer('pink', 7.3, 32); },
    () => trickleBuf(E, 301), () => trickleBuf(E, 302), () => trickleBuf(E, 303), () => farSirenBuf(E), () => { hornBuf(E, 0); hornBuf(E, 1); },
    () => { for (let v = 0; v < 5; v++) dripBuf(E, v); for (let v = 0; v < 4; v++) tickBuf(E, v); },
  ];
  for (let v = 0; v < 3; v++) jobs.push(() => passBuf(E, v));
  for (let v = 0; v < 5; v++) jobs.push(() => radioBuf(E, v));
  return jobs;
}
