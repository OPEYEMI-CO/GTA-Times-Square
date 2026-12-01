// Free roam: no objectives and nobody placed in the world. The mission runner (src/game/mission.js) still runs the
// title, roam, DOWN and BOOKED phases with it.
export const mission = {
  id: 'free_roam',
  title: 'Free roam',
  cast: [],
  steps: [],
  failOn: {},
  complete: { title: '', sub: '' },
};
