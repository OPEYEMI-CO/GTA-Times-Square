// Adaptive score in D minor at 96 bpm, in layers driven by one intensity value 0..1:
//   always:        a low detuned drone, a soft heartbeat pulse, an occasional high pad note
//   from ~0.25:    kick and hats           from ~0.45: a sixteenth-note ostinato, filter opening
//   from ~0.55:    snare                   from ~0.75: a tense sustained fifth on top
// Layers fade rather than switch, so the score follows the wanted level without audible joins.
import { makeRand, N, smooth, clamp, filtSweep, burst, sweepTone, put, normalize, fade } from './dsp.js';

const BPM = 96, STEP = 60 / BPM / 4;
const PULSE = [1, 0, 0, 0, 0.5, 0, 0, 0, 0.8, 0, 0.4, 0, 0.5, 0, 0, 0];
// semitones above D3, one bar each; the last two bars lean on Bb and C before falling home
const OST = [
  [0, 0, 7, 0, 3, 0, 7, 10, 0, 0, 7, 0, 5, 0, 8, 7],
  [0, 0, 7, 0, 3, 0, 7, 10, 0, 0, 12, 0, 10, 7, 3, 2],
  [-4, -4, 3, -4, 0, -4, 3, 8, -4, -4, 3, -4, 0, -4, 5, 3],
  [-2, -2, 5, -2, 2, -2, 5, 10, -2, -2, 5, -2, 3, 2, 0, -2],
];
const PAD = [12, 15, 19, 22, 24, 14]; // semitones above D3 for the sparse pad: D4 F4 A4 C5 D5 E4

export class Music {
  constructor(E) {
    this.E = E; const ctx = E.ctx; this.rng = makeRand(60601);
    this.intensity = 0; this.target = 0; this.started = false; this.step = 0; this.t0 = 0; this.nodes = [];
    const g = (v) => { const n = ctx.createGain(); n.gain.value = v; return n; };
    this.out = g(1); this.out.connect(E.bus.music);
    this.droneG = g(0); this.pulseG = g(0); this.percG = g(0); this.ostG = g(0); this.tenseG = g(0); this.padG = g(0.5);
    this.ostLP = ctx.createBiquadFilter(); this.ostLP.type = 'lowpass'; this.ostLP.frequency.value = 600; this.ostLP.Q.value = 3;
    this.send = g(0.35); this.send.connect(E.revIn);
    this.droneG.connect(this.out); this.pulseG.connect(this.out); this.percG.connect(this.out);
    this.ostG.connect(this.ostLP); this.ostLP.connect(this.out); this.ostLP.connect(this.send);
    this.tenseG.connect(this.out); this.tenseG.connect(this.send); this.padG.connect(this.out); this.padG.connect(this.send);
    this.buf = {
      kick: E.dataBuffer('m_kick', (sr) => { const o = new Float32Array(N(sr, 0.4)); put(o, sweepTone(sr, 0.4, 120, 44, 0.035, 0.11, 1, 0.001), sr); put(o, burst(sr, makeRand(3), 0.01, { type: 'lp', f: 3000, tau: 0.002, amp: 0.4 }), sr); return fade(normalize(o, 0.9), sr, 0.0005, 0.05); }),
      hat: E.dataBuffer('m_hat', (sr) => normalize(burst(sr, makeRand(4), 0.09, { type: 'hp', f: 7500, q: 0.8, tau: 0.016, att: 0.0005, amp: 1 }), 0.5)),
      snare: E.dataBuffer('m_snare', (sr) => { const o = new Float32Array(N(sr, 0.3)); put(o, burst(sr, makeRand(5), 0.3, { type: 'bp', f: 1900, q: 0.6, tau: 0.06, att: 0.0005, amp: 1 }), sr); put(o, sweepTone(sr, 0.15, 230, 170, 0.02, 0.04, 0.7), sr); return fade(normalize(o, 0.7), sr, 0.0005, 0.04); }),
      pulse: E.dataBuffer('m_pulse', (sr) => { const o = new Float32Array(N(sr, 0.5)); put(o, sweepTone(sr, 0.5, 92, 73.42, 0.03, 0.16, 1, 0.006), sr); put(o, sweepTone(sr, 0.4, 146.83, 146.83, 1, 0.07, 0.25, 0.006), sr); return fade(normalize(o, 0.8), sr, 0.001, 0.08); }),
      pluck: E.dataBuffer('m_pluck', (sr) => {
        const n = N(sr, 0.4), o = new Float32Array(n), f = 146.83; let p1 = 0, p2 = 0.3;
        for (let i = 0; i < n; i++) { const t = i / sr; p1 += f / sr; p2 += f * 1.007 / sr; o[i] = (((p1 % 1) * 2 - 1) + ((p2 % 1) < 0.5 ? 0.6 : -0.6)) * Math.min(1, t / 0.002) * Math.exp(-t / 0.11); }
        filtSweep(o, sr, 'lp', 4200, 500, 1.4); return fade(normalize(o, 0.6), sr, 0.0005, 0.05);
      }),
    };
  }

  start(at) {
    if (this.started) return; this.started = true;
    const E = this.E, ctx = E.ctx, t = at === undefined ? E.now() : at; this.t0 = t + 0.05; this.step = 0;
    const osc = (type, f, det = 0) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.start(t); this.nodes.push(o); return o; };
    const g = (v) => { const n = ctx.createGain(); n.gain.value = v; return n; };
    // drone: two detuned saws an octave apart from a sub, breathing through a low-pass
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 210; lp.Q.value = 1.2; lp.connect(this.droneG);
    for (const [type, f, det, a] of [['sawtooth', 73.42, -6, 0.3], ['sawtooth', 73.42, 7, 0.3], ['sine', 36.71, 0, 0.28], ['triangle', 110, 3, 0.2]]) { const a1 = g(a); osc(type, f, det).connect(a1); a1.connect(lp); }
    const l1 = osc('sine', 0.047), l1g = g(70); l1.connect(l1g); l1g.connect(lp.frequency);
    const l2 = osc('sine', 0.071), l2g = g(0.12); l2.connect(l2g); l2g.connect(this.droneG.gain);
    // tension layer: a bare fifth with slow tremolo
    const tl = ctx.createBiquadFilter(); tl.type = 'bandpass'; tl.frequency.value = 1200; tl.Q.value = 0.7; const trem = g(0.6); tl.connect(trem); trem.connect(this.tenseG);
    for (const [f, det] of [[440, -5], [440, 6], [587.33, 4], [293.66, -3]]) { const a1 = g(0.25); osc('sawtooth', f, det).connect(a1); a1.connect(tl); }
    const l3 = osc('sine', 5.3), l3g = g(0.3); l3.connect(l3g); l3g.connect(trem.gain);
    this.apply(0.001);
  }
  stop() { const t = this.E.now() + 0.1; for (const n of this.nodes) { try { n.stop(t); } catch { /* done */ } } this.nodes.length = 0; this.started = false; }

  setIntensity(v, immediate) { this.target = clamp(v, 0, 1); if (immediate) { this.intensity = this.target; if (this.started) this.apply(0.001); } }
  // Layer gains for the current intensity.
  apply(tc = 0.4) {
    const I = this.intensity, t = this.E.now(), s = (p, v) => p.setTargetAtTime(v, t, tc);
    s(this.out.gain, 0.4 + 0.25 * I);
    s(this.droneG.gain, 0.5 + 0.15 * I); s(this.pulseG.gain, 0.55 + 0.25 * I);
    s(this.percG.gain, 0.75 * smooth(0.18, 0.55, I)); s(this.ostG.gain, 0.5 * smooth(0.38, 0.8, I));
    s(this.ostLP.frequency, 500 + 3600 * I * I); s(this.tenseG.gain, 0.1 * smooth(0.7, 1, I));
  }
  tick(dt) {
    if (!this.started) return;
    const d = this.target - this.intensity;
    if (d === 0) return;
    const stepMax = dt * 0.35; // a full swing takes about three seconds
    this.intensity += Math.abs(d) <= stepMax ? d : Math.sign(d) * stepMax;
    this.apply(0.15);
  }

  _hit(buf, dest, t, gain, rate = 1) {
    const ctx = this.E.ctx, s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate;
    const g = ctx.createGain(); g.gain.value = gain; s.connect(g); g.connect(dest); s.start(t);
  }
  _pad(t, semi, len) {
    const ctx = this.E.ctx, f = 146.83 * Math.pow(2, semi / 12), g = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + len * 0.4); g.gain.linearRampToValueAtTime(0, t + len);
    for (const det of [-4, 5]) { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = det; o.connect(g); o.start(t); o.stop(t + len + 0.05); }
    g.connect(this.padG);
  }
  schedule(horizon) {
    if (!this.started) return;
    const now = this.E.now(), I = this.intensity, B = this.buf;
    let t = this.t0 + this.step * STEP;
    if (t < now - 0.5) { this.step = Math.ceil((now - this.t0) / STEP); t = this.t0 + this.step * STEP; }
    while (t < horizon) {
      const pos = this.step % 16, bar = Math.floor(this.step / 16);
      if (PULSE[pos]) this._hit(B.pulse, this.pulseG, t, PULSE[pos]);
      if (I > 0.18) {
        if (pos === 0 || pos === 8 || (pos === 10 && I > 0.7) || (pos === 14 && bar % 2 === 1 && I > 0.5)) this._hit(B.kick, this.percG, t, pos === 0 ? 1 : 0.85);
        if (I > 0.55 && (pos === 4 || pos === 12)) this._hit(B.snare, this.percG, t, 0.55 + 0.25 * I);
        if (I > 0.3 && (pos % 2 === 0 || I > 0.6)) this._hit(B.hat, this.percG, t, (pos % 4 === 2 ? 0.5 : 0.25) * (0.6 + 0.4 * this.rng()), 1 + 0.04 * this.rng.bi());
      }
      if (I > 0.38) {
        const semi = OST[bar % 4][pos];
        this._hit(B.pluck, this.ostG, t, pos % 4 === 0 ? 1 : 0.7, Math.pow(2, semi / 12));
      }
      if (pos === 0 && bar % 4 === (I > 0.5 ? 1 : 2)) this._pad(t, this.rng.pick(PAD), STEP * 16 * 2.6);
      this.step++; t = this.t0 + this.step * STEP;
    }
  }
}
