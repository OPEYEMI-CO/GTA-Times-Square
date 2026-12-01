// Keyboard, mouse and a game controller, plus a virtual layer the automated playthrough drives.
// Read with: input.down('KeyW'), input.pressed('KeyF') (true only on the frame it went down),
// input.mouse.dx / dy (look delta this frame, pixels), input.mouseDown(0 | 2), input.mousePressed(0).
// 'Mouse0' and 'Mouse2' also work as codes in down() / pressed(), so the bindings table can name them like keys.
//
// Controller (an Xbox controller or any pad the browser reports with the standard layout): read with
// input.padDown('A'), input.padHit('A') (the frame it went down) and input.pad (the analog values, dead zone removed:
// lx, ly, rx, ry from -1 to 1 with up negative, lt and rt from 0 to 1). The right stick also turns the view: its
// movement is added to input.mouse.dx / dy, so everything that reads the mouse to look reads the stick too.
// Button names: A B X Y LB RB LT RT Back Start L3 R3 Up Down Left Right (the D-pad), plus LStick and RStick, which
// count as down while that stick is pushed past half way. input.usingPad says whether the controller was the last
// thing touched, so prompts can show its buttons. The browser only reports a controller after one of its buttons is
// pressed with the page open.
//
// The phone (src/phone/link.js, the page in phone/) is a controller too. Its sticks, triggers and buttons arrive over
// the network and are merged in here under the same names, so everything that reads a controller reads the phone:
// input.remote.set({ lx, ly, rx, ry, lt, rt, held, wheel }), .press(name) for a tap, .look(dx, dy) for a swipe (mouse
// pixels), .key(code) for one key press. input.pad.wheel is the phone's tilt steering (-1 full left .. 1 full right, null
// when it is not steering by tilt); input.pad.phone says the phone is connected; input.usingPhone says it was the last
// thing touched. A physical controller in use this frame wins the sticks and triggers; buttons from both count.
const PAD_BUTTONS = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Back', 'Start', 'L3', 'R3', 'Up', 'Down', 'Left', 'Right'];
// Tuning (stated here so it can be changed in one place; ?padlook=1.3 scales the look speed for a session):
//   DEAD    stick dead zone (radial), as a share of full tilt; the rest is rescaled to 0..1
//   TRIG    trigger dead zone; TRIG_ON how far a trigger goes in before it counts as a button press
//   LOOK    view turn at full tilt, in mouse pixels a second (on foot 0.0024 rad a pixel: about 2.4 rad/s across,
//           1.6 rad/s up and down); EXPO bends the response so small tilts aim finely
const PAD = { DEAD: 0.16, TRIG: 0.06, TRIG_ON: 0.3, LOOK: 1000, LOOK_Y: 0.68, EXPO: 1.8 };
// The phone:
//   STALE     no packet for this long (ms) and everything it held is let go (the phone sends at least every 100 ms)
//   SPREAD    a swipe's movement is paid out evenly over this many packet intervals (the interval is measured as
//             packets arrive, 8 to 50 ms) instead of all in the frame its packet lands in. Packets and frames are not
//             in step: a phone that reports 30 moves a second gives every other frame nothing, and the view turns,
//             stops, turns. Measured with tools/phone.mjs on a steady swipe: paid out in its own frame, half of all
//             frames had no turn at all. The cost is half an interval of delay on average.
const REMOTE = { STALE: 450, SPREAD: 1 };

export function makeInput(canvas, opts = {}) {
  const keys = new Set(), pressed = new Set();
  const buttons = new Set(), bPressed = new Set();
  const virt = { keys: new Set(), buttons: new Set(), dx: 0, dy: 0, wheel: 0 };
  const mouse = { dx: 0, dy: 0, wheel: 0, locked: false };   // wheel: notches this frame, + = scrolled down
  const pad = { connected: false, id: '', lx: 0, ly: 0, rx: 0, ry: 0, lt: 0, rt: 0, lmag: 0, rmag: 0, phone: false, wheel: null };
  const remote = { at: -1e9, lx: 0, ly: 0, rx: 0, ry: 0, lt: 0, rt: 0, wheel: null, held: new Set(), taps: new Map(), look: [], lookAt: -1e9, lookGap: 17, used: false };
  const padHeld = new Set(), padPrev = new Set(), padHitSet = new Set();
  const lookScale = Number.isFinite(+opts.padLook) && +opts.padLook > 0 ? +opts.padLook : 1;
  // (?phonespread=2 pays the phone's swipes out over two packet intervals, 0 pays each packet out in its own frame)
  const lookSpread = opts.phoneSpread !== undefined && Number.isFinite(+opts.phoneSpread) && +opts.phoneSpread >= 0 ? +opts.phoneSpread : REMOTE.SPREAD;
  let accX = 0, accY = 0, accW = 0, source = 'keys';   // source: what was touched last ('keys', 'pad' or 'phone')

  const kd = (e) => { source = 'keys'; if (e.repeat) return; keys.add(e.code); pressed.add(e.code); if (['Space', 'Tab'].includes(e.code)) e.preventDefault(); };
  const ku = (e) => keys.delete(e.code);
  window.addEventListener('keydown', kd);
  window.addEventListener('keyup', ku);
  window.addEventListener('blur', () => { keys.clear(); buttons.clear(); });
  canvas.addEventListener('mousedown', (e) => { source = 'keys'; buttons.add(e.button); bPressed.add(e.button); });
  window.addEventListener('mouseup', (e) => buttons.delete(e.button));
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('wheel', (e) => { if (mouse.locked) accW += Math.sign(e.deltaY); }, { passive: true });
  window.addEventListener('mousemove', (e) => { if (mouse.locked) { accX += e.movementX; accY += e.movementY; if (Math.abs(e.movementX) + Math.abs(e.movementY) > 2) source = 'keys'; } });
  document.addEventListener('pointerlockchange', () => { mouse.locked = document.pointerLockElement === canvas; });

  // a stick with the dead zone taken out: the direction kept, the length rescaled so it starts from 0 at the zone's edge
  const stick = (x, y) => {
    const m = Math.hypot(x, y); if (m <= PAD.DEAD) return [0, 0, 0];
    const k = Math.min(1, (m - PAD.DEAD) / (1 - PAD.DEAD)); return [x / m * k, y / m * k, k];
  };
  const trig = (v) => (v <= PAD.TRIG ? 0 : Math.min(1, (v - PAD.TRIG) / (1 - PAD.TRIG)));
  function pollPad(dt) {
    padPrev.clear(); for (const b of padHeld) padPrev.add(b);
    padHeld.clear(); padHitSet.clear();
    let gp = null;
    try { const list = navigator.getGamepads ? navigator.getGamepads() : []; for (const g of list) if (g && g.connected && (!gp || (g.mapping === 'standard' && gp.mapping !== 'standard'))) gp = g; } catch { gp = null; }
    pad.connected = !!gp; pad.id = gp ? gp.id : '';
    pad.lx = pad.ly = pad.rx = pad.ry = pad.lt = pad.rt = pad.lmag = pad.rmag = 0; pad.wheel = null;
    if (gp) {
      const ax = gp.axes, bt = gp.buttons, val = (i) => (bt[i] ? (typeof bt[i] === 'object' ? bt[i].value || (bt[i].pressed ? 1 : 0) : +bt[i]) : 0);
      [pad.lx, pad.ly, pad.lmag] = stick(ax[0] || 0, ax[1] || 0);
      [pad.rx, pad.ry, pad.rmag] = stick(ax[2] || 0, ax[3] || 0);
      pad.lt = trig(val(6)); pad.rt = trig(val(7));
      PAD_BUTTONS.forEach((name, i) => {
        const on = name === 'LT' ? pad.lt >= PAD.TRIG_ON : name === 'RT' ? pad.rt >= PAD.TRIG_ON : val(i) > 0.5;
        if (on) padHeld.add(name);
      });
      if (padHeld.size || pad.lmag || pad.rmag || pad.lt || pad.rt) source = 'pad';
    }
    // the phone: live while its packets keep coming. Its sticks and triggers stand in when the controller's are at rest
    // (its dead zones are taken out on the phone); its buttons are added to the controller's.
    pad.phone = performance.now() - remote.at < REMOTE.STALE;
    if (!pad.phone && remote.used) { remote.held.clear(); remote.taps.clear(); remote.lx = remote.ly = remote.rx = remote.ry = remote.lt = remote.rt = 0; remote.look.length = 0; remote.wheel = null; remote.used = false; }
    if (pad.phone) {
      const idle = !(padHeld.size || pad.lmag || pad.rmag || pad.lt || pad.rt);
      let touched = remote.held.size > 0 || remote.taps.size > 0;
      if (idle) {
        pad.lx = remote.lx; pad.ly = remote.ly; pad.lmag = Math.min(1, Math.hypot(remote.lx, remote.ly));
        pad.rx = remote.rx; pad.ry = remote.ry; pad.rmag = Math.min(1, Math.hypot(remote.rx, remote.ry));
        pad.lt = remote.lt; pad.rt = remote.rt; pad.wheel = remote.wheel;
        if (pad.lt >= PAD.TRIG_ON) padHeld.add('LT'); if (pad.rt >= PAD.TRIG_ON) padHeld.add('RT');
        if (pad.lmag || pad.rmag || pad.lt || pad.rt || Math.abs(pad.wheel || 0) > 0.05) touched = true;
      }
      for (const b of remote.held) padHeld.add(b);
      // a tap counts as held for one frame; a second tap of the same button waits a frame so it is seen as a new press
      for (const [b, n] of remote.taps) { if (padPrev.has(b)) continue; padHeld.add(b); if (n > 1) remote.taps.set(b, n - 1); else remote.taps.delete(b); }
      // a swipe: each packet's movement at its own even rate until it is used up (SPREAD above)
      for (let i = remote.look.length - 1; i >= 0; i--) {
        const q = remote.look[i], sx = Math.abs(q.vx * dt) >= Math.abs(q.x) ? q.x : q.vx * dt, sy = Math.abs(q.vy * dt) >= Math.abs(q.y) ? q.y : q.vy * dt;
        accX += sx; accY += sy; q.x -= sx; q.y -= sy; touched = true;
        if (!q.x && !q.y) remote.look.splice(i, 1);
      }
      if (touched) source = 'phone';
    }
    if (pad.lmag > 0.5) padHeld.add('LStick');
    if (pad.rmag > 0.5) padHeld.add('RStick');
    for (const b of padHeld) if (!padPrev.has(b)) padHitSet.add(b);
    // the right stick turns the view like the mouse: pixels this frame, curved so a small tilt aims finely
    if (pad.rmag) {
      const k = Math.pow(pad.rmag, PAD.EXPO) / pad.rmag * PAD.LOOK * lookScale * dt;
      accX += pad.rx * k; accY += pad.ry * k * PAD.LOOK_Y;
    }
  }

  const isMouse = (code) => code === 'Mouse0' || code === 'Mouse2';
  return {
    mouse, pad,
    get usingPad() { return source !== 'keys'; },   // (a controller or the phone: prompts show a button, not a key)
    get usingPhone() { return source === 'phone'; },
    // The phone's side of the input (src/phone/link.js calls these as packets arrive).
    remote: {
      set(s) { remote.at = performance.now(); remote.used = true; remote.lx = +s.lx || 0; remote.ly = +s.ly || 0; remote.rx = +s.rx || 0; remote.ry = +s.ry || 0; remote.lt = +s.lt || 0; remote.rt = +s.rt || 0; remote.wheel = typeof s.wheel === 'number' ? Math.max(-1, Math.min(1, s.wheel)) : null; remote.held.clear(); for (const b of s.held || []) remote.held.add(b); },
      press(name) { remote.taps.set(name, (remote.taps.get(name) || 0) + 1); },
      look(dx, dy) {
        // the time since the last swipe packet, averaged, is how long this one is spread over
        const now = performance.now(), gap = now - remote.lookAt; remote.lookAt = now;
        if (gap > 4 && gap < 80) remote.lookGap += (gap - remote.lookGap) * 0.15;
        const T = Math.max(8, Math.min(50, remote.lookGap)) * lookSpread / 1000;
        remote.look.push(T > 0 ? { x: dx, y: dy, vx: dx / T, vy: dy / T } : { x: dx, y: dy, vx: dx * 1e6, vy: dy * 1e6 });
      },
      key(code) { pressed.add(code); source = 'phone'; },
      drop() { remote.at = -1e9; },
      get live() { return performance.now() - remote.at < REMOTE.STALE; },
    },
    down: (code) => (isMouse(code) ? buttons.has(+code[5]) || virt.buttons.has(+code[5]) : keys.has(code) || virt.keys.has(code)),
    pressed: (code) => (isMouse(code) ? bPressed.has(+code[5]) : pressed.has(code)),
    mouseDown: (b) => buttons.has(b) || virt.buttons.has(b),
    mousePressed: (b) => bPressed.has(b),
    padDown: (name) => padHeld.has(name),
    padHit: (name) => padHitSet.has(name),
    // anything on the controller in use this frame (a stick off centre, a trigger or a button)
    padActive: () => padHeld.size > 0 || pad.lmag > 0 || pad.rmag > 0 || pad.lt > 0 || pad.rt > 0,
    lock() { if (!mouse.locked) canvas.requestPointerLock?.()?.catch?.(() => {}); },
    unlock() { if (mouse.locked) document.exitPointerLock(); },
    // Virtual input for automated play. hold/release persist; tap lasts one frame; look adds a delta.
    virtual: {
      hold(code) { if (!virt.keys.has(code)) pressed.add(code); virt.keys.add(code); },
      release(code) { virt.keys.delete(code); },
      tap(code) { pressed.add(code); },
      holdButton(b) { if (!virt.buttons.has(b)) bPressed.add(b); virt.buttons.add(b); },
      releaseButton(b) { virt.buttons.delete(b); },
      click(b) { bPressed.add(b); },
      look(dx, dy) { virt.dx += dx; virt.dy += dy; },
      wheel(n) { virt.wheel += n; },
      clear() { virt.keys.clear(); virt.buttons.clear(); },
    },
    // dt: the real (unslowed) frame time, for the stick's view turn
    beginFrame(dt = 1 / 60) { pollPad(Math.min(dt, 0.1)); mouse.dx = accX + virt.dx; mouse.dy = accY + virt.dy; mouse.wheel = accW + virt.wheel; accX = accY = accW = 0; virt.dx = virt.dy = virt.wheel = 0; },
    endFrame() { pressed.clear(); bPressed.clear(); },
  };
}
