// Every one-shot sound, synthesised sample by sample. Each entry renders a mono Float32Array at
// the requested sample rate; `vars` variations are played round-robin.
//   peak: normalised peak level of the dry buffer     ref: distance (m) at which it plays at full level
//   send: reverb send                                  cap: most copies that may sound at once
//   expect: what the self-test checks ([lo, hi] centroid in Hz, max 20 dB decay in s)
import { makeRand, N, TAU, Biquad, filt, filtSweep, noise, envExp, envAHR, burst, sweepTone, ring, put, drive,
  normalize, fade, dcBlock, drip, voiced } from './dsp.js';

function pistol(sr, v) {
  const rng = makeRand(1000 + v * 77);
  // muzzle blast: a near-instant broadband crack, a mid "bark", and a low thump
  const dry = new Float32Array(N(sr, 0.4));
  // (the low thump only supports: on a recording the picture is a spike and a burst of noise, not a kick drum)
  put(dry, burst(sr, rng, 0.08, { type: 'hp', f: 1100 + v * 160, q: 0.7, tau: 0.005 + 0.0007 * v, att: 0.00006, amp: 2.0 }), sr);
  put(dry, burst(sr, rng, 0.25, { type: 'bp', f: 700 + 90 * v, q: 0.5, tau: 0.022, att: 0.0002, amp: 2.4 }), sr);
  put(dry, burst(sr, rng, 0.2, { type: 'bp', f: 3300 - 280 * v, q: 0.7, tau: 0.012, att: 0.0001, amp: 1.5 }), sr);
  put(dry, burst(sr, rng, 0.2, { type: 'bp', f: 1600 + 120 * v, q: 0.6, tau: 0.016, att: 0.0001, amp: 1.4 }), sr);
  put(dry, sweepTone(sr, 0.25, 150 - 10 * v, 60, 0.02, 0.028, 0.5, 0.0004), sr);
  // slide cycling a few hundredths of a second later
  put(dry, ring(sr, 0.05, rng, [[3100, 0.004, 0.5], [4700, 0.003, 0.4], [1900, 0.006, 0.3]]), sr, 0.034 + 0.003 * v, 0.12);
  drive(dry, 1.5);
  const out = new Float32Array(N(sr, 1.5));
  put(out, dry, sr);
  // slap-back off the facades: darker, quieter copies at the street's round-trip times
  const slaps = [[0.083 + 0.006 * v, 0.27, 2600], [0.158 - 0.004 * v, 0.2, 1900], [0.247 + 0.009 * v, 0.13, 1400], [0.335, 0.085, 1000], [0.47 + 0.02 * v, 0.055, 800]];
  for (const [t, g, fc] of slaps) {
    const c = dry.slice(); filt(c, sr, 'lp', fc, 0.6); filt(c, sr, 'hp', 140, 0.7);
    put(out, c, sr, t, g);
  }
  // diffuse roll down the street
  const tail = noise(N(sr, 1.4), rng); filtSweep(tail, sr, 'lp', 3600, 450, 0.6); filt(tail, sr, 'hp', 160, 0.7);
  envExp(tail, sr, 0.21, 0.03, 0.2); put(out, tail, sr, 0.02);
  dcBlock(out, sr, 28); fade(out, sr, 0.00005, 0.15);
  return out;
}

function rocketLaunch(sr, v) {
  const rng = makeRand(470 + v);
  const out = new Float32Array(N(sr, .92));
  put(out, sweepTone(sr, .39, 162, 53, .036, .11, 1.35), sr);
  put(out, burst(sr, rng, .65, {type:'bp', f:1050, q:.58, att:.008, tau:.15, amp:2.2}), sr);
  put(out, burst(sr, rng, .7, {type:'lp', f:490, q:.7, att:.025, tau:.21, amp:1.6}), sr, .085);
  return fade(out, sr, .0004, .10);
}
function grenadeRelease(sr, v) {
  const breath = noise(N(sr, .38), makeRand(512 + v));
  filtSweep(breath, sr, 'bp', 2600, 480, .7);
  return envAHR(breath, sr, .043, .017, .24);
}

function pistolDry(sr) {
  const rng = makeRand(41), out = new Float32Array(N(sr, 0.16));
  put(out, ring(sr, 0.03, rng, [[2700, 0.004, 0.6], [5200, 0.0025, 0.5], [900, 0.006, 0.4]]), sr, 0, 0.5);
  put(out, burst(sr, rng, 0.02, { type: 'hp', f: 2500, tau: 0.002, amp: 0.5 }), sr, 0);
  put(out, ring(sr, 0.08, rng, [[1850, 0.012, 0.7], [3900, 0.006, 0.6], [6400, 0.004, 0.4], [520, 0.01, 0.5]]), sr, 0.043);
  put(out, burst(sr, rng, 0.03, { type: 'bp', f: 3400, q: 1.2, tau: 0.003, amp: 0.9 }), sr, 0.043);
  return fade(out, sr, 0.0001, 0.02);
}

function shellCasing(sr, v) {
  const rng = makeRand(60 + v * 13), out = new Float32Array(N(sr, 0.75));
  const times = [0, 0.13, 0.22, 0.285, 0.33, 0.362, 0.384];
  times.forEach((t, i) => {
    const k = 1 + rng.bi() * 0.04, a = Math.pow(0.62, i);
    const m = [[3250 * k, 0.03, 1], [4980 * k, 0.022, 0.8], [6730 * k, 0.016, 0.55], [9120 * k, 0.01, 0.4], [11800 * k, 0.007, 0.25]];
    put(out, ring(sr, 0.14, rng, m, 0.0001), sr, t * (1 + 0.08 * v), a);
    put(out, burst(sr, rng, 0.01, { type: 'hp', f: 4000, tau: 0.0012, amp: 0.5 }), sr, t * (1 + 0.08 * v), a);
  });
  return fade(out, sr, 0.0001, 0.05);
}

function impactConcrete(sr, v) {
  const rng = makeRand(90 + v * 7), out = new Float32Array(N(sr, 0.45));
  put(out, burst(sr, rng, 0.08, { type: 'bp', f: 1700 + 300 * v, q: 0.6, tau: 0.009, att: 0.0001, amp: 1.2 }), sr);
  put(out, burst(sr, rng, 0.05, { type: 'hp', f: 4500, tau: 0.004, att: 0.0001, amp: 0.7 }), sr);
  put(out, sweepTone(sr, 0.1, 190, 90, 0.015, 0.02, 0.9), sr);
  // chips and grit falling away
  for (let i = 0; i < 14; i++) {
    const t = 0.02 + Math.pow(rng(), 1.6) * 0.33;
    put(out, burst(sr, rng, 0.012, { type: 'bp', f: rng.range(2200, 7000), q: 2, tau: 0.002, amp: 0.35 * (1 - t * 2) }), sr, t);
  }
  if (v === 2) { // the round whining off
    const n = N(sr, 0.3), a = new Float32Array(n); let ph = 0;
    for (let i = 0; i < n; i++) { const u = i / n; ph += TAU * (5200 * Math.exp(-u * 1.6) + 400 * Math.sin(u * 40)) / sr; a[i] = Math.sin(ph) * Math.exp(-u * 4.5) * 0.22 * Math.min(1, u * 20); }
    put(out, a, sr, 0.01);
  }
  return fade(out, sr, 0.00005, 0.03);
}

function impactMetal(sr, v) {
  const rng = makeRand(120 + v * 9), out = new Float32Array(N(sr, 0.6)), k = 1 + v * 0.17;
  put(out, burst(sr, rng, 0.02, { type: 'hp', f: 3000, tau: 0.002, att: 0.00008, amp: 1 }), sr);
  put(out, ring(sr, 0.55, rng, [[523 * k, 0.11, 0.6], [1237 * k, 0.09, 0.9], [2113 * k, 0.07, 0.8], [3170 * k, 0.05, 0.7], [4484 * k, 0.035, 0.5],
    [6120 * k, 0.022, 0.4], [8350 * k, 0.014, 0.3]], 0.0001), sr);
  if (v === 1) {
    const n = N(sr, 0.32), a = new Float32Array(n); let ph = 0;
    for (let i = 0; i < n; i++) { const u = i / n; ph += TAU * (6400 * Math.exp(-u * 1.9)) / sr; a[i] = Math.sin(ph) * Math.exp(-u * 4) * 0.3 * Math.min(1, u * 25); }
    put(out, a, sr, 0.008);
  }
  return fade(out, sr, 0.00005, 0.05);
}

function impactGlass(sr, v) {
  const rng = makeRand(150 + v * 5), out = new Float32Array(N(sr, 0.4)), k = 1 + v * 0.11;
  put(out, burst(sr, rng, 0.015, { type: 'hp', f: 5000, tau: 0.0015, att: 0.00006, amp: 1.1 }), sr);
  put(out, ring(sr, 0.3, rng, [[2840 * k, 0.03, 0.8], [4130 * k, 0.025, 0.9], [5950 * k, 0.02, 0.7], [7720 * k, 0.014, 0.6], [10400 * k, 0.009, 0.4]], 0.0001), sr);
  for (let i = 0; i < 6; i++) put(out, ring(sr, 0.05, rng, [[rng.range(4000, 11000), 0.008, 0.35]]), sr, 0.03 + rng() * 0.25, 1 - i * 0.12);
  return fade(out, sr, 0.00005, 0.03);
}

function impactBody(sr, v) {
  const rng = makeRand(180 + v * 3), out = new Float32Array(N(sr, 0.26));
  put(out, burst(sr, rng, 0.2, { type: 'lp', f: 420 + 60 * v, q: 0.8, tau: 0.024, att: 0.001, amp: 2.2 }), sr);
  put(out, sweepTone(sr, 0.15, 130, 70, 0.02, 0.03, 0.9, 0.002), sr);
  put(out, burst(sr, rng, 0.1, { type: 'bp', f: 1500, q: 0.8, tau: 0.014, att: 0.002, amp: 0.45 }), sr, 0.004);
  return fade(out, sr, 0.0005, 0.03);
}

// Shards: many tiny glass rings whose density thins out. Shared by glass_break and the crashes.
function shards(sr, rng, len, count, amp) {
  const out = new Float32Array(N(sr, len));
  for (let i = 0; i < count; i++) {
    const t = Math.pow(rng(), 2.2) * (len - 0.12), f = rng.range(2200, 9500), g = amp * (0.35 + rng() * 0.65) * (1 - 0.6 * t / len);
    put(out, ring(sr, 0.1, rng, [[f, rng.range(0.008, 0.035), 1], [f * 1.47, 0.01, 0.6], [f * 2.09, 0.006, 0.35]], 0.0001), sr, t, g);
  }
  return out;
}
function glassBreak(sr, v) {
  const rng = makeRand(210 + v * 11), out = new Float32Array(N(sr, 1.6));
  put(out, burst(sr, rng, 0.3, { type: 'hp', f: 1800, q: 0.6, tau: 0.05, att: 0.0003, amp: 1 }), sr);
  put(out, burst(sr, rng, 0.2, { type: 'bp', f: 700, q: 0.7, tau: 0.03, att: 0.0003, amp: 0.7 }), sr);
  put(out, shards(sr, rng, 1.5, 90, 0.5), sr, 0.01);
  return fade(out, sr, 0.0001, 0.1);
}

function footstep(sr, v, wet) {
  const rng = makeRand((wet ? 300 : 340) + v * 17), out = new Float32Array(N(sr, wet ? 0.34 : 0.22));
  // heel strike then the sole rolling down
  put(out, burst(sr, rng, 0.12, { type: 'lp', f: 260 + 40 * v, q: 0.9, tau: 0.016, att: 0.0015, amp: 2.4 }), sr);
  put(out, sweepTone(sr, 0.08, 150 - 8 * v, 80, 0.012, 0.018, 0.5, 0.001), sr);
  put(out, burst(sr, rng, 0.1, { type: 'bp', f: 1100 + 160 * v, q: 0.9, tau: 0.018, att: 0.002, amp: wet ? 0.35 : 0.6 }), sr, 0.012);
  put(out, burst(sr, rng, 0.08, { type: 'bp', f: 2300 - 200 * v, q: 1.1, tau: 0.01, att: 0.002, amp: wet ? 0.2 : 0.2 }), sr, 0.045 + 0.006 * v);
  if (!wet) filt(out, sr, 'lp', 4200, 0.6);
  if (wet) {
    // the film of water: a short splat and a few droplets flicked off the sole
    const sp = noise(N(sr, 0.26), rng); filtSweep(sp, sr, 'hp', 3200, 1600, 0.6); filt(sp, sr, 'lp', 6500, 0.6); envExp(sp, sr, 0.05 + 0.008 * v, 0.012, 0.42);
    put(out, sp, sr, 0.01);
    const sq = noise(N(sr, 0.16), rng); filt(sq, sr, 'bp', 900 + 120 * v, 2.5); envExp(sq, sr, 0.035, 0.02, 0.5); put(out, sq, sr, 0.03);
    for (let i = 0; i < 3 + (v & 1); i++) put(out, drip(sr, rng, rng.range(1300, 2400), rng.range(2600, 4200), 0.02, 0.14), sr, 0.06 + rng() * 0.2);
  }
  return fade(out, sr, 0.0005, 0.03);
}

function carDoor(sr, open) {
  const rng = makeRand(open ? 400 : 420), out = new Float32Array(N(sr, open ? 0.5 : 0.45));
  if (open) {
    put(out, ring(sr, 0.04, rng, [[2100, 0.004, 0.6], [3600, 0.003, 0.4], [760, 0.008, 0.5]]), sr, 0, 0.7);
    put(out, burst(sr, rng, 0.03, { type: 'bp', f: 1800, q: 1, tau: 0.004, amp: 0.8 }), sr, 0);
    put(out, sweepTone(sr, 0.12, 210, 150, 0.02, 0.025, 0.7, 0.002), sr, 0.05);
    put(out, burst(sr, rng, 0.06, { type: 'lp', f: 500, tau: 0.018, amp: 1.2 }), sr, 0.05);
    // hinge creak as it swings
    const n = N(sr, 0.3), a = new Float32Array(n); let ph = 0;
    for (let i = 0; i < n; i++) { const u = i / n; ph += TAU * (310 + 90 * u + 25 * Math.sin(u * 60)) / sr; a[i] = (Math.sin(ph) + 0.5 * Math.sin(2 * ph) + 0.3 * Math.sin(3 * ph)) * Math.sin(Math.PI * u) * 0.07 * (0.6 + 0.4 * Math.sin(u * 190)); }
    put(out, a, sr, 0.12);
  } else {
    put(out, burst(sr, rng, 0.02, { type: 'bp', f: 2400, q: 1, tau: 0.003, amp: 0.6 }), sr, 0);
    put(out, sweepTone(sr, 0.3, 120, 78, 0.03, 0.06, 1.3, 0.002), sr, 0.004);
    put(out, burst(sr, rng, 0.2, { type: 'lp', f: 480, q: 0.8, tau: 0.035, att: 0.001, amp: 2.2 }), sr, 0.004);
    put(out, burst(sr, rng, 0.08, { type: 'bp', f: 1700, q: 1.4, tau: 0.018, amp: 0.45 }), sr, 0.012);
    put(out, ring(sr, 0.2, rng, [[340, 0.05, 0.25], [610, 0.035, 0.2], [1150, 0.02, 0.15]]), sr, 0.006);
    put(out, burst(sr, rng, 0.2, { type: 'bp', f: 3000, q: 2, tau: 0.03, att: 0.01, amp: 0.1 }), sr, 0.03); // window rattle
  }
  return fade(out, sr, 0.0003, 0.04);
}

// One or more engine cycles as a waveform. A four-stroke four-cylinder fires four times per
// cycle, so the firing frequency is the 4th harmonic of the cycle; weaker half and whole
// engine orders in between are what make it sound like an engine and not a sawtooth.
export function engineCycles(sr, { firingHz, cycles = 8, seed = 1, bright = 0 }) {
  const rng = makeRand(seed), fc = firingHz / 4, nc = Math.round(sr / fc), one = new Float32Array(nc);
  const top = bright ? 6500 : 1700;
  const g = (f, c, w) => Math.exp(-((f - c) * (f - c)) / (2 * w * w));
  for (let k = 1; k * fc < top; k++) {
    const f = k * fc, order = k / 4;
    // the firing frequency (order 1) carries the pitch; orders below it never outweigh it
    let a = 1 / Math.pow(Math.max(1, order), bright ? 1.0 : 1.1);
    if (k % 4 !== 0) a *= k % 2 === 0 ? (bright ? 0.2 : 0.34) : (bright ? 0.1 : 0.2) * (0.5 + rng());
    else a *= k === 4 ? 1.15 : 0.75 + 0.35 * rng();
    const env = bright
      ? (1 + 0.6 * g(f, 350, 120) + 0.9 * g(f, 900, 300) + 0.6 * g(f, 2200, 600)) / (1 + Math.pow(f / 2600, 2))
      : (1 + 0.5 * g(f, 95, 40) + 0.7 * g(f, 240, 80) + 0.6 * g(f, 620, 200)) / (1 + Math.pow(f / 900, 2));
    a *= env;
    const ph = rng() * TAU, w = TAU * k / nc;
    for (let i = 0; i < nc; i++) one[i] += Math.sin(ph + w * i) * a;
  }
  normalize(one, 1);
  const out = new Float32Array(nc * cycles), nf = nc / 4;
  const nz = noise(out.length, rng); filt(nz, sr, 'bp', bright ? 1900 : 800, 0.7);
  // valve train and injectors: a faint bright tick on every firing, heard as "mechanical" over the exhaust note
  const tk = noise(out.length, rng); filt(tk, sr, 'hp', bright ? 3000 : 2200, 0.7);
  for (let c = 0; c < cycles; c++) {
    for (let fI = 0; fI < 4; fI++) {
      const amp = 1 + rng.bi() * 0.07; // cylinder-to-cylinder and cycle-to-cycle variation
      const tickAmp = (bright ? 0.1 : 0.16) * (0.6 + 0.8 * rng());
      for (let i = 0; i < nf; i++) {
        const idx = Math.floor(c * nc + fI * nf + i); if (idx >= out.length) break;
        const u = i / nf;
        out[idx] = one[Math.floor(fI * nf + i) % nc] * amp + nz[idx] * (bright ? 0.5 : 0.35) * Math.exp(-u * 4) * amp + tk[idx] * tickAmp * Math.exp(-u * 14);
      }
    }
  }
  return normalize(out, 0.8);
}

function engineStart(sr) {
  const rng = makeRand(500), len = 2.0, n = N(sr, len), out = new Float32Array(n);
  // starter motor: a whining gear with the engine's compression loading it 7 times a second
  let ph = 0, ph2 = 0; const bp = new Biquad(sr, 'bp', 900, 1.2), lp = new Biquad(sr, 'lp', 2600, 0.7);
  for (let i = 0; i < n; i++) {
    const t = i / sr; if (t > 0.95) break;
    const load = 0.5 + 0.5 * Math.sin(TAU * 7.2 * t - 1), f = 205 + 50 * smoothT(t / 0.25) - 26 * load;
    ph += f / sr; ph2 += f * 6.13 / sr;
    const saw = (ph % 1) * 2 - 1, gear = Math.sin(TAU * ph2);
    const e = Math.min(1, t / 0.03) * (t > 0.8 ? Math.max(0, 1 - (t - 0.8) / 0.15) : 1);
    out[i] = lp.run(saw * 0.3 + gear * 0.16 + bp.run(rng.bi()) * 0.35) * e * (0.62 + 0.38 * load) * 0.6;
  }
  // it catches: firing pulses flare up past idle and settle back
  const cyc = engineCycles(sr, { firingHz: 30, cycles: 8, seed: 7 });
  let pos = 0;
  const lp2 = new Biquad(sr, 'lp', 1200, 0.7);
  for (let i = N(sr, 0.62); i < n; i++) {
    const t = i / sr - 0.62;
    const hz = 14 + 58 * (1 - Math.exp(-t / 0.16)) * Math.exp(-t / 1.1) + 14 * (1 - Math.exp(-t / 0.3));
    pos += hz / 30;
    const j = pos % cyc.length, a = cyc[Math.floor(j)];
    const e = smoothT(t / 0.12) * (1 + 0.5 * Math.exp(-t / 0.35));
    if ((i & 63) === 0) lp2.set('lp', 700 + 2200 * Math.exp(-t / 0.5), 0.7);
    out[i] += lp2.run(a) * e * 0.75;
  }
  return fade(out, sr, 0.002, 0.25);
}
function smoothT(x) { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); }

function crash(sr, heavy, v) {
  const rng = makeRand((heavy ? 600 : 640) + v * 19), len = heavy ? 1.9 : 0.85, out = new Float32Array(N(sr, len));
  const k = heavy ? 1 : 1.6;
  // the hit
  put(out, burst(sr, rng, 0.05, { type: 'hp', f: 1500, tau: 0.006, att: 0.0001, amp: heavy ? 0.6 : 0.9 }), sr);
  const crunch = noise(N(sr, heavy ? 0.9 : 0.45), rng); filtSweep(crunch, sr, 'lp', heavy ? 5200 : 4200, heavy ? 500 : 900, 0.7);
  filt(crunch, sr, 'hp', heavy ? 70 : 160, 0.7); envExp(crunch, sr, heavy ? 0.14 : 0.07, 0.001, heavy ? 1.5 : 1.1); put(out, crunch, sr);
  // the weight of the hit is a dull noisy thud with only a little pure tone under it (a clean sine boom reads as a drum)
  put(out, burst(sr, rng, heavy ? 0.5 : 0.25, { type: 'lp', f: heavy ? 130 : 210, q: 0.8, tau: heavy ? 0.1 : 0.045, att: 0.002, amp: heavy ? 5 : 3 }), sr);
  if (heavy) put(out, sweepTone(sr, 0.5, 90, 45, 0.05, 0.1, 0.55, 0.001), sr);
  else put(out, sweepTone(sr, 0.2, 150, 80, 0.03, 0.04, 0.35, 0.001), sr);
  // sheet metal folding: low inharmonic modes, re-struck a few times as panels buckle
  const modes = [[223 * k, 0.16, 0.7], [514 * k, 0.12, 0.8], [871 * k, 0.09, 0.7], [1342 * k, 0.07, 0.6], [2190 * k, 0.045, 0.45], [3470 * k, 0.03, 0.3]];
  const hits = heavy ? 6 : 3;
  for (let i = 0; i < hits; i++) {
    const t = i === 0 ? 0 : 0.03 + rng() * (heavy ? 0.5 : 0.22), d = 1 + rng.bi() * 0.2;
    put(out, ring(sr, 0.5, rng, modes.map(([f, tau, a]) => [f * d, tau, a * (0.5 + rng())]), 0.0004), sr, t, (heavy ? 0.5 : 0.4) * Math.pow(0.8, i));
    put(out, burst(sr, rng, 0.04, { type: 'bp', f: rng.range(900, 2600), q: 0.8, tau: 0.008, amp: 0.5 }), sr, t, Math.pow(0.8, i));
  }
  // plastic cracking, glass, bits skittering away
  for (let i = 0; i < (heavy ? 26 : 10); i++) {
    const t = 0.03 + Math.pow(rng(), 1.5) * (len - 0.25);
    put(out, burst(sr, rng, 0.02, { type: 'bp', f: rng.range(1500, 6000), q: 2.5, tau: 0.003, amp: 0.3 * (1 - t / len) }), sr, t);
  }
  put(out, shards(sr, rng, heavy ? 1.6 : 0.7, heavy ? 70 : 16, heavy ? 0.2 : 0.16), sr, 0.02);
  drive(out, heavy ? 1.8 : 1.3);
  if (heavy) filt(out, sr, 'lp', 8500, 0.6);
  return fade(out, sr, 0.0001, 0.15);
}

function tireSkid(sr, v) {
  const rng = makeRand(700 + v * 23), len = 1.3, n = N(sr, len), out = new Float32Array(n);
  const b1 = new Biquad(sr, 'bp', 1100, 14), b2 = new Biquad(sr, 'bp', 2500, 10), b3 = new Biquad(sr, 'bp', 1700, 6), hp = new Biquad(sr, 'hp', 1500, 0.7);
  let ph = 0, wob = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr, u = t / len;
    wob = wob * 0.9992 + rng.bi() * 0.0008;
    const f = (1050 + 90 * v) * (1 + wob * 9 + 0.03 * Math.sin(TAU * 5.3 * t)) * (1 - 0.22 * smoothT((u - 0.55) / 0.45));
    if ((i & 15) === 0) { b1.set('bp', f, 14); b2.set('bp', f * 2.27, 10); b3.set('bp', f * 1.52, 6); }
    ph += f / sr;
    const w = rng.bi(), saw = ((ph % 1) * 2 - 1) * 0.25;
    const y = b1.run(w + saw) * 3.2 + b2.run(w + saw) * 1.5 + b3.run(w) * 0.9 + hp.run(w) * 0.04;
    const e = smoothT(t / 0.05) * (1 - smoothT((u - 0.7) / 0.3)) * (0.82 + 0.18 * Math.sin(TAU * 13 * t + wob * 300));
    out[i] = y * e;
  }
  return out;
}

function splash(sr, v) {
  const rng = makeRand(800 + v * 29), out = new Float32Array(N(sr, 0.9));
  put(out, burst(sr, rng, 0.2, { type: 'bp', f: 520 + 90 * v, q: 0.8, tau: 0.04, att: 0.003, amp: 1.2 }), sr);
  const spray = noise(N(sr, 0.8), rng); filtSweep(spray, sr, 'hp', 1400, 3200, 0.6); filt(spray, sr, 'lp', 9000, 0.7);
  envExp(spray, sr, 0.17, 0.035, 0.7); put(out, spray, sr, 0.01);
  for (let i = 0; i < 16; i++) put(out, drip(sr, rng, rng.range(380, 1100), rng.range(1200, 3000), rng.range(0.02, 0.05), 0.22), sr, 0.04 + Math.pow(rng(), 1.4) * 0.7);
  return fade(out, sr, 0.001, 0.08);
}

function scream(sr, v) {
  const rng = makeRand(900 + v * 31), len = 1.05 + 0.15 * v;
  const base = v === 0 ? 560 : 430;
  const f0 = (t) => base * (0.62 + 0.5 * smoothT(t / 0.14) - 0.16 * smoothT((t - 0.55) / 0.5)) * (1 + 0.022 * Math.sin(TAU * 6.3 * t) * smoothT((t - 0.25) / 0.3));
  const y = voiced(sr, len, rng, { f0, formants: [[1050, 5, 1.0], [1750, 7, 0.75], [3150, 8, 0.55], [4200, 9, 0.2]], breath: 0.12, rough: 0.4, jitter: 0.02 });
  envAHR(y, sr, 0.05, len - 0.33, 0.28);
  for (let i = 0; i < y.length; i++) { const t = i / sr; y[i] *= 1 + 0.1 * Math.sin(TAU * 27 * t) * smoothT((t - 0.4) / 0.3); }
  drive(y, 1.6);
  return y;
}

function policeShout(sr, v) {
  const rng = makeRand(950 + v * 37), out = new Float32Array(N(sr, 1.15));
  // three barked syllables with hard consonants; not words, but the cadence of a shouted order
  const syl = v === 0
    ? [[0.0, 0.13, 150, 172, [[480, 5, 1], [980, 6, 0.7], [2500, 7, 0.3]], 0.012], [0.17, 0.3, 190, 158, [[330, 5, 0.9], [2150, 8, 0.8], [2950, 8, 0.5]], 0.09],
      [0.63, 0.27, 205, 150, [[640, 5, 1], [1080, 6, 0.8], [2500, 7, 0.35]], 0.07]]
    : [[0.0, 0.2, 175, 190, [[700, 5, 1], [1200, 6, 0.8], [2600, 7, 0.3]], 0.05], [0.3, 0.16, 185, 165, [[420, 5, 1], [1900, 7, 0.7], [2700, 8, 0.4]], 0.015],
      [0.5, 0.34, 210, 140, [[560, 5, 1], [900, 6, 0.8], [2400, 7, 0.3]], 0.06]];
  for (const [t0, d, fa, fb, formants, cons] of syl) {
    const y = voiced(sr, d, rng, { f0: (t) => fa + (fb - fa) * (t / d), formants, breath: 0.06, rough: 0.25, jitter: 0.015 });
    envAHR(y, sr, 0.018, d - 0.08, 0.06);
    put(out, burst(sr, rng, cons + 0.02, { type: 'hp', f: cons > 0.04 ? 4200 : 1800, tau: cons, att: 0.003, amp: 0.25 }), sr, Math.max(0, t0 - cons * 0.6));
    put(out, y, sr, t0 + 0.02);
  }
  // shouted from the chest, across a street
  filt(out, sr, 'hp', 320, 0.7); filt(out, sr, 'lp', 3400, 0.7); filt(out, sr, 'pk', 1500, 1, 5);
  drive(out, 2.2);
  return fade(out, sr, 0.001, 0.05);
}

// ---- interface sounds: soft, tonal, dry --------------------------------------------------------
function bell(sr, f, len, amp, tau) {
  const n = N(sr, len), a = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr, e = Math.min(1, t / 0.004) * Math.exp(-t / tau);
    a[i] = (Math.sin(TAU * f * t) + 0.35 * Math.sin(TAU * 2 * f * t) * Math.exp(-t / (tau * 0.4)) + 0.12 * Math.sin(TAU * 3.01 * f * t) * Math.exp(-t / (tau * 0.25))) * e * amp;
  }
  return a;
}
function uiObjective(sr) {
  const out = new Float32Array(N(sr, 0.7));
  put(out, bell(sr, 587.33, 0.5, 0.7, 0.12), sr, 0); put(out, bell(sr, 880, 0.6, 0.8, 0.16), sr, 0.09);
  return fade(out, sr, 0.001, 0.1);
}
function uiStar(sr, up) {
  const out = new Float32Array(N(sr, 0.55)), rng = makeRand(up ? 11 : 12);
  const notes = up ? [[622.25, 0], [932.33, 0.085]] : [[783.99, 0], [523.25, 0.11]];
  for (const [f, t] of notes) {
    const n = N(sr, 0.3), a = new Float32Array(n);
    for (let i = 0; i < n; i++) { const tt = i / sr; const sq = Math.sin(TAU * f * tt) + 0.33 * Math.sin(TAU * 3 * f * tt) + 0.2 * Math.sin(TAU * 5 * f * tt); a[i] = sq * Math.min(1, tt / 0.003) * Math.exp(-tt / (up ? 0.07 : 0.1)); }
    put(out, a, sr, t, 0.6);
  }
  if (up) put(out, burst(sr, rng, 0.03, { type: 'hp', f: 5000, tau: 0.006, amp: 0.25 }), sr, 0);
  filt(out, sr, 'lp', up ? 4200 : 2400, 0.7);
  return fade(out, sr, 0.001, 0.08);
}
function missionSting(sr, win) {
  const out = new Float32Array(N(sr, 2.6));
  if (win) {
    [[293.66, 0], [369.99, 0.13], [440, 0.26], [587.33, 0.39], [739.99, 0.56]].forEach(([f, t], i) => put(out, bell(sr, f, 1.6, 0.5 + 0.06 * i, 0.38), sr, t));
    const n = N(sr, 2.2), a = new Float32Array(n);
    for (let i = 0; i < n; i++) { const t = i / sr; a[i] = (Math.sin(TAU * 146.83 * t) + 0.6 * Math.sin(TAU * 220 * t) + 0.4 * Math.sin(TAU * 293.66 * t)) * smoothT(t / 0.5) * Math.exp(-t / 0.9) * 0.22; }
    put(out, a, sr, 0.3);
  } else {
    const rng = makeRand(77), n = N(sr, 2.5), a = new Float32Array(n);
    const notes = [[220, 0, 0.7], [174.61, 0.42, 0.75], [146.83, 0.9, 1.5]];
    for (const [f, t0, d] of notes) {
      let p1 = rng(), p2 = rng();
      for (let i = 0; i < N(sr, d + 0.3); i++) {
        const t = i / sr, idx = N(sr, t0) + i; if (idx >= n) break;
        p1 += f / sr; p2 += f * 1.006 / sr;
        const s = ((p1 % 1) * 2 - 1) + ((p2 % 1) * 2 - 1) + 0.8 * Math.sin(TAU * f * 0.5 * t);
        a[idx] += s * Math.min(1, t / 0.02) * Math.exp(-t / (d * 0.55)) * 0.3;
      }
    }
    filtSweep(a, sr, 'lp', 1500, 300, 0.9); put(out, a, sr, 0);
    put(out, sweepTone(sr, 0.9, 80, 36, 0.2, 0.3, 0.5, 0.005), sr, 0.9);
  }
  return fade(out, sr, 0.001, 0.2);
}

export const ONESHOTS = {
  rocket_launch: { vars: 2, peak: .97, ref: 12, send: .42, cap: 3, render: rocketLaunch, expect: { centroid: [300, 6500] } },
  grenade_release: { vars: 2, peak: .83, ref: 3, send: .12, cap: 2, render: grenadeRelease, expect: { centroid: [350, 8000] } },
  grenade_handle: { vars: 1, peak: .43, ref: 2, send: .08, cap: 2, render: pistolDry, expect: { centroid: [1500, 9000] } },
  pistol_shot: { vars: 3, peak: 0.95, ref: 10, send: 0.55, cap: 6, render: pistol, expect: { centroid: [1500, 8000], d20: 0.5, early: 0.5, wide: [250, 4000] } },
  pistol_dry: { vars: 1, peak: 0.3, ref: 1.5, send: 0.08, cap: 2, render: pistolDry, expect: { centroid: [1500, 9000], d20: 0.15 } },
  shell_casing: { vars: 3, peak: 0.22, ref: 1.5, send: 0.12, cap: 4, render: shellCasing, expect: { centroid: [3000, 12000] } },
  impact_concrete: { vars: 3, peak: 0.5, ref: 3, send: 0.3, cap: 5, render: impactConcrete, expect: { centroid: [1000, 8000], d20: 0.3 } },
  impact_metal: { vars: 3, peak: 0.5, ref: 3, send: 0.35, cap: 5, render: impactMetal, expect: { centroid: [1500, 9000] } },
  impact_glass: { vars: 3, peak: 0.45, ref: 3, send: 0.3, cap: 5, render: impactGlass, expect: { centroid: [3000, 12000] } },
  impact_body: { vars: 3, peak: 0.5, ref: 2.5, send: 0.12, cap: 4, render: impactBody, expect: { centroid: [60, 2500], d20: 0.2, f95: 600 } },
  glass_break: { vars: 2, peak: 0.7, ref: 4, send: 0.4, cap: 3, render: glassBreak, expect: { centroid: [2500, 11000] } },
  footstep_wet: { vars: 5, peak: 0.26, ref: 1.6, send: 0.14, cap: 6, render: (sr, v) => footstep(sr, v, true), expect: { centroid: [400, 6000], d20: 0.3 } },
  footstep_dry: { vars: 4, peak: 0.22, ref: 1.6, send: 0.12, cap: 6, render: (sr, v) => footstep(sr, v, false), expect: { centroid: [150, 4000], d20: 0.2 } },
  car_door_open: { vars: 1, peak: 0.4, ref: 2.5, send: 0.15, cap: 2, render: (sr) => carDoor(sr, true), expect: { centroid: [150, 4000] } },
  car_door_close: { vars: 1, peak: 0.6, ref: 2.5, send: 0.2, cap: 2, render: (sr) => carDoor(sr, false), expect: { centroid: [60, 1800] } },
  engine_start: { vars: 1, peak: 0.55, ref: 3, send: 0.15, cap: 2, render: engineStart, expect: { centroid: [100, 2500] } },
  crash_light: { vars: 2, peak: 0.7, ref: 4, send: 0.35, cap: 3, render: (sr, v) => crash(sr, false, v), expect: { centroid: [500, 6000] } },
  crash_heavy: { vars: 2, peak: 0.95, ref: 6, send: 0.45, cap: 3, render: (sr, v) => crash(sr, true, v), expect: { centroid: [250, 5500] } },
  tire_skid: { vars: 2, peak: 0.5, ref: 4, send: 0.3, cap: 2, render: tireSkid, expect: { centroid: [900, 4500] } },
  splash: { vars: 3, peak: 0.45, ref: 2.5, send: 0.2, cap: 4, render: splash, expect: { centroid: [800, 9000] } },
  person_hit_voice: { vars: 2, peak: .85, ref: 6, send: .25, cap: 3, render: scream, expect: { centroid: [800, 4500] } },
  scream: { vars: 2, peak: 0.6, ref: 4, send: 0.45, cap: 3, render: scream, expect: { centroid: [800, 4500] } },
  police_shout: { vars: 2, peak: 0.6, ref: 4, send: 0.4, cap: 2, render: policeShout, expect: { centroid: [500, 3500] } },
  ui_objective: { vars: 1, peak: 0.3, ui: true, send: 0.06, cap: 2, render: uiObjective, expect: { centroid: [500, 2500] } },
  ui_star_up: { vars: 1, peak: 0.32, ui: true, send: 0.04, cap: 2, render: (sr) => uiStar(sr, true), expect: { centroid: [600, 4000] } },
  ui_star_down: { vars: 1, peak: 0.3, ui: true, send: 0.04, cap: 2, render: (sr) => uiStar(sr, false), expect: { centroid: [400, 2500] } },
  mission_complete: { vars: 1, peak: 0.42, ui: true, send: 0.2, cap: 1, render: (sr) => missionSting(sr, true), expect: { centroid: [200, 2000] } },
  mission_failed: { vars: 1, peak: 0.42, ui: true, send: 0.2, cap: 1, render: (sr) => missionSting(sr, false), expect: { centroid: [60, 1200] } },
};
// Shortest time between two starts of the same sound (seconds); everything else may repeat freely.
const GAPS = { crash_light: 0.22, crash_heavy: 0.35, tire_skid: 0.6, scream: 0.4, police_shout: 0.8, glass_break: 0.12, engine_start: 1, car_door_open: 0.25,
  car_door_close: 0.25, ui_objective: 0.15, ui_star_up: 0.15, ui_star_down: 0.15, mission_complete: 2, mission_failed: 2 };
for (const k in GAPS) ONESHOTS[k].gap = GAPS[k];
export const ONESHOT_NAMES = Object.keys(ONESHOTS);

// Synthesise one variation (mono samples, normalised to the sound's peak level). Not cached here:
// the mixer keeps the finished AudioBuffer (engine.js cachedBuffer), shared by live and offline contexts.
export function oneShotData(name, v, sr) {
  const def = ONESHOTS[name]; if (!def) return null;
  const d = def.render(sr, v);
  for (let i = 0; i < d.length; i++) if (!(d[i] === d[i])) d[i] = 0; // never let a NaN reach the mixer
  return normalize(d, def.peak);
}
