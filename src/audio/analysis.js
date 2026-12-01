// Self-test: renders every sound through the real mixer in an OfflineAudioContext and measures
// it. Nobody can listen during the build, so these numbers and plots are the verification.
import { AudioEngine, makeStreetIR } from './engine.js';
import { ONESHOTS, ONESHOT_NAMES } from './oneshots.js';
import { LOOPS } from './loops.js';

export const SR = 48000;
// Chrome's DynamicsCompressor swallows the first few milliseconds after an OfflineAudioContext
// starts (measured: a transient at t = 0 came out 23 dB low, the same transient at t = 0.5 s was
// intact). One-shots are therefore started after a pre-roll, which is how they are heard live.
const PREROLL = 0.3;

export async function renderOffline(seconds, setup) {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * SR), SR);
  const E = new AudioEngine(ctx, { seed: 9731 }); E.offline = true;
  await setup(E);
  E.pump(seconds + 0.1);
  const buf = await ctx.startRendering();
  return [buf.getChannelData(0), buf.getChannelData(1)];
}

// ---- measurement -----------------------------------------------------------------------------
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2, xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}
const hannCache = new Map();
function hann(n) { let w = hannCache.get(n); if (!w) { w = new Float32Array(n); for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n); hannCache.set(n, w); } return w; }
// Average power spectrum of x[from..to) (Welch, Hann, 50 % overlap).
export function avgSpectrum(x, from, to, size) {
  const P = new Float64Array(size / 2), w = hann(size), re = new Float64Array(size), im = new Float64Array(size);
  let frames = 0;
  for (let o = from; o + size <= Math.max(to, from + size) && o + size <= x.length; o += size / 2) {
    for (let i = 0; i < size; i++) { re[i] = x[o + i] * w[i]; im[i] = 0; }
    fft(re, im);
    for (let i = 0; i < size / 2; i++) P[i] += re[i] * re[i] + im[i] * im[i];
    frames++;
  }
  if (frames) for (let i = 0; i < P.length; i++) P[i] /= frames;
  return P;
}
function peakFreq(P, size, lo, hi) {
  const a = Math.max(1, Math.round(lo * size / SR)), b = Math.min(P.length - 2, Math.round(hi * size / SR));
  let m = a; for (let i = a; i <= b; i++) if (P[i] > P[m]) m = i;
  const y0 = Math.log(P[m - 1] + 1e-30), y1 = Math.log(P[m] + 1e-30), y2 = Math.log(P[m + 1] + 1e-30), d = (y0 - y2) / (2 * (y0 - 2 * y1 + y2) || 1);
  return (m + (Math.abs(d) < 1 ? d : 0)) * SR / size;
}
const dB = (v) => 20 * Math.log10(Math.max(v, 1e-9));

export function analyse(L, R) {
  const n = L.length, mono = new Float32Array(n);
  let peak = 0, pkI = 0, nan = false, clipped = 0, sL = 0, sR = 0;
  for (let i = 0; i < n; i++) {
    const l = L[i], r = R[i];
    if (!(l === l) || !(r === r)) { nan = true; continue; }
    const a = Math.max(Math.abs(l), Math.abs(r));
    if (a > peak) { peak = a; pkI = i; }
    if (a >= 0.999) clipped++;
    sL += l * l; sR += r * r; mono[i] = (l + r) * 0.5;
  }
  // active region: first and last sample above -60 dB of the peak
  const th = peak * 0.001; let a0 = 0, a1 = n - 1;
  while (a0 < n && Math.abs(mono[a0]) < th) a0++;
  while (a1 > a0 && Math.abs(mono[a1]) < th) a1--;
  let s = 0; for (let i = a0; i <= a1; i++) s += (L[i] * L[i] + R[i] * R[i]) * 0.5;
  const rms = Math.sqrt(s / Math.max(1, a1 - a0 + 1));
  // time for the level to stay 20 dB under the peak (5 ms envelope)
  const win = Math.round(SR * 0.005); let d20 = 0;
  for (let i = pkI; i < n; i += win) { let m = 0; for (let k = i; k < i + win && k < n; k++) { const v = Math.abs(mono[k]); if (v > m) m = v; } if (m > peak * 0.1) d20 = (i + win - pkI) / SR; }
  // share of the energy that arrives in the first 50 ms
  let on = 0; while (on < n && Math.abs(mono[on]) < peak * 0.05) on++;
  let eE = 0, eT = 0; for (let i = on; i < n; i++) { const v = mono[i] * mono[i]; eT += v; if (i < on + SR * 0.05) eE += v; }
  const size = (a1 - a0) > 8192 ? 4096 : 1024, P = avgSpectrum(mono, a0, a1 + 1, size);
  let num = 0, den = 0, band = 0, tot = 0;
  for (let i = 1; i < P.length; i++) { const f = i * SR / size, m = Math.sqrt(P[i]); num += f * m; den += m; tot += P[i]; if (f >= 600 && f <= 1600) band += P[i]; }
  // 5 % .. 95 % energy band: how broadband the sound is
  let acc = 0, f05 = 0, f95 = 0; for (let i = 1; i < P.length; i++) { acc += P[i]; if (!f05 && acc >= tot * 0.05) f05 = i * SR / size; if (!f95 && acc >= tot * 0.95) { f95 = i * SR / size; break; } }
  return {
    len: n / SR, eff: (a1 - a0 + 1) / SR, peak, rmsDb: dB(rms), centroid: den ? num / den : 0, nan, clipped, d20, early: eT ? eE / eT : 0,
    band600_1600: tot ? band / tot : 0, f05, f95, lrDb: 10 * Math.log10((sR + 1e-20) / (sL + 1e-20)), mono,
  };
}

// ---- the test list ---------------------------------------------------------------------------
function tests() {
  const T = [];
  const shot = (name, v, label, o = {}) => T.push({
    label: label || name, kind: 'one-shot', key: o.key, expect: ONESHOTS[name].expect,
    seconds: ONESHOTS[name].lenHint || 0, name, v, playOpts: o.playOpts, extra: o.extra, listener: o.listener,
  });
  for (const name of ONESHOT_NAMES) {
    shot(name, 0);
    if (name === 'pistol_shot') { shot(name, 1, 'pistol_shot #2'); shot(name, 2, 'pistol_shot #3'); }
  }
  shot('pistol_shot', 0, 'pistol_shot 30 m right', { playOpts: { pos: [30, 1.7, 0] }, extra: 'pos' });
  shot('pistol_shot', 0, 'pistol_shot 150 m ahead', { playOpts: { pos: [0, 1.7, -150] }, extra: 'far' });
  T[T.length - 2].expect = { centroid: [600, 5000] }; T[T.length - 1].expect = { centroid: [300, 3000] }; // distant: darker, mostly reflection
  const loop = (name, label, rate, o = {}) => T.push({ label: label || name, kind: 'loop', name, rate, load: o.load, seconds: o.seconds || 5, expect: o.expect || {}, extra: o.extra });
  loop('engine', 'engine rate 0.1', 0.1, { expect: { centroid: [60, 1200] }, extra: 'engine' });
  loop('engine', 'engine rate 0.5', 0.5, { expect: { centroid: [150, 2500] }, extra: 'engine' });
  loop('engine', 'engine rate 0.9', 0.9, { expect: { centroid: [300, 4500] }, extra: 'engine' });
  loop('engine', 'engine 0.5 off throttle', 0.5, { expect: {}, extra: 'load', load: 0 });
  loop('engine', 'engine 0.5 full throttle', 0.5, { expect: {}, extra: 'load', load: 1 });
  loop('tires_wet', 'tires_wet rate 0.3', 0.3, { expect: { centroid: [500, 6000] } });
  loop('tires_wet', 'tires_wet rate 0.9', 0.9, { expect: { centroid: [800, 8000] } });
  loop('siren_wail', null, undefined, { seconds: 12, expect: { centroid: [600, 1600], band: 0.6 }, extra: 'siren' });
  loop('siren_yelp', null, undefined, { expect: { centroid: [600, 1600], band: 0.6 }, extra: 'siren' });
  loop('police_radio', null, undefined, { expect: { centroid: [500, 3500] } });
  loop('ambience_city', 'ambience_city (5 s)', undefined, { expect: { centroid: [80, 2500] } });
  loop('ambience_city', 'ambience_city (40 s)', undefined, { seconds: 40, expect: { centroid: [80, 2500] }, extra: 'evolve' });
  loop('steam_hiss', null, undefined, { expect: { centroid: [2500, 12000] } });
  loop('rain_drips', null, undefined, { expect: { centroid: [800, 9000] } });
  for (const I of [0, 0.5, 1]) T.push({ label: 'music intensity ' + I, kind: 'music', intensity: I, seconds: 10, expect: { centroid: I ? [100, 4000] : [40, 1500] }, extra: 'music' });
  T.push({ label: 'street reverb impulse', kind: 'ir', seconds: 2.4, expect: {}, extra: 'ir' });
  T.push({ label: 'siren 60 m off in a chase mix', kind: 'mix', seconds: 8, expect: {}, extra: 'mix' });
  T.push({ label: '40 gunshots at once', kind: 'stress', seconds: 2.5, expect: {}, extra: 'stress' });
  T.push({ label: 'everything at once', kind: 'stress2', seconds: 4, expect: {}, extra: 'stress' });
  return T;
}

async function runOne(t) {
  if (t.kind === 'one-shot') {
    const def = ONESHOTS[t.name];
    let dur = 0;
    const [L, R] = await renderOffline(4.3, (E) => {
      E.rr[t.name] = t.v - 1; E.rand = () => 0.5; E.rand.bi = () => 0;
      if (t.playOpts && t.playOpts.pos) { E.lx = 0; E.ly = 1.7; E.lz = 0; }
      const v = E.play(t.name, { ...(t.playOpts || {}), delay: PREROLL }); dur = v ? v.src.buffer.duration : 0;
    });
    // drop the pre-roll, keep the dry length plus 1.2 s of reverb tail
    const from = Math.round(PREROLL * SR), keep = Math.min(L.length, from + Math.round((dur + 1.2 + (t.extra === 'far' ? 0.5 : 0)) * SR));
    const m = analyse(L.subarray(from, keep), R.subarray(from, keep)); m.dry = dur; m.cap = def.cap;
    return m;
  }
  if (t.kind === 'loop') {
    const [L, R] = await renderOffline(t.seconds, (E) => { const h = E.loop(t.name, { gain: 1, fade: 0.005 }); if (t.rate !== undefined) h.inst.setRate(t.rate); if (t.load !== undefined) h.inst.setLoad(t.load); });
    return analyse(L, R);
  }
  if (t.kind === 'ir') {
    // The reverb's impulse response itself: decay time by Schroeder backward integration, and
    // where the first discrete reflections land.
    const [L, R] = makeStreetIR(SR), m = analyse(L, R), n = L.length, edc = new Float64Array(n); let acc = 0;
    for (let i = n - 1; i >= 0; i--) { acc += L[i] * L[i] + R[i] * R[i]; edc[i] = acc; }
    let t5 = 0, t25 = 0; for (let i = 0; i < n; i++) { const d = 10 * Math.log10(edc[i] / edc[0]); if (!t5 && d <= -5) t5 = i / SR; if (!t25 && d <= -25) { t25 = i / SR; break; } }
    m.rt60 = 3 * (t25 - t5);
    const refl = []; let last = -1e9;
    for (let i = 1; i < n - 1 && refl.length < 5; i++) { const a = Math.abs(m.mono[i]); if (a > m.peak * 0.3 && i - last > SR * 0.012) { refl.push(Math.round(i / SR * 1000)); last = i; } }
    m.reflections = refl;
    return m;
  }
  if (t.kind === 'music') {
    const [L, R] = await renderOffline(t.seconds, (E) => { E.music.setIntensity(t.intensity, true); E.music.start(0); E.music.apply(0.001); });
    return analyse(L, R);
  }
  if (t.kind === 'mix') {
    // The player's own car at speed, ambience, the score at wanted level 3, a gunshot, and one
    // police siren 60 m away. Rendered twice, with and without the siren, to see what it adds.
    const scene = (withSiren) => renderOffline(t.seconds, (E) => {
      E.lx = 0; E.ly = 1.2; E.lz = 0;
      E.loop('ambience_city', { gain: 1, fade: 0.005 });
      E.loop('engine', { gain: 1, fade: 0.005, pos: [0, 0.6, -1.5] }).inst.setRate(0.6);
      E.loop('tires_wet', { gain: 1, fade: 0.005, pos: [0, 0.2, -1.5] }).inst.setRate(0.6);
      E.music.setIntensity(0.72, true); E.music.start(0);
      E.play('pistol_shot', { pos: [8, 1.5, -6], delay: 2 });
      if (withSiren) E.loop('siren_wail', { gain: 1, fade: 0.005, pos: [40, 1.5, -45] });
    });
    const [L, R] = await scene(true), [L0, R0] = await scene(false);
    const m = analyse(L, R), m0 = analyse(L0, R0);
    const band = (x) => { const P = avgSpectrum(x, SR, x.length, 4096); let s = 0; for (let i = Math.round(600 * 4096 / SR); i <= Math.round(1600 * 4096 / SR); i++) s += P[i]; return s; };
    m.bandGainDb = 10 * Math.log10(band(m.mono) / band(m0.mono));
    // how far the siren's line stands above the rest of its band, frame by frame
    let acc = 0, n = 0; const size = 4096, b0 = Math.round(550 * size / SR), b1 = Math.round(1500 * size / SR);
    for (let o = SR; o + size < m.mono.length; o += size) {
      const P = avgSpectrum(m.mono, o, o + size, size), vals = Array.from(P.subarray(b0, b1)).sort((a, b) => a - b);
      acc += 10 * Math.log10(vals[vals.length - 1] / vals[vals.length >> 1]); n++;
    }
    m.lineDb = acc / n;
    return m;
  }
  if (t.kind === 'stress') {
    let st = null;
    const [L, R] = await renderOffline(t.seconds, (E) => { for (let i = 0; i < 40; i++) E.play('pistol_shot', { gain: 1, delay: PREROLL }); st = E.stats; });
    const m = analyse(L, R); m.stats = { ...st }; return m;
  }
  let st = null;
  const [L, R] = await renderOffline(t.seconds, (E) => {
    for (const name in LOOPS) { const h = E.loop(name, { gain: 1, fade: 0.005 }); if (name === 'engine' || name === 'tires_wet') h.inst.setRate(0.9); }
    E.music.setIntensity(1, true); E.music.start(0);
    for (const name of ONESHOT_NAMES) for (let k = 0; k < 3; k++) E.play(name, { gain: 1, delay: 0.5 + k * 0.01 });
    st = E.stats;
  });
  const m = analyse(L, R); m.stats = { ...st }; return m;
}

function judge(t, m) {
  const why = [];
  if (m.nan) why.push('NaN');
  if (m.clipped) why.push('clipped x' + m.clipped);
  if (m.peak < 0.003 || m.rmsDb < -75) why.push('silent');
  const e = t.expect || {};
  if (e.centroid && (m.centroid < e.centroid[0] || m.centroid > e.centroid[1])) why.push(`centroid ${m.centroid.toFixed(0)} not in ${e.centroid[0]}-${e.centroid[1]}`);
  if (e.d20 && m.d20 > e.d20) why.push(`decay ${m.d20.toFixed(2)}s > ${e.d20}`);
  if (e.early && m.early < e.early) why.push(`early energy ${(m.early * 100).toFixed(0)}% < ${e.early * 100}%`);
  if (e.wide && !(m.f05 < e.wide[0] && m.f95 > e.wide[1])) why.push(`not broadband: 5-95% energy ${m.f05.toFixed(0)}-${m.f95.toFixed(0)} Hz`);
  if (e.f95 && m.f95 > e.f95) why.push(`95% energy point ${m.f95.toFixed(0)} Hz > ${e.f95}`);
  if (e.band && m.band600_1600 < e.band) why.push(`600-1600 Hz share ${(m.band600_1600 * 100).toFixed(0)}% < ${e.band * 100}%`);
  if (t.kind === 'one-shot' && m.dry && (m.dry < 0.05 || m.dry > 3)) why.push('length ' + m.dry.toFixed(2));
  if (t.kind === 'one-shot' && !t.playOpts && m.eff < m.dry * 0.5) why.push('ends early');
  if ((t.kind === 'loop' || t.kind === 'music') && m.eff < t.seconds * 0.9) why.push('gaps: active ' + m.eff.toFixed(1) + 's');
  return why;
}

export async function runSelfTest(onRow, only) {
  const list = only ? tests().filter((t) => only.includes(t.label)) : tests(), out = [];
  const engineHz = [], loadRows = [];
  for (const t of list) {
    const m = await runOne(t);
    let note = '';
    if (t.extra === 'engine') {
      // firing fundamental: strongest spectral line below 400 Hz, long window for resolution
      const P = avgSpectrum(m.mono, SR, m.mono.length, 16384), f = peakFreq(P, 16384, 15, 400);
      m.fundamental = f; engineHz.push(f); note = `fundamental ${f.toFixed(1)} Hz`;
    } else if (t.extra === 'siren') {
      // track the pitch: strongest line in consecutive 43 ms frames
      // (the fundamental = lowest line within 10 dB of the frame's strongest, so a loud harmonic is not mistaken for it)
      let lo = 1e9, hi = 0; const size = 2048, sweep = [];
      for (let o = SR * 0.2; o + size < m.mono.length; o += size) {
        const P = avgSpectrum(m.mono, o, o + size, size), b0 = Math.round(300 * size / SR), b1 = Math.round(3000 * size / SR);
        let mx = 0; for (let i = b0; i < b1; i++) if (P[i] > mx) mx = P[i];
        let k = b0; while (k < b1 && !(P[k] > mx * 0.1 && P[k] >= P[k - 1] && P[k] >= P[k + 1])) k++;
        const f = peakFreq(P, size, (k - 1) * SR / size, (k + 1) * SR / size); sweep.push(f); if (f < lo) lo = f; if (f > hi) hi = f;
      }
      // sweep period from the pitch track's mean crossings
      const mean = (lo + hi) / 2; let cross = 0, firstC = -1, lastC = -1;
      for (let i = 1; i < sweep.length; i++) if (sweep[i - 1] < mean && sweep[i] >= mean) { if (firstC < 0) firstC = i; lastC = i; cross++; }
      const period = cross > 1 ? (lastC - firstC) * size / SR / (cross - 1) : 0;
      m.sweepLo = lo; m.sweepHi = hi; m.sweepPeriod = period;
      note = `sweep ${lo.toFixed(0)}-${hi.toFixed(0)} Hz, period ${period ? period.toFixed(2) + ' s' : '> 2.4 s'}, ${(m.band600_1600 * 100).toFixed(0)}% in 600-1600`;
    } else if (t.extra === 'pos') note = `right - left ${m.lrDb.toFixed(1)} dB`;
    else if (t.extra === 'far') { let on = 0; while (on < m.mono.length && Math.abs(m.mono[on]) < m.peak * 0.05) on++; m.arrival = on / SR; note = `arrives ${(on / SR * 1000).toFixed(0)} ms after firing (150 m at 343 m/s = 437 ms)`; }
    else if (t.extra === 'mix') note = `siren adds ${m.bandGainDb.toFixed(1)} dB to the 600-1600 Hz band; its line stands ${m.lineDb.toFixed(1)} dB over the band median`;
    else if (t.extra === 'stress') note = `voices played ${m.stats.played}, dropped ${m.stats.skipped}, stolen ${m.stats.stolen}; peak stays under 1.0`;
    else if (t.extra === 'evolve') {
      // RMS in 5 s blocks: a bed that loops audibly would repeat; this one should wander
      const b = []; for (let o = 0; o + 5 * SR <= m.mono.length; o += 5 * SR) { let s = 0; for (let i = o; i < o + 5 * SR; i++) s += m.mono[i] * m.mono[i]; b.push(dB(Math.sqrt(s / (5 * SR))).toFixed(1)); }
      // and the waveform's similarity to itself 2 to 20 s later (1.0 would be an exact repeat)
      const ds = 16, nd = Math.floor(m.mono.length / ds), size = 1 << Math.ceil(Math.log2(nd * 2)), re = new Float64Array(size), im = new Float64Array(size);
      let mean = 0; for (let i = 0; i < nd; i++) { let s = 0; for (let k = 0; k < ds; k++) s += m.mono[i * ds + k]; re[i] = s / ds; mean += re[i]; }
      mean /= nd; for (let i = 0; i < nd; i++) re[i] -= mean;
      fft(re, im); for (let i = 0; i < size; i++) { re[i] = re[i] * re[i] + im[i] * im[i]; im[i] = 0; } fft(re, im);
      let best = 0, bestLag = 0; const fs = SR / ds;
      for (let lag = Math.round(2 * fs); lag < Math.round(20 * fs); lag++) { const c = (re[lag] / re[0]) * nd / (nd - lag); if (c > best) { best = c; bestLag = lag / fs; } }
      m.selfSim = best;
      note = `5 s blocks dB: ${b.join(' ')}; self-similarity at 2-20 s lag: ${best.toFixed(2)} max (at ${bestLag.toFixed(1)} s)`;
    } else if (t.extra === 'ir') note = `RT60 ${m.rt60.toFixed(2)} s, first reflections at ${m.reflections.join(', ')} ms, 5-95% energy ${m.f05.toFixed(0)}-${m.f95.toFixed(0)} Hz`;
    else if (t.extra === 'load') { loadRows.push(m); note = loadRows.length === 2 ? `${(m.rmsDb - loadRows[0].rmsDb).toFixed(1)} dB louder and centroid ${(m.centroid - loadRows[0].centroid).toFixed(0)} Hz higher than off throttle` : 'reference for the next row'; } else if (t.kind === 'one-shot') note = `decay-20dB ${(m.d20 * 1000).toFixed(0)} ms, first 50 ms ${(m.early * 100).toFixed(0)}% of energy, ${m.f05.toFixed(0)}-${m.f95.toFixed(0)} Hz`;
    else note = `${m.f05.toFixed(0)}-${m.f95.toFixed(0)} Hz`;
    const why = judge(t, m);
    if (t.extra === 'engine' && engineHz.length > 1 && !(engineHz[engineHz.length - 1] > engineHz[engineHz.length - 2] * 1.2)) why.push('fundamental does not rise');
    if (t.extra === 'siren' && (m.sweepLo < 450 || m.sweepHi > 1800 || m.sweepHi - m.sweepLo < 400)) why.push('sweep range');
    if (t.extra === 'pos' && m.lrDb < 6) why.push('not panned right');
    if (t.extra === 'mix' && (m.bandGainDb < 6 || m.lineDb < 15)) why.push('siren does not stand out');
    if (t.extra === 'evolve' && m.selfSim > 0.25) why.push('repeats itself');
    if (t.extra === 'ir' && (m.rt60 < 0.8 || m.rt60 > 2.2)) why.push('decay time');
    if (t.extra === 'load' && loadRows.length === 2 && !(m.rmsDb > loadRows[0].rmsDb + 2 && m.centroid > loadRows[0].centroid)) why.push('throttle does not open the sound up');
    const row = {
      label: t.label, kind: t.kind, len: +(t.kind === 'one-shot' ? m.dry : m.len).toFixed(3), peak: +m.peak.toFixed(3), rmsDb: +m.rmsDb.toFixed(1),
      centroid: Math.round(m.centroid), nan: m.nan, clipped: m.clipped, ok: !why.length, why, note,
      fundamental: m.fundamental, sweepLo: m.sweepLo, sweepHi: m.sweepHi, sweepPeriod: m.sweepPeriod, band600_1600: +m.band600_1600.toFixed(3),
      d20: +m.d20.toFixed(3), early: +m.early.toFixed(3), f05: Math.round(m.f05), f95: Math.round(m.f95),
    };
    out.push(row);
    if (onRow) onRow(row, m.mono, t);
    await new Promise((r) => setTimeout(r, 0));
  }
  return out;
}

// ---- plots -----------------------------------------------------------------------------------
export function drawWave(cv, x) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height; g.fillStyle = '#0c0e12'; g.fillRect(0, 0, W, H);
  let pk = 1e-6; for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); if (v > pk) pk = v; }
  g.fillStyle = '#ffb060'; const per = x.length / W;
  for (let c = 0; c < W; c++) {
    let lo = 0, hi = 0; const a = Math.floor(c * per), b = Math.max(a + 1, Math.floor((c + 1) * per));
    for (let i = a; i < b && i < x.length; i++) { if (x[i] < lo) lo = x[i]; if (x[i] > hi) hi = x[i]; }
    const y0 = H / 2 - hi / pk * (H / 2 - 1), y1 = H / 2 - lo / pk * (H / 2 - 1);
    g.fillRect(c, y0, 1, Math.max(1, y1 - y0));
  }
}
// Spectrogram, log frequency 40 Hz .. 20 kHz bottom to top, 70 dB range.
export function drawSpec(cv, x, size = 2048) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, img = g.createImageData(W, H);
  const hop = Math.max(1, (x.length - size) / (W - 1)), w = hann(size), re = new Float64Array(size), im = new Float64Array(size);
  const cols = []; let mx = 1e-12;
  for (let c = 0; c < W; c++) {
    const o = Math.floor(c * hop), col = new Float32Array(H);
    for (let i = 0; i < size; i++) { re[i] = (x[o + i] || 0) * w[i]; im[i] = 0; }
    fft(re, im);
    for (let r = 0; r < H; r++) {
      const f0 = 40 * Math.pow(500, r / H), f1 = 40 * Math.pow(500, (r + 1) / H);
      const b0 = Math.max(1, Math.floor(f0 * size / SR)), b1 = Math.max(b0 + 1, Math.ceil(f1 * size / SR));
      let p = 0; for (let b = b0; b < b1 && b < size / 2; b++) p = Math.max(p, re[b] * re[b] + im[b] * im[b]);
      col[r] = p; if (p > mx) mx = p;
    }
    cols.push(col);
  }
  for (let c = 0; c < W; c++) for (let r = 0; r < H; r++) {
    const v = Math.max(0, Math.min(1, 1 + 10 * Math.log10(cols[c][r] / mx + 1e-12) / 70)), k = ((H - 1 - r) * W + c) * 4;
    img.data[k] = 255 * Math.min(1, v * 1.6); img.data[k + 1] = 255 * Math.max(0, v * 1.5 - 0.45); img.data[k + 2] = 255 * (v < 0.5 ? v * 1.1 : Math.max(0, 2.2 * v - 1.3)) + 14; img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}
