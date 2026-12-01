// The weapon wheel. Hold Q: the world slows to a fifth of its speed, dims to half and goes soft, eight flat plates in
// an octagon come up round the middle of the screen, the mouse picks one by direction, letting go of Q equips it.
// Number keys 1 to 8 equip directly and the mouse wheel steps through them. On foot only.
// RUNOFF's own design: an octagon of plain trapezoid plates (a storm-drain cover, more or less), each with a
// silhouette drawn from that weapon's own model; the one picked gets an amber rim and slides out a little, and its
// name and ammunition are in the middle. Sizes are fractions of the screen's height (1em of the HUD is 1%): the ring
// is 56 across and 10.9 thick, as on the proportion sheet in tools/weapons.mjs.
import { keyOf, keysOf, held } from './bindings.js';
export const WHEEL_KEY = keyOf('wheel');
const SLOTS = keysOf('slot');
const CSS = `
#hud #h-wheel { left: 50%; top: 50%; width: 65em; height: 65em; transform: translate(-50%, -50%) scale(.9); opacity: 0; visibility: hidden; pointer-events: none;
  transition: opacity .12s ease-in, transform .14s ease-in, visibility 0s .14s; }
#hud #h-wheel.open { opacity: 1; visibility: visible; transform: translate(-50%, -50%) scale(1); transition: opacity .16s ease-out, transform .24s cubic-bezier(.2,.9,.25,1), visibility 0s; }
#h-wheel svg { width: 100%; height: 100%; overflow: visible; filter: drop-shadow(0 .3em 1.2em rgba(0,0,0,.5)); }
#h-wheel text { text-anchor: middle; font-weight: 700; }
#h-wheel .seg .pl { fill: rgba(8,10,14,.7); stroke: rgba(244,241,234,.26); stroke-width: 1.4; transition: fill .1s; }
#h-wheel .seg .rim { fill: none; stroke: #ffb056; stroke-width: 7; stroke-linecap: butt; opacity: 0; transition: opacity .1s; }
#h-wheel .seg image { opacity: .72; transition: opacity .1s; }
#h-wheel .seg .cnt { font-size: 15px; fill: rgba(244,241,234,.74); letter-spacing: .05em; }
#h-wheel .seg .key { font-size: 15px; fill: rgba(255,176,86,.86); }
#h-wheel .seg { transition: transform .1s cubic-bezier(.2,.9,.25,1); }
#h-wheel .seg.on .pl { fill: rgba(52,38,20,.86); stroke: rgba(255,176,86,.75); }
#h-wheel .seg.on .rim, #h-wheel .seg.on image { opacity: 1; }
#h-wheel .seg.on .cnt { fill: #f4f1ea; }
#h-wheel .seg.empty image { opacity: .3; }
#h-wheel .hub { fill: rgba(8,10,14,.6); stroke: rgba(244,241,234,.2); stroke-width: 1.2; }
#h-wheel .pip { fill: #ffb056; }
#h-wheel .c-lbl { fill: #ffb056; font-size: 15px; letter-spacing: .24em; }
#h-wheel .c-name { fill: #f4f1ea; font-size: 27px; letter-spacing: .05em; }
#h-wheel .c-ammo { fill: #f4f1ea; font-size: 32px; letter-spacing: .03em; }
#h-wheel .c-ammo tspan { font-size: 19px; fill: rgba(244,241,234,.62); font-weight: 600; }
#h-wheel .c-hint { fill: rgba(244,241,234,.5); font-size: 13px; letter-spacing: .24em; }
`;
// in the wheel's own units: the picture is 600 across, the ring runs from R0 to R1
const N = 8, STEP = Math.PI * 2 / N, R0 = 164, R1 = 268, GAP = 0.034, ICON_R = 214, ICON_W = 136, DEAD = 34, MAXV = 130, SLOW = 0.2;
const DIM = 'saturate(.35) brightness(.5) blur(2px)';   // what the picture behind it becomes

// A silhouette from a model's side-on outline (flat [u, v, ...] triangles): every triangle wound the same way,
// then filled as one shape.
function drawIcon(tris) {
  const cv = document.createElement('canvas'); cv.width = 432; cv.height = 216;
  if (!tris || tris.length < 6) return null;
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (let i = 0; i < tris.length; i += 2) { u0 = Math.min(u0, tris[i]); u1 = Math.max(u1, tris[i]); v0 = Math.min(v0, tris[i + 1]); v1 = Math.max(v1, tris[i + 1]); }
  const s = Math.min(396 / (u1 - u0 || 1), 186 / (v1 - v0 || 1)), ox = 216 - (u0 + u1) / 2 * s, oy = 108 + (v0 + v1) / 2 * s;
  const g = cv.getContext('2d'); g.fillStyle = g.strokeStyle = '#f4f1ea'; g.lineWidth = 1.8; g.lineJoin = 'round'; g.beginPath();
  for (let i = 0; i + 5 < tris.length; i += 6) {
    const ax = ox + tris[i] * s, ay = oy - tris[i + 1] * s, bx = ox + tris[i + 2] * s, by = oy - tris[i + 3] * s, cx = ox + tris[i + 4] * s, cy = oy - tris[i + 5] * s;
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(area) < 0.04) continue;
    g.moveTo(ax, ay); if (area > 0) { g.lineTo(bx, by); g.lineTo(cx, cy); } else { g.lineTo(cx, cy); g.lineTo(bx, by); } g.closePath();
  }
  g.fill('nonzero'); g.stroke();
  return cv.toDataURL('image/png');
}

export function makeWheel(G, world) {
  const round = !!G.level.brand;
  const W = world.player.weapons, list = W.list, pl = world.player;
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const root = document.createElement('div'); root.className = 'h'; root.id = 'h-wheel'; G.hud.appendChild(root);
  const pt = (r, a) => [(Math.sin(a) * r).toFixed(1), (-Math.cos(a) * r).toFixed(1)];   // a = 0 is straight up, clockwise
  const icons = list.map((w) => { try { return drawIcon(G.characters.weaponOutline?.(w.id)); } catch { return null; } });
  let svg = `<svg viewBox="-300 -300 600 600"><polygon class="hub" points="${Array.from({ length: N }, (_, i) => pt(R0 - 10, (i + 0.5) * STEP).join(',')).join(' ')}"/>`;
  list.forEach((w, i) => {
    // the picture sits in the middle of the plate (a little inward on the side plates, which are narrow that way);
    // the slot number and the rounds loaded are in the two inner corners
    const a = i * STEP, a0 = a - STEP / 2 + GAP, a1 = a + STEP / 2 - GAP, c = pt(ICON_R - 10 * Math.abs(Math.sin(a)), a), tx = Math.cos(a) * 40, ty = Math.sin(a) * 40, m = pt(R0 + 15, a), n = [m[0] - tx, m[1] - ty], q = [+m[0] + tx, +m[1] + ty], iw = ICON_W - 22 * Math.abs(Math.sin(a)) ** 4;
    const outer = round ? `A ${R1},${R1} 0 0 1 ${pt(R1,a1)}` : `L${pt(R1,a1)}`;
    const inner = round ? `A ${R0},${R0} 0 0 0 ${pt(R0,a0)}` : '';
    const rim = round ? `A ${R1+2},${R1+2} 0 0 1 ${pt(R1+2,a1)}` : `L${pt(R1+2,a1)}`;
    svg += `<g class="seg" data-slot="${i + 1}" data-id="${w.id}"><path class="pl" d="M${pt(R0, a0)} L${pt(R1, a0)} ${outer} L${pt(R0, a1)} ${inner} Z"/><path class="rim" d="M${pt(R1 + 2, a0)} ${rim}"/>` +
      (icons[i] ? `<image href="${icons[i]}" x="${(c[0] - iw / 2).toFixed(1)}" y="${(c[1] - iw / 4).toFixed(1)}" width="${iw.toFixed(1)}" height="${(iw / 2).toFixed(1)}"/>` : `<text class="cnt" x="${c[0]}" y="${+c[1] + 5}">${w.name}</text>`) +
      `<text class="key" x="${n[0]}" y="${+n[1] + 5}">${i + 1}</text><text class="cnt n" x="${q[0]}" y="${+q[1] + 5}"></text></g>`;
  });
  svg += `<polygon class="pip" points="0,-9 8,6 -8,6"/><text class="c-lbl" y="-52"></text><text class="c-name" y="-14"></text><text class="c-ammo" y="30"></text><text class="c-hint" y="68">RELEASE Q</text></svg>`;
  root.innerHTML = svg;
  const segs = [...root.querySelectorAll('.seg')], cnts = segs.map((s) => s.querySelector('.cnt.n')), pip = root.querySelector('.pip');
  const hint = root.querySelector('.c-hint'), cName = root.querySelector('.c-name'), cAmmo = root.querySelector('.c-ammo'), cLbl = root.querySelector('.c-lbl');
  const canvas = G.renderer?.domElement || document.getElementById('game');
  canvas.style.transition = 'filter .18s ease-out';

  const api = {
    open: false, sel: 0, vx: 0, vy: 0, el: root, key: WHEEL_KEY,
    slotFor(dx, dy) { return ((Math.round(Math.atan2(dx, -dy) / STEP) % N) + N) % N; },   // which panel a mouse direction points at
    update(realDt) {
      const I = G.input, canUse = pl.mode === 'foot' && pl.alive && pl.enabled && world.mission.live && !pl.xfer;
      const want = canUse && held(I, 'wheel');
      if (want && !api.open) { hint.textContent = I.usingPhone ? 'LET GO TO EQUIP' : I.usingPad ? 'RELEASE LB' : 'RELEASE ' + WHEEL_KEY.replace(/^Key/, ''); api.open = true; api.sel = list.indexOf(W.cur); api.vx = api.vy = 0; root.classList.add('open'); canvas.style.filter = DIM; W.scoped = false; if (round) G.audio?.wheel?.(true); paint(true); }
      else if (!want && api.open) { api.open = false; root.classList.remove('open'); canvas.style.filter = ''; if (round) G.audio?.wheel?.(false); if (canUse) W.equip(list[api.sel].id); }
      if (api.open) {
        // the right stick points straight at a panel (pushed past half way; letting it spring back keeps the choice);
        // otherwise the mouse's movement adds up
        if (I.pad?.rmag > 0.5) { api.vx = I.pad.rx / I.pad.rmag * MAXV; api.vy = I.pad.ry / I.pad.rmag * MAXV; }
        else if (!I.pad?.rmag) { api.vx += I.mouse.dx; api.vy += I.mouse.dy; }
        const len = Math.hypot(api.vx, api.vy); if (len > MAXV) { api.vx *= MAXV / len; api.vy *= MAXV / len; }
        const before = api.sel;
        if (len > DEAD) api.sel = api.slotFor(api.vx, api.vy);
        for (let k = 0; k < N; k++) if (I.pressed(SLOTS[k])) { api.sel = k; api.vx = api.vy = 0; }
        if (I.mouse.wheel) { api.sel = (api.sel + Math.sign(I.mouse.wheel) + N) % N; api.vx = api.vy = 0; }
        if (round && api.sel !== before) G.audio?.ui?.('wheelTick');
        paint(api.sel !== before);
      } else if (canUse) {
        for (let k = 0; k < N; k++) if (I.pressed(SLOTS[k])) W.equip(list[k].id);
        if (I.mouse.wheel) W.cycle(Math.sign(I.mouse.wheel));
        if (I.padHit?.('Right')) W.cycle(1); else if (I.padHit?.('Left')) W.cycle(-1);   // (the D-pad: next or previous weapon)
      }
      // the world runs at a fifth of its speed while the wheel is up
      const target = api.open ? SLOW : 1;
      if (!world.downed?.active) G.timeScale = Math.abs(G.timeScale - target) < 0.02 ? target : G.timeScale + (target - G.timeScale) * (1 - Math.exp(-realDt * 22));
    },
  };
  let shown = -1;
  function paint(changed) {
    if (shown !== api.sel || changed) {
      shown = api.sel;
      segs.forEach((s, i) => {
        const on = i === api.sel, a = i * STEP, w = list[i];
        s.classList.toggle('on', on);
        s.style.transform = on && !round ? `translate(${(Math.sin(a) * 9).toFixed(1)}px, ${(-Math.cos(a) * 9).toFixed(1)}px)` : '';
        cnts[i].textContent = W.ammoText(w)[0];
      });
      const w = list[api.sel], [loaded, reserve] = W.ammoText(w);
      cLbl.textContent = `SLOT ${api.sel + 1}`;
      cName.textContent = round ? w.name : w.name.toUpperCase();
      if (w.kind === 'gun') cAmmo.innerHTML = `${loaded}<tspan dx="7"> ${reserve}</tspan>`; else cAmmo.textContent = w.kind === 'thrown' ? `× ${loaded}` : '—';
    }
    const len = Math.hypot(api.vx, api.vy), a = len > 4 ? Math.atan2(api.vx, -api.vy) : api.sel * STEP;
    pip.setAttribute('transform', `rotate(${(a * 180 / Math.PI).toFixed(1)}) translate(0 ${-(R0 - 30)})`);
  }
  api.icons = Object.fromEntries(list.map((w, i) => [w.id, icons[i]]));   // (the HUD shows the same outline beside the ammunition)
  paint(true);
  return api;
}
