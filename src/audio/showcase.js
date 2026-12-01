// Audio showcase: a dark panel over the canvas listing every sound with its measured numbers,
// a waveform and a spectrogram, plus keyboard triggers for a human with speakers.
//   window.__audioSelfTest() -> Promise<rows>   renders everything offline, measures it, fills the table.
import { create } from './index.js';
import { ONESHOT_NAMES } from './oneshots.js';
import { LOOP_NAMES } from './loops.js';
import { runSelfTest, drawWave, drawSpec } from './analysis.js';

const KEYS = '1234567890qwertyuiopasdfghjklzxcvbnm';

export async function showcase(G) {
  const audio = await create(G);
  G.audio = audio; audio.setListener(G.camera);

  const keyOf = new Map(), actionOf = new Map();
  [...ONESHOT_NAMES, ...LOOP_NAMES].forEach((n, i) => { if (i < KEYS.length) { keyOf.set(n, KEYS[i]); actionOf.set(KEYS[i], n); } });

  const root = document.createElement('div'); root.id = 'audio-showcase';
  root.innerHTML = `<style>
    #audio-showcase { position: fixed; inset: 0; z-index: 40; background: #090b0f; color: #d9d6cf; font: 11px/1.2 ui-monospace, Menlo, monospace; padding: 10px 14px; box-sizing: border-box; overflow: hidden; }
    #audio-showcase h2 { margin: 0 0 2px; font-size: 14px; letter-spacing: .12em; color: #ff9a3d; }
    #audio-showcase .sub { opacity: .7; margin-bottom: 6px; white-space: nowrap; overflow: hidden; }
    #audio-showcase .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 0 18px; }
    #audio-showcase .row { display: grid; grid-template-columns: 16px 150px 40px 42px 46px 46px 124px 124px 1fr; gap: 0 6px; align-items: center; height: 39px; border-bottom: 1px solid #1a1d24; }
    #audio-showcase .row.head { height: 18px; opacity: .55; text-transform: uppercase; font-size: 9px; letter-spacing: .06em; }
    #audio-showcase .k { color: #ff9a3d; text-align: center; border: 1px solid #3a3020; border-radius: 3px; }
    #audio-showcase .num { text-align: right; }
    #audio-showcase canvas { width: 124px; height: 34px; display: block; background: #0c0e12; }
    #audio-showcase .note { font-size: 10px; line-height: 1.15; max-height: 36px; overflow: hidden; opacity: .85; }
    #audio-showcase .ok { color: #7bd88f; } #audio-showcase .bad { color: #ff6b5e; } #audio-showcase .live { color: #ffd166; }
  </style>
  <h2>RUNOFF AUDIO &mdash; every sound is synthesised in code</h2>
  <div class="sub" id="as-sub">keys trigger one-shots and toggle loops &middot; [ ] engine / tyre rate &middot; - = music intensity &middot; space runs the self-test &middot; <span id="as-state">audio locked: press any key</span></div>
  <div class="cols"><div id="as-c0"></div><div id="as-c1"></div></div>`;
  document.body.appendChild(root);
  const head = `<div class="row head"><div></div><div>sound</div><div class="num">len s</div><div class="num">peak</div><div class="num">rms dB</div><div class="num">cent Hz</div><div>waveform</div><div>spectrogram 40 Hz-20 k</div><div>measured</div></div>`;
  const c0 = root.querySelector('#as-c0'), c1 = root.querySelector('#as-c1'); c0.innerHTML = head; c1.innerHTML = head;
  const stateEl = root.querySelector('#as-state');

  // Placeholder rows so a human sees the key map before any test has run.
  const rows = [];
  function addRow(label, key) {
    const el = document.createElement('div'); el.className = 'row';
    el.innerHTML = `<div class="${key ? 'k' : ''}">${key || ''}</div><div class="name">${label}</div><div class="num len">-</div><div class="num peak">-</div><div class="num rms">-</div><div class="num cent">-</div><canvas class="w" width="248" height="68"></canvas><canvas class="s" width="124" height="34"></canvas><div class="note"></div>`;
    rows.push({ label, el });
    return el;
  }
  function layout() { const half = Math.ceil(rows.length / 2); rows.forEach((r, i) => (i < half ? c0 : c1).appendChild(r.el)); }
  for (const n of ONESHOT_NAMES) addRow(n, keyOf.get(n));
  for (const n of LOOP_NAMES) addRow(n, keyOf.get(n));
  layout();

  window.__audioSelfTest = async () => {
    for (const r of rows) r.el.remove(); rows.length = 0;
    const t0 = performance.now(); let n = 0, bad = 0;
    const report = await runSelfTest((row, mono, t) => {
      const el = addRow(row.label, t.playOpts || row.label.includes('#') ? '' : keyOf.get(t.name));
      el.querySelector('.len').textContent = row.len.toFixed(2);
      el.querySelector('.peak').textContent = row.peak.toFixed(3);
      el.querySelector('.rms').textContent = row.rmsDb.toFixed(1);
      el.querySelector('.cent').textContent = row.centroid;
      drawWave(el.querySelector('.w'), mono); drawSpec(el.querySelector('.s'), mono);
      const note = el.querySelector('.note');
      note.innerHTML = `<span class="${row.ok ? 'ok' : 'bad'}">${row.ok ? 'OK' : 'FAIL: ' + row.why.join('; ')}</span> ${row.note}`;
      n++; if (!row.ok) bad++;
    });
    layout();
    stateEl.innerHTML = `self-test: <span class="${bad ? 'bad' : 'ok'}">${n - bad} / ${n} pass</span>, no NaN: ${report.every((r) => !r.nan)}, no clipping: ${report.every((r) => !r.clipped)}, ${((performance.now() - t0) / 1000).toFixed(1)} s, 48 kHz offline through the full mixer`;
    window.__audioReport = report;
    return report;
  };

  // Large plots of a few sounds, for close inspection: __audioDetail(['pistol_shot@0-0.15', 'engine rate 0.5@1-1.2'])
  // (label of a self-test row, optionally @from-to in seconds).
  window.__audioDetail = async (specs) => {
    const want = specs.map((s) => { const [label, range] = s.split('@'); const [a, b] = range ? range.split('-').map(Number) : [0, 0]; return { label, a, b }; });
    const data = new Map();
    await runSelfTest((row, mono) => data.set(row.label, { row, mono }), want.map((w) => w.label));
    root.querySelector('.cols').style.display = 'none';
    let host = root.querySelector('#as-detail'); if (!host) { host = document.createElement('div'); host.id = 'as-detail'; root.appendChild(host); }
    host.innerHTML = '';
    const hEach = Math.floor(980 / want.length) - 26;
    for (const w of want) {
      const d = data.get(w.label); if (!d) continue;
      const x = w.b ? d.mono.subarray(Math.round(w.a * 48000), Math.round(w.b * 48000)) : d.mono, dur = x.length / 48000;
      const box = document.createElement('div');
      box.innerHTML = `<div style="margin:4px 0 2px;color:#ff9a3d">${w.label} ${w.b ? `(${w.a}-${w.b} s)` : ''} &middot; ${dur.toFixed(3)} s shown &middot; peak ${d.row.peak} &middot; rms ${d.row.rmsDb} dB &middot; centroid ${d.row.centroid} Hz &middot; ${d.row.note} &middot; spectrogram: 40 Hz (bottom) to 20 kHz (top), log, 70 dB</div>`;
      const wv = document.createElement('canvas'); wv.width = 1880; wv.height = Math.round(hEach * 0.38); wv.style.cssText = `width:1880px;height:${wv.height}px;display:block`;
      const sp = document.createElement('canvas'); sp.width = 1880; sp.height = Math.round(hEach * 0.62); sp.style.cssText = `width:1880px;height:${sp.height}px;display:block;margin-top:2px`;
      box.appendChild(wv); box.appendChild(sp); host.appendChild(box);
      drawWave(wv, x); drawSpec(sp, x, dur < 0.4 ? 256 : dur < 2 ? 1024 : 4096);
      // frequency grid lines at 100 Hz, 1 kHz, 10 kHz
      const g = sp.getContext('2d'); g.strokeStyle = 'rgba(255,255,255,.25)'; g.fillStyle = 'rgba(255,255,255,.7)'; g.font = '10px monospace';
      for (const f of [100, 300, 1000, 3000, 10000]) { const y = sp.height * (1 - Math.log(f / 40) / Math.log(500)); g.beginPath(); g.moveTo(0, y); g.lineTo(1880, y); g.stroke(); g.fillText(f >= 1000 ? f / 1000 + 'k' : String(f), 2, y - 2); }
    }
    return [...data.values()].map((d) => d.row);
  };

  // ---- keyboard triggers ---------------------------------------------------------------------
  const live = new Map(); let rate = 0.3, intensity = 0;
  const mark = (name, on) => { const r = rows.find((x) => x.label === name || x.label.startsWith(name + ' ')); if (r) r.el.querySelector('.name').classList.toggle('live', on); };
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    audio.unlock();
    const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); window.__audioSelfTest(); return; }
    if (k === '[' || k === ']') { rate = Math.max(0, Math.min(1, rate + (k === ']' ? 0.1 : -0.1))); for (const n of ['engine', 'tires_wet']) if (live.has(n)) live.get(n).setRate(rate); }
    else if (k === '-' || k === '=') { intensity = Math.max(0, Math.min(1, intensity + (k === '=' ? 0.2 : -0.2))); audio.setIntensity(intensity); }
    else {
      const name = actionOf.get(k); if (!name) return;
      if (ONESHOT_NAMES.includes(name)) setTimeout(() => audio.play(name), audio.unlocked ? 0 : 150);
      else if (live.has(name)) { live.get(name).stop(); live.delete(name); mark(name, false); }
      else { const h = audio.loop(name, { gain: 1 }); if (name === 'engine' || name === 'tires_wet') h.setRate(rate); live.set(name, h); mark(name, true); }
    }
    stateEl.textContent = `audio ${audio.unlocked ? 'running' : 'starting'} · engine rate ${rate.toFixed(1)} · music intensity ${intensity.toFixed(1)} · loops on: ${[...live.keys()].join(', ') || 'none'}`;
  });

  if (G.params.autotest) window.__audioSelfTest();
  return { cam: [0, 1.7, 6], target: [0, 1.5, 0], fov: 45, update(dt) { audio.update(dt); } };
}
