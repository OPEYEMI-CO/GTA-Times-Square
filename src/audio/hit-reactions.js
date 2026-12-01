const MEN = ['franklin', 'michael', 'lamar'];
const WOMEN = ['amanda', 'tracey'];
function voice(actor) {
  const cast = actor.char.spec?.voiceGroup === 'women' ? WOMEN : MEN;
  return cast[(actor.i ?? actor.char.variant ?? 0) % cast.length];
}

export function makeHitReactions(engine) {
  const ctx = engine.ctx, hitTime = new WeakMap();
  return function hit(actor, weapon) {
    const now = ctx.currentTime, last = hitTime.get(actor);
    const pos = actor.char.pos, range = Math.hypot(pos.x-engine.lx, pos.y-engine.ly, pos.z-engine.lz);
    if (range > 38 || (last && now-last.at < 1.45)) return;
    const variant = last?.variant === 1 ? 2 : 1;
    const delay = weapon === 'launcher' || weapon === 'grenade' ? .18 : .055;
    const heard = engine.play('person_hit_voice', {pos, sample:voice(actor)+'Hit'+variant, naturalPitch:true, gain:1.45, delay});
    if (heard) hitTime.set(actor,{at:now,variant});
  };
}
