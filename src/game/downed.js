// What happens when he goes down or is taken in: the DOWN and BOOKED screens.
//
// Health gone: the fall plays, the world eases into slow motion, the colour drains out of the picture toward a warm grey
// with the edges closing in, the world's sound drops away, and DOWN comes down from a rule drawn across the screen.
// Arrested: the same, his hands up, a cold grey, and BOOKED stamped above the rule.
//   free roam   after four seconds the picture goes to black and he is back on his feet at a kerbside release point
//               (the level has no clinic or precinct building, so: the nearest of four defined points that is not
//               right where it happened for DOWN, the farthest for BOOKED), full health, nobody looking for him,
//               everything he carried still on him
//   mission     the screen stays up and Enter restarts the mission, as before
// All of it runs on real time (G.time.realDt): it is the simulation that is slowed, not the screen.
// Run 2 retime. One sequence, in real seconds from the moment it happens:
//   0.00  the hit. The world drops to 0.6 of its speed at once (the fall still plays out), the HUD goes, and the
//         colour takes a first knock: a quarter of it gone in 0.15 s
//   1.10  the world eases on down to a fifth of its speed, arriving with the word
//   0.35  the rest of the colour drains out, the edges close in, the sound drops with it; all the way out at 1.5 s
//   1.15  a dark band and a rule are drawn across the picture
//   1.60  the word lands (a third of a second, no drift after)
//   2.30  the two small lines: where and when, and what happens next
//   5.40  free roam: 0.9 s to black, a third of a second of black while he is moved, 0.9 s back in
//   3.00  mission: instead of the fade, "ENTER Try again" appears and the screen waits
const SLOW = 0.2, T_BAND = 1.15, T_WORD = 1.6, T_META = 2.3, T_HINT = 3.0, HOLD = 5.4, FADE = 0.9, BLACK = 0.35, BACK = 0.9;
// PS4 Story Mode capture: two seconds to the title hit, four on screen, 2.5 to black.
const WASTED = { band: 2, word: 2, hold: 6, fade: 2.5 };
const STANDARD = { band: T_BAND, word: T_WORD, hold: HOLD, fade: FADE };
const TINT = { down: [1.04, 0.97, 0.9], booked: [0.86, 0.95, 1.1] };
const ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

export function makeDowned(G, world) {
  const hud = world.hud;
  const S = { active: false, kind: null, t: 0, inMission: false, stage: 0, respawns: 0, last: null };
  const street = (x, z) => { let best = null, bd = 1e9; for (const s of G.level.streets) { const d = Math.abs((s.axis === 'x' ? z : x) - s.c); if (d < bd) { bd = d; best = s; } } return best ? best.name : 'Port Meridian'; };

  function start(kind, inMission) {
    if (S.active) return;
    const pl = world.player;
    S.active = true; S.kind = kind; S.t = 0; S.inMission = !!inMission; S.stage = 0; S.at = { x: pl.pos.x, z: pl.pos.z };
    S.wasted = kind === 'down' && !!G.level.brand;
    if (S.wasted) hud.damageFlash(0);
    if (kind === 'booked' && pl.mode === 'foot') pl.char.play('hands_up');
    hud.clearBanner(); hud.setVisible(false); hud.prompt('', null); hud.crosshair(false); hud.scope?.(false);
    const where = street(pl.pos.x, pl.pos.z), hour = G.tod?.cur?.label || '';
    S.beat = 0;   // (the screen itself arrives in beats, from update)
    S.text = kind === 'down' ? ['down', 'DOWN', `${where} · ${hour}`, inMission ? `${world.mission.data.title} · failed` : 'Patched up and put back on the street.']
      : ['booked', 'BOOKED', `Port Meridian Police · ${where}`, inMission ? `${world.mission.data.title} · failed` : 'Held, charged and released. Nobody is looking for you now.'];
    if (G.level.brand) {
      S.text[1] = kind === 'down' ? 'wasted' : 'busted';
      S.text[3] = inMission ? world.mission.data.title : '';
    }
    G.events.emit('screen', { kind });
  }

  // Where he comes back: kerbside points in the level data (spawn.release). DOWN: the nearest that is at least 35 m from
  // where he fell; BOOKED: the farthest (they let him go across town).
  function releasePoint(kind) {
    const pts = G.level.spawn.release || [G.level.spawn.player], at = S.at;
    const d = (q) => Math.hypot(q.x - at.x, q.z - at.z);
    const sorted = [...pts].sort((a, b) => d(a) - d(b));
    return kind === 'booked' ? sorted[sorted.length - 1] : sorted.find((q) => d(q) >= 35) || sorted[sorted.length - 1];
  }
  function respawn() {
    const pl = world.player, c = pl.char, q = releasePoint(S.kind);
    pl.doors?.cancel();
    if (pl.mode === 'car') pl.exitVehicle();
    world.wanted.set(0, 'released'); world.police.clear();
    const c2 = { x: q.x, z: q.z }; G.collision.resolveCircle(c2, 0.4, { y: G.groundY(q.x, q.z), height: 1.8 });
    pl.pos.set(c2.x, G.groundY(c2.x, c2.z), c2.z); pl.yaw = q.heading; pl.pitch = -0.1; pl.moveHeading = q.heading; pl.speed = 0; pl.orbit = 0;
    pl.health = 100; pl.alive = true; pl.lastShot = -9;
    c.setState(pl.fp ? 'hidden' : 'normal'); c.play('hands_down'); c.heading = q.heading; c.group.rotation.y = q.heading; c.setMotion({ speed: 0, strafe: 0, aiming: false, pitch: 0 });
    pl.snapCamera?.();
    S.respawns++; S.last = { kind: S.kind, x: q.x, z: q.z, name: q.name };
  }
  function restore() { G.timeScale = 1; G.render?.setDrain?.(0); G.render?.setWasted?.(0, 0, 0); if (G.audio?.sceneLevel) G.audio.sceneLevel(1); else G.audio?.setMix?.({ master: 1 }); }

  return {
    S, start, releasePoint,
    get active() { return S.active; }, get kind() { return S.active ? S.kind : null; }, get t() { return S.t; },
    // called every frame with real (unscaled) seconds
    update(realDt) {
      if (!S.active) return;
      const t = (S.t += S.wasted ? (G.time.presentationDt ?? realDt) : realDt);
      const timing = S.wasted ? WASTED : STANDARD;
      if (S.stage < 2) {
        const d = 0.26 * ease(t / 0.15) + 0.74 * ease((t - 0.35) / 1.15);
        if (S.wasted) {
          G.timeScale = .2 - .125 * ease((t - timing.word + .1) / .1);
          G.render?.setWasted?.(1, 1 - ease((t - .08) / 1.9), ease((t - timing.word) / 1.25));
        } else {
          G.timeScale = 1 - .4 * ease(t / .15) - (.6 - SLOW) * ease((t - 1.1) / .5);
          G.render?.setDrain?.(d, TINT[S.kind]);
        }
        if (G.audio?.sceneLevel) G.audio.sceneLevel(1 - .85*d); else G.audio?.setMix?.({ master: 1 - 0.72 * d });
      }
      if (S.beat === 0 && t >= timing.band) { S.beat = 1; hud.end(...S.text, true); }
      if (S.beat === 1 && t >= timing.word) { S.beat = 2; hud.endWord(); G.events.emit('result_word', {kind:S.kind}); }
      if (S.beat === 2 && t >= T_META) { S.beat = 3; hud.endMeta(); }
      if (S.inMission) { if (S.stage === 0 && t > T_HINT) { S.stage = 1; hud.endHint('ENTER', 'Try again'); } return; }
      if (S.stage === 0 && t >= timing.hold) S.stage = 1;
      if (S.stage === 1) { const k = Math.min(1, (t - timing.hold) / timing.fade); hud.fade(ease(k)); if (k >= 1) { S.stage = 2; respawn(); restore(); hud.endOff(); world.mission.resume(); hud.setVisible(true); } }
      else if (S.stage === 2) { const k = Math.min(1, (t - timing.hold - timing.fade - BLACK) / BACK); hud.fade(1 - ease(k)); if (k >= 1) { hud.fade(0); S.active = false; S.kind = null; world.player.enabled = true; } }
    },
  };
}
