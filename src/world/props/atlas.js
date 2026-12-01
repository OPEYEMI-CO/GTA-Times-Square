// Module-owned textures, all drawn on canvases at load (deterministic): one atlas for everything
// with lettering (all wording invented), a foliage atlas for tree sprays and shrubs, a fallen-leaf
// sheet and a chain-link tile.
import * as THREE from 'three';

const S = 2048;
const REGIONS = {
  road_closed: [0, 0, 1024, 384], detour: [1024, 0, 512, 256], sidewalk_closed: [1536, 0, 512, 256],
  chevron: [1024, 256, 1024, 64], tape: [1024, 320, 1024, 32],
  ad_a: [0, 384, 512, 768], ad_b: [512, 384, 512, 768],
  paper_a: [1024, 384, 256, 384], paper_b: [1280, 384, 256, 384], paper_c: [1536, 384, 256, 384],
  chalk_a: [1792, 384, 256, 384], chalk_b: [1024, 768, 256, 384], frontpage: [1280, 768, 256, 384],
  paystation: [1536, 768, 256, 384], busstop: [1792, 768, 256, 256], postlabel: [1792, 1024, 256, 128],
  dumpster: [0, 1152, 512, 128], truckchev: [512, 1152, 512, 256], cityworks: [0, 1280, 512, 128],
  cabinet: [1024, 1152, 256, 256], noparking: [1280, 1152, 256, 256], cafe_banner: [1536, 1152, 512, 128],
  graffiti: [1536, 1280, 512, 256], flyer: [0, 1408, 256, 256], meter: [256, 1408, 128, 256],
  plate: [384, 1408, 256, 128], works_side: [1024, 1536, 1024, 256], skip_side: [0, 1664, 1024, 128],
  streaks: [640, 1408, 128, 256], polesign_a: [768, 1408, 128, 256], polesign_b: [896, 1408, 128, 256],
  banner_a: [0, 1792, 128, 256], banner_b: [128, 1792, 128, 256], stickers: [256, 1792, 256, 256],
  cart_menu: [512, 1792, 512, 128], canopy: [512, 1920, 512, 128], shed: [1024, 1792, 512, 128],
  permit: [1024, 1920, 256, 128], crate_label: [1280, 1920, 256, 128], bills: [1536, 1792, 512, 256],
};
// regions drawn on a transparent ground (cut-outs and blended decals)
const ALPHA = new Set(['graffiti', 'skip_side', 'streaks', 'stickers']);
const FONT = '"Arial Narrow", "Helvetica Neue", Arial, Helvetica, sans-serif';

function text(c, str, x, y, px, color, align = 'center', weight = 'bold', maxW) {
  c.font = `${weight} ${px}px ${FONT}`; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle';
  if (maxW) c.fillText(str, x, y, maxW); else c.fillText(str, x, y);
}
function stripes(c, w, h, a, b, pitch, slant = 1) {
  c.fillStyle = a; c.fillRect(0, 0, w, h); c.fillStyle = b;
  for (let x = -h * 2; x < w + h * 2; x += pitch * 2) {
    c.beginPath(); c.moveTo(x, h); c.lineTo(x + pitch, h); c.lineTo(x + pitch + h * slant, 0); c.lineTo(x + h * slant, 0); c.closePath(); c.fill();
  }
}

const DRAW = {
  road_closed(c, w, h) {
    c.fillStyle = '#e9e6dc'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#111'; c.lineWidth = 14; c.strokeRect(22, 22, w - 44, h - 44);
    text(c, 'ROAD', w / 2, h * 0.31, 170, '#111'); text(c, 'CLOSED', w / 2, h * 0.7, 170, '#111');
  },
  detour(c, w, h) {
    c.fillStyle = '#e8731a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#111'; c.lineWidth = 10; c.strokeRect(14, 14, w - 28, h - 28);
    text(c, 'DETOUR', w / 2, h * 0.3, 104, '#111');
    c.fillStyle = '#111'; c.beginPath(); const y = h * 0.7;
    c.moveTo(90, y - 22); c.lineTo(330, y - 22); c.lineTo(330, y - 54); c.lineTo(430, y); c.lineTo(330, y + 54); c.lineTo(330, y + 22); c.lineTo(90, y + 22); c.closePath(); c.fill();
  },
  sidewalk_closed(c, w, h) {
    c.fillStyle = '#e9e6dc'; c.fillRect(0, 0, w, h); c.strokeStyle = '#111'; c.lineWidth = 8; c.strokeRect(12, 12, w - 24, h - 24);
    text(c, 'SIDEWALK CLOSED', w / 2, h * 0.3, 62, '#111'); text(c, 'USE OTHER SIDE', w / 2, h * 0.68, 54, '#111');
  },
  // Barricade boards: retro-reflective sheeting that has been out for years. Dull orange on grey-white,
  // road spray along the bottom edge, sheeting scraped back to bare board, edges lifting.
  chevron(c, w, h) {
    stripes(c, w, h, '#cdc9bb', '#a2531f', 64, 1);
    // honeycomb sparkle of the sheeting, very faint
    c.fillStyle = 'rgba(255,255,255,0.05)'; for (let x = 0; x < w; x += 6) c.fillRect(x, 0, 1, h);
    // scraped patches and gouges
    for (let i = 0; i < 46; i++) {
      const x = (i * 197.3) % w, y = (i * 23.7) % h, ww = 8 + (i * 37) % 46, hh = 2 + (i * 13) % 9;
      c.fillStyle = i % 3 ? 'rgba(78,74,66,0.55)' : 'rgba(150,146,136,0.5)';
      c.beginPath(); c.ellipse(x, y, ww, hh, ((i * 7) % 10 - 5) * 0.05, 0, Math.PI * 2); c.fill();
    }
    // road spray thrown up from below, rain runs from the top edge
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(34,30,26,0.22)'); g.addColorStop(0.25, 'rgba(34,30,26,0.03)'); g.addColorStop(0.6, 'rgba(34,30,26,0.08)'); g.addColorStop(1, 'rgba(30,27,23,0.5)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { const x = (i * 131.7) % w; c.fillStyle = `rgba(26,23,20,${0.12 + (i % 5) * 0.05})`; c.fillRect(x, 0, 2 + (i % 3) * 2, h * (0.3 + ((i * 17) % 60) / 100)); }
  },
  tape(c, w, h) {
    stripes(c, w, h, '#e3b81c', '#141414', 40, 1);
    c.fillStyle = '#e3b81c'; for (let x = 60; x < w; x += 340) { c.fillRect(x, 3, 190, h - 6); text(c, 'CAUTION', x + 95, h / 2 + 1, 24, '#141414'); }
  },
  ad_a(c, w, h) {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f4a23c'); g.addColorStop(0.55, '#d8452e'); g.addColorStop(1, '#3a1430');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,240,200,0.9)'; c.beginPath(); c.arc(w / 2, h * 0.36, 120, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#2a0f26'; c.beginPath(); c.moveTo(0, h * 0.5);
    for (let x = 0; x <= w; x += 32) c.lineTo(x, h * 0.5 - 30 * Math.sin(x * 0.021) - 22 * Math.sin(x * 0.053 + 1));
    c.lineTo(w, h); c.lineTo(0, h); c.closePath(); c.fill();
    text(c, 'VESPER', w / 2, h * 0.66, 118, '#fff3d6'); text(c, 'COLD BREW TEA', w / 2, h * 0.76, 44, '#f4a23c');
    text(c, 'steeped slow. poured cold.', w / 2, h * 0.86, 30, '#e8d8c0', 'center', 'italic');
    text(c, 'vesper tea co. · est. nowhere', w / 2, h * 0.955, 18, '#a88');
  },
  ad_b(c, w, h) {
    c.fillStyle = '#0f2a3a'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#e8f4f2'; c.fillRect(36, 36, w - 72, h * 0.5);
    c.fillStyle = '#1aa39a'; for (let i = 0; i < 7; i++) c.fillRect(70 + i * 56, 36 + h * 0.5 - (60 + ((i * 53) % 170)), 34, 60 + ((i * 53) % 170));
    text(c, 'LINE 14', w / 2, h * 0.63, 96, '#e8f4f2'); text(c, 'NOW EVERY 6 MINUTES', w / 2, h * 0.73, 36, '#48d0c4');
    text(c, 'Meridian Ave — Harbor Loop', w / 2, h * 0.81, 30, '#bcd');
    text(c, 'CITY TRANSIT', w / 2, h * 0.93, 40, '#e8f4f2');
  },
  paper_a(c, w, h) { paperBox(c, w, h, '#f1ede2', '#14315e', 'THE DAILY', 'LEDGER', 'MORNING EDITION · 75¢'); },
  paper_b(c, w, h) { paperBox(c, w, h, '#f3e9c8', '#8a1a14', 'CITY', 'SIGNAL', 'FREE WEEKLY · TAKE ONE'); },
  paper_c(c, w, h) { paperBox(c, w, h, '#e9efe6', '#1c5a34', 'HARBOR', 'RENTALS', 'APARTMENTS · ROOMS · FREE'); },
  chalk_a(c, w, h) {
    c.fillStyle = '#1c211f'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 0; i < 40; i++) c.fillRect((i * 97) % w, (i * 61) % h, 60, 3);
    text(c, 'TODAY', w / 2, 50, 52, '#f2efe6'); c.strokeStyle = '#f2efe6'; c.lineWidth = 3; c.beginPath(); c.moveTo(40, 86); c.lineTo(w - 40, 84); c.stroke();
    text(c, 'hot noodle soup', w / 2, 140, 34, '#f0d060', 'center', 'italic'); text(c, 'pork bun x2', w / 2, 190, 34, '#f2efe6', 'center', 'italic');
    text(c, 'ginger tea', w / 2, 240, 34, '#8fd0e0', 'center', 'italic'); text(c, 'OPEN LATE', w / 2, 320, 44, '#f29a8a');
  },
  chalk_b(c, w, h) {
    c.fillStyle = '#20231d'; c.fillRect(0, 0, w, h);
    text(c, 'COFFEE', w / 2, 70, 60, '#f2efe6'); text(c, '+ pastry', w / 2, 132, 40, '#f0d060', 'center', 'italic');
    text(c, '4.50', w / 2, 206, 76, '#f2efe6'); text(c, 'come in,', w / 2, 290, 32, '#9fe0a8', 'center', 'italic'); text(c, "it's dry inside", w / 2, 332, 32, '#9fe0a8', 'center', 'italic');
  },
  frontpage(c, w, h) {
    c.fillStyle = '#d9d5c8'; c.fillRect(0, 0, w, h);
    text(c, 'The Daily Ledger', w / 2, 30, 34, '#161616', 'center', 'bold'); c.fillStyle = '#161616'; c.fillRect(12, 52, w - 24, 3);
    text(c, 'STORM DRAINS', w / 2, 86, 36, '#161616'); text(c, 'OVERFLOW AGAIN', w / 2, 122, 32, '#161616');
    c.fillStyle = '#77756c'; c.fillRect(14, 146, 130, 100);
    c.fillStyle = '#55534c'; for (let y = 150; y < h - 14; y += 8) { c.fillRect(152, y, 90 - ((y * 7) % 22), 3); if (y > 254) c.fillRect(14, y, 126 - ((y * 5) % 30), 3); }
  },
  paystation(c, w, h) {
    c.fillStyle = '#23262a'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1e5fa8'; c.fillRect(0, 0, w, 86); text(c, 'P', 52, 45, 70, '#fff'); text(c, 'PAY HERE', 160, 45, 34, '#fff');
    c.fillStyle = '#9fd4b8'; c.fillRect(30, 108, w - 60, 96); text(c, 'INSERT CARD', w / 2, 140, 22, '#123'); text(c, '2 HR MAX  18:42', w / 2, 176, 22, '#123');
    c.fillStyle = '#0c0d0e'; c.fillRect(40, 226, 84, 14); c.fillRect(150, 222, 66, 44);
    for (let i = 0; i < 3; i++) { c.fillStyle = ['#2c9a48', '#c9a21a', '#a8302a'][i]; c.beginPath(); c.arc(58 + i * 34, 290, 13, 0, 7); c.fill(); }
    text(c, 'ZONE 4207', w / 2, 346, 24, '#b9bcc0');
  },
  busstop(c, w, h) {
    c.fillStyle = '#17406e'; c.fillRect(0, 0, w, h); c.fillStyle = '#e9e6dc'; c.fillRect(14, 14, w - 28, 96);
    text(c, 'BUS', w / 2, 62, 76, '#17406e'); text(c, '14 · 22 · N4', w / 2, 152, 40, '#e9e6dc'); text(c, 'Meridian / 4th', w / 2, 204, 28, '#b9c8dc');
  },
  postlabel(c, w, h) {
    c.fillStyle = '#e9e6dc'; c.fillRect(0, 0, w, h); text(c, 'CITY POST', w / 2, 36, 40, '#17305c');
    text(c, 'COLLECTION  MON-SAT 5 PM', w / 2, 82, 17, '#222'); text(c, 'LETTERS ONLY', w / 2, 108, 16, '#222');
  },
  dumpster(c, w, h) {
    c.fillStyle = '#e9e6dc'; c.fillRect(0, 0, w, h); text(c, 'HARBORLINE WASTE', w / 2, 42, 50, '#143a26'); text(c, 'KEEP LIDS CLOSED · NO HOT ASH', w / 2, 96, 26, '#222');
  },
  truckchev(c, w, h) {
    c.fillStyle = '#d8d21c'; c.fillRect(0, 0, w, h); c.fillStyle = '#c8281c';
    for (let i = -6; i < 12; i++) {
      c.beginPath(); c.moveTo(w / 2, i * 64); c.lineTo(w / 2, i * 64 + 32); c.lineTo(0, i * 64 + 32 + w / 2); c.lineTo(0, i * 64 + w / 2); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(w / 2, i * 64); c.lineTo(w / 2, i * 64 + 32); c.lineTo(w, i * 64 + 32 + w / 2); c.lineTo(w, i * 64 + w / 2); c.closePath(); c.fill();
    }
  },
  cityworks(c, w, h) { c.fillStyle = '#e9e6dc'; c.fillRect(0, 0, w, h); text(c, 'CITY WORKS', w / 2, 44, 60, '#1b3f6b'); text(c, 'STREETS & DRAINAGE · UNIT 31', w / 2, 98, 26, '#333'); },
  cabinet(c, w, h) {
    c.fillStyle = '#8f9498'; c.fillRect(0, 0, w, h); c.fillStyle = '#d9c21c'; c.fillRect(20, 20, 216, 120);
    c.fillStyle = '#111'; c.beginPath(); c.moveTo(128, 34); c.lineTo(180, 122); c.lineTo(76, 122); c.closePath(); c.fill();
    c.fillStyle = '#d9c21c'; c.beginPath(); c.moveTo(134, 62); c.lineTo(116, 92); c.lineTo(130, 92); c.lineTo(120, 114); c.lineTo(144, 82); c.lineTo(130, 82); c.closePath(); c.fill();
    text(c, 'SIGNAL CTRL', w / 2, 172, 28, '#1a1a1a'); text(c, 'CAB 0417-B', w / 2, 212, 24, '#1a1a1a');
  },
  noparking(c, w, h) {
    c.fillStyle = '#e9e6dc'; c.fillRect(0, 0, w, h); c.strokeStyle = '#b3261c'; c.lineWidth = 8; c.strokeRect(10, 10, w - 20, h - 20);
    text(c, 'NO', w / 2, 62, 70, '#b3261c'); text(c, 'PARKING', w / 2, 128, 54, '#b3261c'); text(c, 'STREET WORKS', w / 2, 188, 28, '#222'); text(c, 'TOW ZONE', w / 2, 224, 24, '#222');
  },
  cafe_banner(c, w, h) { c.fillStyle = '#23302a'; c.fillRect(0, 0, w, h); text(c, 'SALT & RYE', w / 2, h / 2 - 8, 64, '#e8dcc0'); text(c, 'kitchen · bar', w / 2, h - 22, 22, '#b9a880', 'center', 'italic'); },
  graffiti(c, w, h) {
    c.clearRect(0, 0, w, h); c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = 'rgba(20,20,24,0.92)'; c.lineWidth = 16; c.beginPath();
    c.moveTo(40, 190); c.bezierCurveTo(60, 20, 150, 30, 130, 190); c.bezierCurveTo(180, 40, 240, 60, 230, 200); c.bezierCurveTo(300, 10, 360, 220, 300, 130); c.bezierCurveTo(380, 60, 440, 80, 470, 190); c.stroke();
    c.strokeStyle = 'rgba(190,40,60,0.85)'; c.lineWidth = 7; c.beginPath(); c.moveTo(60, 226); c.lineTo(470, 214); c.stroke();
  },
  flyer(c, w, h) {
    const cols = ['#e8e2d2', '#d8c84a', '#e08a7a', '#9cc8d8'];
    for (let i = 0; i < 4; i++) {
      const x = (i % 2) * 128, y = Math.floor(i / 2) * 128; c.fillStyle = cols[i]; c.fillRect(x, y, 128, 128);
      c.fillStyle = 'rgba(20,20,20,0.75)'; c.fillRect(x + 12, y + 14, 104, 16); for (let k = 0; k < 7; k++) c.fillRect(x + 12, y + 44 + k * 11, 60 + ((k * 37 + i * 13) % 44), 4);
    }
  },
  meter(c, w, h) {
    c.fillStyle = '#2b2e31'; c.fillRect(0, 0, w, h); c.fillStyle = '#8fc7a8'; c.fillRect(14, 20, 100, 70); text(c, '0:00', 64, 56, 40, '#123');
    c.fillStyle = '#c9a21a'; c.fillRect(14, 104, 100, 40); text(c, 'COINS / CARD', 64, 124, 14, '#111'); text(c, '2 HR', 64, 180, 34, '#d9d9d6'); text(c, '8A-8P', 64, 220, 22, '#d9d9d6');
  },
  plate(c, w, h) { c.fillStyle = '#e9e6dc'; c.fillRect(0, 0, w, h); c.strokeStyle = '#17305c'; c.lineWidth = 5; c.strokeRect(6, 6, w - 12, h - 12); text(c, 'CW 31·407', w / 2, h / 2 + 2, 60, '#17305c'); },
  works_side(c, w, h) {
    c.fillStyle = '#d9d6cc'; c.fillRect(0, 0, w, h); c.fillStyle = '#1b3f6b'; c.fillRect(0, h - 70, w, 34); c.fillStyle = '#e2601a'; c.fillRect(0, h - 30, w, 14);
    text(c, 'CITY WORKS', 300, 80, 90, '#1b3f6b'); text(c, 'STREETS & DRAINAGE', 300, 142, 32, '#333'); text(c, 'UNIT 31', 860, 84, 60, '#1b3f6b');
  },
  skip_side(c, w, h) { c.clearRect(0, 0, w, h); text(c, 'HARBORLINE SKIP HIRE', w / 2, 50, 70, 'rgba(20,20,20,0.85)'); text(c, 'NO ASBESTOS · NO TYRES · NO LIQUIDS', w / 2, 104, 26, 'rgba(20,20,20,0.8)'); },
};

// Round-two additions: dirt runs, pole signs, lamp banners, stickers, the food cart, the sidewalk shed.
const DRAW2 = {
  streaks(c, w, h, r) {
    c.clearRect(0, 0, w, h);
    // grime washed down from the top edge: long thin runs, a few of them rust
    for (let i = 0; i < 46; i++) {
      const x = r() * w, len = h * r.range(0.25, 1), wd = r.range(1.5, 7), rust = r.chance(0.3);
      const g = c.createLinearGradient(0, 0, 0, len); const a = r.range(0.25, 0.7);
      g.addColorStop(0, rust ? `rgba(96,48,20,${a})` : `rgba(18,16,13,${a})`); g.addColorStop(0.5, rust ? `rgba(96,52,24,${a * 0.6})` : `rgba(18,16,13,${a * 0.55})`); g.addColorStop(1, 'rgba(20,16,12,0)');
      c.fillStyle = g; c.fillRect(x, 0, wd, len);
    }
    for (let i = 0; i < 26; i++) { const x = r() * w, y = h * r.range(0.6, 1), rad = r.range(8, 30); const g = c.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, `rgba(22,19,15,${r.range(0.3, 0.6)})`); g.addColorStop(1, 'rgba(22,19,15,0)'); c.fillStyle = g; c.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    { const g = c.createLinearGradient(0, h * 0.8, 0, h); g.addColorStop(0, 'rgba(24,20,16,0)'); g.addColorStop(1, 'rgba(24,20,16,0.75)'); c.fillStyle = g; c.fillRect(0, h * 0.8, w, h * 0.2); }
  },
  polesign_a(c, w, h) {
    c.fillStyle = '#e6e3d8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#a8241c'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12);
    text(c, 'NO', w / 2, 44, 46, '#a8241c'); text(c, 'STANDING', w / 2, 88, 24, '#a8241c'); text(c, 'ANYTIME', w / 2, 120, 24, '#a8241c');
    c.fillStyle = '#a8241c'; c.fillRect(24, 160, 80, 9); c.beginPath(); c.moveTo(16, 164); c.lineTo(36, 150); c.lineTo(36, 178); c.fill(); c.beginPath(); c.moveTo(112, 164); c.lineTo(92, 150); c.lineTo(92, 178); c.fill();
    text(c, 'TOW AWAY', w / 2, 208, 18, '#222'); text(c, 'ZONE', w / 2, 230, 18, '#222');
  },
  polesign_b(c, w, h) {
    c.fillStyle = '#e6e3d8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1f6a3a'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12);
    text(c, '2 HR', w / 2, 46, 44, '#1f6a3a'); text(c, 'PARKING', w / 2, 90, 26, '#1f6a3a'); text(c, '8AM - 6PM', w / 2, 126, 20, '#1f6a3a'); text(c, 'MON - SAT', w / 2, 152, 20, '#1f6a3a');
    c.fillStyle = '#1f6a3a'; c.fillRect(24, 186, 80, 8); text(c, 'PAY AT METER', w / 2, 222, 15, '#222');
  },
  banner_a(c, w, h) {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#174650'); g.addColorStop(1, '#0f2c38'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#d9a23c'; c.fillRect(0, 0, w, 10); c.fillRect(0, h - 10, w, 10);
    c.save(); c.translate(w / 2, h / 2); c.rotate(-Math.PI / 2); text(c, 'MERIDIAN', 0, -14, 46, '#efe6cf'); text(c, 'DOWNTOWN  DISTRICT', 0, 30, 15, '#d9a23c'); c.restore();
  },
  banner_b(c, w, h) {
    c.fillStyle = '#8c3a1a'; c.fillRect(0, 0, w, h); c.fillStyle = '#efe6cf'; c.beginPath(); c.arc(w / 2, 52, 30, 0, 7); c.fill();
    c.fillStyle = '#8c3a1a'; c.beginPath(); c.arc(w / 2 + 10, 46, 26, 0, 7); c.fill();
    c.save(); c.translate(w / 2, h / 2 + 30); c.rotate(-Math.PI / 2); text(c, 'NIGHT MARKET', 0, -12, 26, '#efe6cf'); text(c, 'fridays on 4th', 0, 22, 17, '#e8b878', 'center', 'italic'); c.restore();
  },
  stickers(c, w, h, r) {
    c.clearRect(0, 0, w, h);
    const cols = ['#e8e2d2', '#d8c84a', '#c8402c', '#2a6aa8', '#1c1c1c', '#e07a2a', '#58a868', '#d8d8d8'];
    for (let i = 0; i < 16; i++) {
      const x = (i % 4) * 64 + 32, y = Math.floor(i / 4) * 64 + 32, col = r.pick(cols), ink = col === '#1c1c1c' || col === '#2a6aa8' || col === '#c8402c' ? '#eee' : '#181818';
      c.save(); c.translate(x, y); c.rotate(r.range(-0.2, 0.2)); c.fillStyle = col;
      if (i % 4 === 1) { c.beginPath(); c.arc(0, 0, 25, 0, 7); c.fill(); } else c.fillRect(-27, i % 4 === 2 ? -15 : -24, 54, i % 4 === 2 ? 30 : 48);
      c.fillStyle = ink; c.fillRect(-18, -8, 36, 5); c.fillRect(-18, 2, r.range(14, 34), 4); if (i % 4 !== 2) c.fillRect(-18, 11, r.range(10, 30), 3);
      // torn corner, scuffs
      c.globalCompositeOperation = 'destination-out';
      if (r.chance(0.6)) { c.beginPath(); const sx = r.pick([-1, 1]), sy = r.pick([-1, 1]); c.moveTo(sx * 30, sy * 30); c.lineTo(sx * r.range(4, 18), sy * 30); c.lineTo(sx * 30, sy * r.range(2, 16)); c.fill(); }
      for (let k = 0; k < 5; k++) { c.fillStyle = `rgba(0,0,0,${r.range(0.3, 0.9)})`; c.fillRect(r.range(-26, 20), r.range(-24, 22), r.range(3, 12), r.range(1, 3)); }
      c.restore();
    }
  },
  cart_menu(c, w, h) {
    c.fillStyle = '#16120e'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e8b030'; c.lineWidth = 5; c.strokeRect(5, 5, w - 10, h - 10);
    text(c, 'HOT DOGS', 128, 44, 46, '#ffd24a'); text(c, 'PRETZELS', 384, 44, 46, '#ff7a4a');
    text(c, 'sausage 5 · kraut 1 · soda 2', 128, 94, 19, '#f2ead8'); text(c, 'hot coffee 2 · cocoa 3', 384, 94, 19, '#f2ead8');
  },
  canopy(c, w, h) { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#d8d0bc' : '#b02a1e'; c.fillRect(i * 32, 0, 32, h); } },
  shed(c, w, h) {
    c.fillStyle = '#1f3b2c'; c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 128) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x, 0, 2, h); }
    text(c, 'POST NO BILLS', 128, 38, 30, 'rgba(232,226,208,0.82)'); text(c, 'POST NO BILLS', 384, 92, 30, 'rgba(232,226,208,0.7)');
    text(c, 'HARBORLINE SCAFFOLD', 372, 30, 16, 'rgba(232,226,208,0.6)'); text(c, 'SIDEWALK SHED 0417', 140, 98, 15, 'rgba(232,226,208,0.55)');
  },
  permit(c, w, h) { c.fillStyle = '#e6e3d8'; c.fillRect(0, 0, w, h); c.fillStyle = '#1b3f6b'; c.fillRect(0, 0, w, 30); text(c, 'WORK PERMIT', w / 2, 16, 20, '#fff'); for (let y = 44; y < h - 8; y += 11) { c.fillStyle = '#444'; c.fillRect(14, y, 150 + ((y * 13) % 70), 3); } },
  crate_label(c, w, h) { c.fillStyle = '#d8cfae'; c.fillRect(0, 0, w, h); text(c, 'TIDEWATER', w / 2, 40, 40, '#2a5a34'); text(c, 'PRODUCE · KEEP COOL', w / 2, 88, 18, '#333'); },
  bills(c, w, h, r) {
    c.fillStyle = '#2a2622'; c.fillRect(0, 0, w, h);
    const cols = ['#d8c84a', '#c8402c', '#e8e2d2', '#2a6aa8', '#e07a2a', '#1c1c1c', '#b8b0a0', '#7a3a8a'];
    for (let i = 0; i < 22; i++) {
      const pw = r.range(60, 100), ph = pw * r.range(1.25, 1.5), x = r.range(-10, w - pw + 10), y = r.range(-10, h - ph + 20), col = r.pick(cols), ink = col === '#1c1c1c' || col === '#2a6aa8' || col === '#7a3a8a' || col === '#c8402c' ? '#eee' : '#161616';
      c.save(); c.translate(x + pw / 2, y + ph / 2); c.rotate(r.range(-0.06, 0.06)); c.fillStyle = col; c.fillRect(-pw / 2, -ph / 2, pw, ph);
      c.fillStyle = ink; c.fillRect(-pw * 0.38, -ph * 0.36, pw * 0.76, ph * 0.14); c.beginPath(); c.arc(0, 0, pw * 0.22, 0, 7); c.fill();
      for (let k = 0; k < 3; k++) c.fillRect(-pw * 0.38, ph * 0.24 + k * ph * 0.07, pw * r.range(0.4, 0.76), ph * 0.03);
      if (r.chance(0.5)) { c.fillStyle = '#2a2622'; c.beginPath(); c.moveTo(-pw / 2, ph / 2); c.lineTo(-pw / 2 + r.range(10, 40), ph / 2); c.lineTo(-pw / 2, ph / 2 - r.range(20, 60)); c.fill(); }
      c.restore();
    }
  },
};

function paperBox(c, w, h, bg, ink, l1, l2, l3) {
  c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = ink; c.fillRect(0, 0, w, 24); c.fillRect(0, h - 70, w, 70);
  text(c, l1, w / 2, 86, 54, ink); text(c, l2, w / 2, 160, 78, ink); c.fillRect(30, 214, w - 60, 4);
  text(c, l3, w / 2, 250, 18, '#222'); text(c, 'PULL', w / 2, h - 36, 34, bg);
}

export function makeAtlas(G, rng) {
  const cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d');
  c.fillStyle = '#777'; c.fillRect(0, 0, S, S);
  for (const [name, [x, y, w, h]] of Object.entries(REGIONS)) {
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y);
    if (!ALPHA.has(name)) { c.fillStyle = '#888'; c.fillRect(0, 0, w, h); }
    else c.clearRect(0, 0, w, h);
    (DRAW[name] || DRAW2[name])(c, w, h, rng.fork('draw_' + name));
    if (name === 'streaks') { c.restore(); continue; }
    // grime: blotches, rain streaks and scuffs so nothing reads as freshly printed
    const r = rng.fork('grime_' + name), n = Math.round((w * h) / 9000);
    for (let i = 0; i < n; i++) {
      const gx = r() * w, gy = r() * h, rad = r.range(10, 70);
      const g = c.createRadialGradient(gx, gy, 0, gx, gy, rad); const a = r.range(0.08, 0.26);
      g.addColorStop(0, `rgba(40,34,26,${a})`); g.addColorStop(1, 'rgba(40,34,26,0)'); c.fillStyle = g; c.fillRect(gx - rad, gy - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < n * 0.6; i++) { const gx = r() * w, gy = r() * h * 0.7, len = r.range(20, h * 0.5); c.fillStyle = `rgba(30,26,22,${r.range(0.07, 0.2)})`; c.fillRect(gx, gy, r.range(1, 4), len); }
    for (let i = 0; i < n * 0.5; i++) { c.strokeStyle = `rgba(230,225,215,${r.range(0.05, 0.18)})`; c.lineWidth = r.range(0.6, 2); const gx = r() * w, gy = r() * h; c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx + r.range(-40, 40), gy + r.range(-14, 14)); c.stroke(); }
    c.restore();
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16;
  const mat = new THREE.MeshStandardMaterial({ map: tex, color: 0xb4b0a8, roughness: 0.42, metalness: 0, alphaTest: 0.3 });
  mat.name = 'props_atlas';
  const lit = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 1.5, color: 0x222222, roughness: 0.3 });
  lit.name = 'props_atlas_lit'; lit.userData.noShadow = true;
  // time of day: unlit in daylight, when the panel is just a print in the sun
  G.tod?.on((p) => { const g = p.glow.props; lit.emissiveIntensity = 1.5 * g; lit.color.set(0x222222).lerp(new THREE.Color(0xb4b0a8), 1 - g); }, 'props lit panels');
  // quad(name, w, h) -> PlaneGeometry facing +Z with the region's UVs. inset trims the border (0..0.5).
  function quad(name, w, h, crop) {
    const [x, y, rw, rh] = REGIONS[name];
    const g = new THREE.PlaneGeometry(w, h);
    let u0 = x / S, u1 = (x + rw) / S, v1 = 1 - y / S, v0 = 1 - (y + rh) / S;
    if (crop) { const du = u1 - u0, dv = v1 - v0; u1 = u0 + du * crop[2]; u0 = u0 + du * crop[0]; v1 = v0 + dv * crop[3]; v0 = v0 + dv * crop[1]; }
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
    return g;
  }
  // blended decal (dirt runs, rust, stickers): same sheet, soft alpha, never writes depth
  const decal = new THREE.MeshStandardMaterial({ map: tex, color: 0xb4b0a8, roughness: 0.5, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  decal.name = 'props_decal'; decal.userData.noShadow = true;
  // map a geometry's existing 0..1 UVs into a region (crop as for quad)
  function remap(g, name, crop) {
    const [x, y, rw, rh] = REGIONS[name];
    let u0 = x / S, u1 = (x + rw) / S, v1 = 1 - y / S, v0 = 1 - (y + rh) / S;
    if (crop) { const du = u1 - u0, dv = v1 - v0; u1 = u0 + du * crop[2]; u0 = u0 + du * crop[0]; v1 = v0 + dv * crop[3]; v0 = v0 + dv * crop[1]; }
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
    return g;
  }
  return { tex, mat, lit, decal, quad, remap, REGIONS };
}

// ---- foliage ---------------------------------------------------------------------------------
function leaf(c, x, y, len, ang, col, vein) {
  c.save(); c.translate(x, y); c.rotate(ang);
  c.fillStyle = col; c.beginPath(); c.moveTo(0, 0);
  c.bezierCurveTo(len * 0.25, -len * 0.34, len * 0.75, -len * 0.3, len, 0); c.bezierCurveTo(len * 0.75, len * 0.3, len * 0.25, len * 0.34, 0, 0); c.fill();
  c.strokeStyle = vein; c.lineWidth = Math.max(1, len * 0.04); c.beginPath(); c.moveTo(0, 0); c.lineTo(len * 0.92, 0); c.stroke();
  c.restore();
}
// wet late-autumn leaves: dark ochre to rot brown (they are soaked, and only a lamp makes them read as gold)
const AUTUMN = ['#7a5c18', '#8c6a1e', '#644414', '#553112', '#4a4418', '#70501c', '#4e3814', '#86702a', '#3a2610'];
const GREEN = ['#1f3a1c', '#2a4a22', '#33562a', '#243f20', '#3c5f2e', '#1a301a'];

// A spray of twigs fanning up from the bottom centre of a tile, with a sparse scatter of leaves.
function spray(c, r, x0, y0, T, leaves, palette, twigCol) {
  c.save(); c.translate(x0, y0); c.lineCap = 'round';
  const tips = [];
  const grow = (x, y, ang, len, w, depth) => {
    const steps = 4; let px = x, py = y, a = ang;
    for (let i = 0; i < steps; i++) {
      a += r.range(-0.22, 0.22);
      const nx = px + Math.sin(a) * len / steps, ny = py - Math.cos(a) * len / steps;
      // Twigs are drawn thick enough (never under 8 px of a 1024 tile, about 15 mm on a 2 m card) to
      // survive the alpha test as a clean dark line from across the street, and there are fewer of them.
      c.strokeStyle = twigCol; c.lineWidth = Math.max(8, w * (1 - i / steps * 0.45)); c.beginPath(); c.moveTo(px, py); c.lineTo(nx, ny); c.stroke();
      px = nx; py = ny;
      if (depth < 2 && i > 0 && r.chance(0.75)) grow(px, py, a + r.pick([-1, 1]) * r.range(0.4, 0.95), len * r.range(0.5, 0.75), w * 0.62, depth + 1);
      if (depth >= 1) tips.push([px, py, a]);
    }
    if (depth < 2) { grow(px, py, a + r.range(-0.55, -0.2), len * 0.65, w * 0.62, depth + 1); grow(px, py, a + r.range(0.2, 0.55), len * 0.65, w * 0.62, depth + 1); }
  };
  grow(T / 2, T - 4, 0, T * 0.5, T * 0.024, 0);
  leaves = Math.round(leaves * 0.6);
  for (let i = 0; i < leaves; i++) {
    const t = r.pick(tips); if (!t) break;
    const col = r.pick(palette), len = T * r.range(0.05, 0.078);
    leaf(c, t[0] + r.range(-6, 6), t[1] + r.range(-6, 6), len, t[2] - Math.PI / 2 + r.range(-1.3, 1.3), col, 'rgba(40,28,12,0.6)');
  }
  c.restore();
}

export function makeFoliage(G, rng) {
  const T = 1024, cv = document.createElement('canvas'); cv.width = cv.height = T * 2; const c = cv.getContext('2d');
  c.clearRect(0, 0, T * 2, T * 2);
  const r = rng.fork('foliage');
  spray(c, r.fork('a'), 0, 0, T, 60, AUTUMN, '#0f0c09');        // tile 0: sparse autumn spray
  spray(c, r.fork('b'), T, 0, T, 7, AUTUMN, '#0f0c09');         // tile 1: bare wet twigs, a few leaves clinging on
  // tile 2: dense evergreen shrub mass
  { const q = r.fork('g'); c.save(); c.translate(0, T);
    for (let i = 0; i < 1500; i++) {
      const a = q() * Math.PI * 2, d = Math.sqrt(q()) * T * 0.46, x = T / 2 + Math.cos(a) * d, y = T * 0.52 + Math.sin(a) * d * 0.9;
      leaf(c, x, y, T * q.range(0.03, 0.055), q() * Math.PI * 2, q.pick(GREEN), 'rgba(10,20,8,0.5)');
    }
    c.restore(); }
  spray(c, r.fork('d'), T, T, T, 120, AUTUMN, '#0f0c09');       // tile 3: fuller autumn spray
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  // Lit only by real light: vertex colour carries the crown's own occlusion (dark interior), the sky
  // fill is turned well down, and the shading normal is the crown's outward direction on BOTH faces
  // of a card, so the side toward a street lamp lights up and the far side stays a dark wet mass.
  // Hard cut-out (alpha test), never blended and never alpha-to-coverage: the scene target has no
  // MSAA by default. The low threshold keeps a thin twig a solid line as the mips shrink it.
  const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.22, side: THREE.DoubleSide, roughness: 0.42, metalness: 0, vertexColors: true, color: 0xd8d0c8, envMapIntensity: 0.3 });
  mat.name = 'props_foliage';
  mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n\tnormal = normalize( vNormal );'); };
  mat.customProgramCacheKey = () => 'props_foliage_v2';
  // time of day: soaked twigs shine under a lamp; dry ones in full sun must not (they would glare white)
  G.tod?.on((p) => { mat.roughness = 0.95 - 0.53 * Math.min(1, p.wetness / 0.85); }, 'foliage');
  // card(tile, w, h): quad standing up from its bottom-centre origin, facing +Z
  function card(tile, w, h) {
    const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0);
    const u0 = (tile % 2) * 0.5, v0 = tile < 2 ? 0.5 : 0, uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * 0.5, v0 + uv.getY(i) * 0.5);
    return g;
  }
  return { tex, mat, card };
}

// Fallen leaves: 4 leaf shapes on one sheet; tinted per instance.
export function makeLeafSheet(G, rng) {
  const T = 256, cv = document.createElement('canvas'); cv.width = cv.height = T * 2; const c = cv.getContext('2d');
  const r = rng.fork('leafsheet');
  for (let i = 0; i < 4; i++) {
    const x = (i % 2) * T, y = Math.floor(i / 2) * T, R = T * 0.44;
    c.save(); c.translate(x + T / 2, y + T / 2); c.rotate(r.range(-0.5, 0.5));
    // outline: an ovate, pointed, slightly lopsided leaf (0, 1) or a five-lobed plane leaf (2, 3)
    c.beginPath();
    if (i < 2) {
      const w = i ? 0.5 : 0.62;
      c.moveTo(-R, 0); c.bezierCurveTo(-R * 0.75, -R * w, R * 0.2, -R * w * 1.05, R, 0); c.bezierCurveTo(R * 0.3, R * w * 0.9, -R * 0.7, R * w * 1.1, -R, 0);
    } else {
      const N = 60;
      for (let k = 0; k <= N; k++) {
        const a = (k / N) * Math.PI * 2, lobe = Math.pow(Math.abs(Math.cos(a * 2.5)), 0.7), tooth = 0.05 * Math.sin(a * 23 + i);
        const rad = R * (0.42 + 0.58 * lobe + tooth) * (0.82 + 0.18 * Math.cos(a));
        if (k) c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad * 0.92); else c.moveTo(Math.cos(a) * rad, Math.sin(a) * rad * 0.92);
      }
      c.closePath();
    }
    c.save(); c.clip();
    // tissue: light along the midrib, darker toward the rim, with rot spots and a soaked patch
    const g = c.createRadialGradient(0, 0, R * 0.1, 0, 0, R * 1.05); g.addColorStop(0, '#f2e6c8'); g.addColorStop(0.6, '#d9c090'); g.addColorStop(1, '#8a6a40');
    c.fillStyle = g; c.fillRect(-T, -T, T * 2, T * 2);
    for (let k = 0; k < 26; k++) { const a = r() * 7, d = Math.sqrt(r()) * R, rad = r.range(3, 16); const s = c.createRadialGradient(Math.cos(a) * d, Math.sin(a) * d, 0, Math.cos(a) * d, Math.sin(a) * d, rad); s.addColorStop(0, `rgba(60,36,16,${r.range(0.35, 0.8)})`); s.addColorStop(1, 'rgba(60,36,16,0)'); c.fillStyle = s; c.fillRect(-T, -T, T * 2, T * 2); }
    { const a = r() * 7, s = c.createRadialGradient(Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5, 0, Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5, R * 0.8); s.addColorStop(0, 'rgba(40,26,14,0.55)'); s.addColorStop(1, 'rgba(40,26,14,0)'); c.fillStyle = s; c.fillRect(-T, -T, T * 2, T * 2); }
    c.strokeStyle = 'rgba(70,46,24,0.85)'; c.lineCap = 'round';
    if (i < 2) {
      c.lineWidth = 3; c.beginPath(); c.moveTo(-R, 0); c.quadraticCurveTo(0, -4, R * 0.95, 0); c.stroke();
      for (let k = -3; k <= 3; k++) { c.lineWidth = 1.4; c.beginPath(); c.moveTo(k * R * 0.22, -2); c.quadraticCurveTo(k * R * 0.22 + R * 0.12, -R * 0.2, k * R * 0.22 + R * 0.3, -R * 0.5); c.moveTo(k * R * 0.22, 0); c.quadraticCurveTo(k * R * 0.22 + R * 0.12, R * 0.2, k * R * 0.22 + R * 0.3, R * 0.5); c.stroke(); }
    } else {
      for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; c.lineWidth = 2.6; c.beginPath(); c.moveTo(-R * 0.05, 0); c.lineTo(Math.cos(a) * R * 0.9, Math.sin(a) * R * 0.83); c.stroke(); for (const f of [0.4, 0.65]) for (const s of [-1, 1]) { c.lineWidth = 1.1; c.beginPath(); c.moveTo(Math.cos(a) * R * f, Math.sin(a) * R * f * 0.92); c.lineTo(Math.cos(a + s * 0.35) * R * (f + 0.25), Math.sin(a + s * 0.35) * R * (f + 0.25) * 0.92); c.stroke(); } }
    }
    c.restore();
    c.strokeStyle = 'rgba(50,32,16,0.9)'; c.lineWidth = 2; c.stroke(); // dark curled edge
    c.restore();
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.62, metalness: 0 });
  mat.name = 'props_leaf_litter';
  return { tex, mat };
}

// Chain-link: diamond mesh tile, 20 cm square, alpha blended so it thins out instead of vanishing.
export function makeChainlink() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d');
  c.clearRect(0, 0, 256, 256); c.lineWidth = 9; c.lineCap = 'round';
  for (const [col, off] of [['rgba(50,54,58,1)', 2.5], ['rgba(176,184,190,1)', 0]]) {
    c.strokeStyle = col;
    for (let i = -4; i < 8; i++) {
      c.beginPath(); c.moveTo(i * 64 + off, 0); c.lineTo(i * 64 + 256 + off, 256); c.stroke();
      c.beginPath(); c.moveTo(i * 64 + 256 + off, 0); c.lineTo(i * 64 + off, 256); c.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.08, depthWrite: false, side: THREE.DoubleSide, roughness: 0.4, metalness: 0.7 });
  mat.name = 'props_chainlink'; mat.userData.noShadow = true;
  return { tex, mat };
}
