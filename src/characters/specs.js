// Who the people are: outfits, builds, skin tones and hair for each kind and pedestrian variant.
// All original characters.
const B = (girth = 1, height = 1, shoulder = 1) => ({ girth, height, shoulder });

export const SPECS = {
  // The lead. Built as one person (lead.js), not from the shared wardrobe: `lead: true` routes him there.
  player: {
    lead: true, skin: 0x593b2b, hair: { style: 'fade', color: 0x1b1511 }, face: {}, eyes: 0x3b2414, build: B(1, 1.02, 1), armOut: 0.11,
    top: { type: 'tank', color: 0xe8e5dc }, legs: { type: 'jeans', color: 0x3f5f8a }, shoes: { type: 'shoe', color: 0xdedcd4, sole: 0xcfcbc0 },
    gun: true, handR: 'grip', handL: 'relaxed',
  },
  robber: {
    skin: 0xb98a68, face: {}, eyes: 0x39424a, build: B(1.04, 0.99, 1.03), balaclava: 0x111214, headwear: 'hood',
    top: { type: 'hoodie', color: 0x34363b, trim: 0x2b2d31, hoodUp: true }, legs: { type: 'jeans', color: 0x1c1d21 }, shoes: { type: 'boot', color: 0x151516 },
    gloves: 0x131314, gun: true, handR: 'grip', handL: 'fist', carry: { type: 'duffel', side: 'L', color: 0x2c3024 },
  },
  cop: {
    skin: 0x9a6a48, hair: { style: 'short', color: 0x120e0b }, face: { stubble: 0.35, jaw: 1.2 }, eyes: 0x3a2a1c, build: B(1.03, 1.01, 1.01), headwear: 'peaked', hatColor: 0x151b2b,
    top: { type: 'uniform', color: 0x1a2236, badge: true }, legs: { type: 'slacks', color: 0x141926 }, shoes: { type: 'boot', color: 0x0e0e0f },
    belt: 'duty', gun: true, handR: 'grip', handL: 'support',
  },
};

// Pedestrians. spawn('ped', { variant: n }) takes any integer; it wraps at PEDS.length. The first eight are
// hand-made, the rest are generated from the tables below, so a crowd populated with variant = 0, 1, 2 ... gets a
// different silhouette every time. What a pedestrian spec can wear or carry (all optional):
//   top.hoodUp: true + headwear: 'hood'          hood raised (hoodie, parka, raincoat)
//   headwear: 'beanie' | 'cap' | 'hardhat' | 'peaked', hatColor
//   carry: { type, side: 'L' | 'R', color }      type: 'umbrella_open' (held up over the head; the arm is posed to hold it),
//                                                'umbrella' (furled, carried), 'case', 'bag' (shopping bag), 'duffel'
//   pack: { color, size }                        backpack with shoulder straps
//   scarf: 0xrrggbb                              bulky scarf with a hanging end
// Variants with an open umbrella: 0, 1, 2, 7 and about a third of 8..31 (PED_UMBRELLAS lists them).
export const PEDS = [
  { // long camel coat under a black umbrella
    skin: 0xd9ad8e, hair: { style: 'medium', color: 0x3b2a1c }, face: { stubble: 0.3 }, eyes: 0x4f5d66, build: B(0.98, 1.0, 0.98),
    top: { type: 'coat', color: 0x7b5f41 }, legs: { type: 'slacks', color: 0x2a2b30 }, shoes: { type: 'shoe', color: 0x3a2618 }, carry: { type: 'umbrella_open', side: 'R', color: 0x101114 }, handR: 'fist', scarf: 0x2a3140,
  },
  { // charcoal suit, briefcase, umbrella in the other hand
    skin: 0x7d5237, hair: { style: 'buzz', color: 0x0d0b0a }, face: { stubble: 0.2 }, eyes: 0x2c1c12, build: B(0.94, 1.02, 0.97),
    top: { type: 'suit', color: 0x2c2f37, tie: 0x5c1a1e }, legs: { type: 'slacks', color: 0x2c2f37 }, shoes: { type: 'shoe', color: 0x0f0f10 }, carry: { type: 'umbrella_open', side: 'L', color: 0x1b2438 }, handL: 'fist', belt: 'plain',
  },
  { // yellow raincoat, long hair, slighter build, red umbrella
    skin: 0xe2b99c, hair: { style: 'long', color: 0x2a1a12 }, face: { nose: 0.82, jaw: 0.7, brow: 0.6 }, eyes: 0x3d5a45, build: B(0.9, 0.93, 0.9),
    top: { type: 'raincoat', color: 0xb08a1e }, legs: { type: 'jeans', color: 0x1f2a3d }, shoes: { type: 'boot', color: 0x1a1a1c }, carry: { type: 'umbrella_open', side: 'L', color: 0x8c1a22 }, handL: 'fist',
  },
  { // hi-vis road worker, hard hat, heavy build
    skin: 0x5c3a25, hair: { style: 'buzz', color: 0x0c0a09 }, face: { stubble: 0.6, jaw: 1.2 }, eyes: 0x2a1a10, build: B(1.22, 1.0, 1.06), headwear: 'hardhat', hatColor: 0xd2ae1c,
    top: { type: 'hivis', color: 0xd8611a }, legs: { type: 'jeans', color: 0x252c3c }, shoes: { type: 'boot', color: 0x8a6a3e },
  },
  { // parka and beanie, backpack, furled umbrella
    skin: 0xb5855f, hair: { style: 'short', color: 0x1a120d }, face: { stubble: 0.9 }, eyes: 0x4a3a2a, build: B(1.1, 0.98, 1.0), headwear: 'beanie', hatColor: 0x7c2f1d,
    top: { type: 'parka', color: 0x3a4630 }, legs: { type: 'jeans', color: 0x3d4f66 }, shoes: { type: 'boot', color: 0x2c2118 }, carry: { type: 'umbrella', side: 'L', color: 0x14161b }, handL: 'fist', pack: { color: 0x1c2330 },
  },
  { // maroon hoodie with the hood up, backpack, white trainers
    skin: 0x6a432b, hair: { style: 'buzz', color: 0x0d0b0a }, face: {}, eyes: 0x2b1b11, build: B(0.96, 1.03, 1.0), headwear: 'hood',
    top: { type: 'hoodie', color: 0x5c2026, trim: 0x4c1a20, hoodUp: true }, legs: { type: 'jeans', color: 0x232830 }, shoes: { type: 'shoe', color: 0xbdbcb6, sole: 0x8f8e88 }, pack: { color: 0x15171b, size: 0.92 },
  },
  { // older, balding, tan bomber, heavy, shopping bag
    skin: 0xd2a488, hair: { style: 'balding', color: 0x8a8885 }, face: { stubble: 0.5, nose: 1.15 }, eyes: 0x56626a, build: B(1.26, 0.96, 1.0),
    top: { type: 'bomber', color: 0x87704c, trim: 0x5e4f38 }, legs: { type: 'slacks', color: 0x34322f }, shoes: { type: 'shoe', color: 0x2a1c12 }, carry: { type: 'bag', side: 'R', color: 0xc9c2b2 }, handR: 'fist',
  },
  { // navy coat, long dark hair, red scarf, teal umbrella
    skin: 0xa87850, hair: { style: 'long', color: 0x0f0c0b }, face: { nose: 0.85, jaw: 0.75, brow: 0.6 }, eyes: 0x2c1e14, build: B(0.92, 0.95, 0.91),
    top: { type: 'coat', color: 0x1f283b }, legs: { type: 'slacks', color: 0x17181b }, shoes: { type: 'boot', color: 0x101011 }, carry: { type: 'umbrella_open', side: 'R', color: 0x145a5e }, handR: 'fist', scarf: 0x7a1c20,
  },
];

// ---- generated variants 8..31 ------------------------------------------------------------------
const hh = (i, k) => { let n = (Math.imul(i + 11, 374761393) + Math.imul(k + 3, 668265263)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const pick = (arr, i, k) => arr[Math.floor(hh(i, k) * arr.length) % arr.length];
const SKINS = [0xe0b598, 0xd2a488, 0xc49672, 0xa87850, 0x7d5237, 0x5c3a25];
const HAIRC = [0x0d0b0a, 0x1a120d, 0x2a1a12, 0x3b2a1c, 0x6a4a2a, 0x8a8885, 0x15100c];
const TOPT = ['coat', 'coat', 'coat', 'parka', 'parka', 'parka', 'raincoat', 'raincoat', 'hoodie', 'hoodie', 'bomber', 'suit'];
const TOPC = {
  coat: [0x17181c, 0x2e2a26, 0x5e4c38, 0x1f283b, 0x4a1c20, 0x6e6a62, 0x26302a], parka: [0x2f3a2a, 0x1b2230, 0x5c3c1e, 0x121316, 0x7a2a1c, 0x44484e],
  raincoat: [0xb08a1e, 0x16586a, 0x8a1c1c, 0x1c2028, 0x2a5a34, 0xb4b8bc], hoodie: [0x2c2e33, 0x5c2026, 0x25324a, 0x6a6c70, 0x2a3a2c],
  bomber: [0x1b1c1f, 0x3a2a1e, 0x454d3a, 0x26324a], suit: [0x1e2026, 0x2c2f37, 0x3a3630],
};
const LEGC = [0x17181b, 0x2a2b30, 0x1f2a3d, 0x31425f, 0x34322f, 0x232830, 0x3a3a34];
const UMBC = [0x0f1012, 0x0f1012, 0x15171c, 0x1b2438, 0x8c1a22, 0x145a5e, 0xb89a1e, 0x3c1a4a, 0x1f4a2a, 0xc8ccd0];
const BAGC = [0xc9c2b2, 0x9a7a4a, 0xb02a24, 0xd8d8d4, 0x1c1d20];
const PACKC = [0x15171b, 0x1c2330, 0x3a2c1c, 0x5a1c1c, 0x2a3a2c, 0x4a4c50];
const SCARFC = [0x7a1c20, 0x2a3140, 0xb09a6a, 0x3a5a4a, 0x8a8c90, 0x5a2a5a];
function genPed(i) {
  const fem = hh(i, 1) < 0.45, type = pick(TOPT, i, 2), hoodable = type === 'parka' || type === 'raincoat' || type === 'hoodie';
  const hoodUp = hoodable && hh(i, 3) < 0.5, r4 = hh(i, 4), r5 = hh(i, 5), side = hh(i, 6) < 0.5 ? 'L' : 'R';
  const s = {
    voiceGroup: fem ? 'women' : 'men',
    skin: pick(SKINS, i, 7), hair: { style: fem ? (hh(i, 8) < 0.7 ? 'long' : 'medium') : pick(['short', 'buzz', 'medium', 'balding', 'short'], i, 8), color: pick(HAIRC, i, 9) },
    face: fem ? { nose: 0.84, jaw: 0.74, brow: 0.6 } : { stubble: hh(i, 10), jaw: 0.95 + 0.3 * hh(i, 11) }, eyes: pick([0x2c1c12, 0x4a3524, 0x4f5d66, 0x3d5a45], i, 12),
    build: fem ? B(0.86 + 0.2 * hh(i, 13), 0.9 + 0.07 * hh(i, 14), 0.9) : B(0.92 + 0.34 * hh(i, 13), 0.95 + 0.09 * hh(i, 14), 0.97 + 0.08 * hh(i, 15)),
    top: { type, color: pick(TOPC[type], i, 16) }, legs: { type: hh(i, 17) < 0.5 ? 'jeans' : 'slacks', color: pick(LEGC, i, 18) },
    shoes: hh(i, 19) < 0.6 ? { type: 'boot', color: pick([0x101011, 0x2c2118, 0x3a2618, 0x1a1a1c], i, 20) } : { type: 'shoe', color: pick([0x0f0f10, 0xbdbcb6, 0x3a2618, 0x6a1c1c], i, 20), sole: 0x8f8e88 },
  };
  if (type === 'hoodie' || type === 'bomber') s.top.trim = s.top.color;
  if (hoodUp) { s.top.hoodUp = true; s.headwear = 'hood'; } else if (r4 < 0.3) { s.headwear = 'beanie'; s.hatColor = pick([0x7c2f1d, 0x1d2944, 0x23262c, 0x3a4630, 0x8a8c90, 0xb08a1e], i, 21); } else if (r4 < 0.42 && !fem) { s.headwear = 'cap'; s.hatColor = pick([0x1d2944, 0x15171b, 0x5c2026, 0x6a6c70], i, 21); }
  // every third pedestrian is under an umbrella; the rest are split between furled umbrellas, bags, cases and empty hands
  const carry = i % 3 === 0 ? 'umbrella_open' : r5 < 0.16 ? 'umbrella' : r5 < 0.36 ? 'bag' : r5 < 0.46 ? 'case' : null;
  if (carry) { s.carry = { type: carry, side, color: carry === 'bag' ? pick(BAGC, i, 22) : carry === 'case' ? pick([0x2b2019, 0x1c2330, 0x101011], i, 22) : pick(UMBC, i, 22), stripe: hh(i, 23) < 0.15 }; s['hand' + side] = 'fist'; }
  if (hh(i, 24) < (type === 'suit' ? 0.1 : 0.38)) s.pack = { color: pick(PACKC, i, 25), size: 0.9 + 0.2 * hh(i, 26) };
  if (!hoodUp && type !== 'hoodie' && hh(i, 27) < 0.4) s.scarf = pick(SCARFC, i, 28);
  if (type === 'suit') { s.top.tie = pick([0x5c1a1e, 0x1b2438, 0x2a3a2c], i, 29); s.belt = 'plain'; }
  return s;
}
export const PED_BASE = 56;   // variants 0..55 are different people (a crowd of several hundred needs more than thirty-two)
for (let i = 8; i < PED_BASE; i++) PEDS.push(genPed(i));
export const PED_UMBRELLAS = PEDS.map((p, i) => (p.carry && p.carry.type === 'umbrella_open' ? i : -1)).filter((i) => i >= 0);
// The same people on a dry evening: each one who walks under an open umbrella has a twin without it (appended after
// the base variants). PED_DRY[v] is the variant to use for person v when it is not raining.
export const PED_DRY = PEDS.map((p, i) => i);
for (const u of PED_UMBRELLAS) {
  const p = PEDS[u], side = p.carry.side, twin = { ...p, carry: hh(u, 31) < 0.3 ? { type: 'bag', side, color: pick(BAGC, u, 22) } : undefined };
  if (!twin.carry) { delete twin.carry; delete twin['hand' + side]; }
  PED_DRY[u] = PEDS.push(twin) - 1;
}
