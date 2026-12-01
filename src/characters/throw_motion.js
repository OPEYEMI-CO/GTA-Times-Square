// Shared timing keeps the hand pose, the airborne prop and its release sound on the same beat.
export const GRENADE_RELEASE = 0.39;
const ease = (a, b, t) => {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
export const throwWeight = t => ease(0, .09, t) * (1 - ease(.55, .87, t));
export const throwWind = t => ease(.03, .23, t);
export const throwCast = t => ease(.28, GRENADE_RELEASE + .035, t);
export const throwFollow = t => ease(GRENADE_RELEASE, .55, t);
