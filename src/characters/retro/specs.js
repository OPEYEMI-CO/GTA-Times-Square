// Who the people are in the retro style. The lead and the pedestrians keep the identities in ../specs.js (the
// detailed characters, ?chars=hd, still use those); the robber, the officers and the cameo are dressed here.
import { SPECS, PEDS } from '../specs.js';

const B = (girth = 1, height = 1, shoulder = 1) => ({ girth, height, shoulder });
export const RETRO = {
  // Kofi Barrow: the same man, the same clothes (white rib tank, mid-blue jeans, white trainers, a fade and a close beard)
  player: { ...SPECS.player, face: { beard: true, smile: 0 }, hair: { style: 'fade', color: 0x1b1511 }, headScale: 1.09 },
  // The robber reads as a robber from across the street: dark beanie, black eye mask, a striped jersey, gloves, a swag sack.
  robber: {
    skin: 0xc49672, hair: { style: 'buzz', color: 0x1a120d }, face: { stubble: 0.7, jaw: 1.1 }, eyes: 0x39424a, build: B(1.06, 0.99, 1.04), mask: true, headwear: 'beanie', hatColor: 0x17181b,
    top: { type: 'striped', color: 0xd8d4c8, stripe: 0x141518 }, legs: { type: 'slacks', color: 0x1c1d21 }, shoes: { type: 'boot', color: 0x151516 },
    gloves: 0x101011, gun: true, handR: 'grip', handL: 'fist', carry: { type: 'sack', side: 'L' }, prop: 'sack',   // (the sack is a separate prop: it can be swapped for the boxes)
  },
};
// Officers: one uniform, different people inside it
const COP_FACES = [[0x9a6a48, 0x120e0b, 0.35, 1.2], [0xd9ad8e, 0x3b2a1c, 0.2, 1.0], [0x5c3a25, 0x0c0a09, 0.5, 1.1], [0xc49672, 0x1a120d, 0.0, 0.75], [0xb5855f, 0x15100c, 0.7, 1.15]];
export const COPS = COP_FACES.map(([skin, hair, stubble, jaw], i) => ({
  skin, hair: { style: jaw < 0.8 ? 'long' : 'short', color: hair }, face: { stubble, jaw }, eyes: 0x3a2a1c, build: B(1.0 + 0.06 * (i % 3), 0.98 + 0.03 * (i % 2), 1.01), headwear: 'peaked', hatColor: 0x151b2b,
  top: { type: 'uniform', color: 0x1a2236, badge: true }, legs: { type: 'slacks', color: 0x141926 }, shoes: { type: 'boot', color: 0x0e0e0f }, belt: 'duty', gun: true, handR: 'grip', handL: 'support',
}));
// Pedestrians: the same people as ../specs.js, with ages and a few lighter tops among the coats
export const RPEDS = PEDS.map((p, i) => {
  const q = { ...p };
  if (p.hair?.style === 'balding') q.age = true;
  return q;
});
