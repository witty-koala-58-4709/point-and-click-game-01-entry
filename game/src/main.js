// The Lantern Keeper's Attic — an original point-and-click adventure.
// One painted attic at dusk. Marlow the keeper cannot light his lantern:
// the brass key is on the desk, the oil flask sleeps in the locked chest.
// Find the key, open the chest, take the oil, light the lantern.
// Everything is drawn on one canvas; no assets, no network, no libraries.

const W = 1280;
const H = 720;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// ---- game state ------------------------------------------------------------
const state = {
  key: false,        // brass key collected
  chestOpen: false,  // chest unlocked with the key
  flask: false,      // oil flask collected
  lit: false,        // lantern lit — the win
  dialogue: false,   // Marlow's speech bubble is open
  won: false,
  toast: '',
  toastUntil: 0,
  hover: null,       // hotspot id under the mouse
  sparkles: [],      // click sparkles {x, y, vx, vy, life, hue}
  motes: [],         // drifting dust motes
  t: 0,              // animation clock (seconds)
};

// Deterministic screenshot states, the same queries shots.json lists:
//   ?shot=start    — the attic as you find it
//   ?shot=play     — key taken, chest open, flask waiting
//   ?shot=dialogue— as play, with Marlow speaking
//   ?shot=end      — the lantern lit, the attic glowing
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const FIXED_T = shot ? 1.7 : null; // screenshots freeze the clock: same bytes every run
if (shot === 'play' || shot === 'dialogue') {
  state.key = true;
  state.chestOpen = true;
}
if (shot === 'dialogue') state.dialogue = true;
if (shot === 'end') {
  state.key = true;
  state.chestOpen = true;
  state.flask = true;
  state.lit = true;
  state.won = true;
}

// Dust motes are seeded, never random at draw time, so a frozen clock is a
// frozen picture.
for (let i = 0; i < 46; i++) {
  state.motes.push({
    x: (i * 271.7) % W,
    y: (i * 173.3) % 560 + 40,
    r: 1 + ((i * 7) % 3) * 0.7,
    drift: 0.4 + ((i * 13) % 10) / 14,
    phase: (i * 0.83) % (Math.PI * 2),
  });
}

// ---- hotspots ---------------------------------------------------------------
const HOTSPOTS = [
  { id: 'key',     label: 'Brass Key',  x: 928,  y: 388, w: 86, h: 44 },
  { id: 'chest',   label: 'Old Chest',  x: 148,  y: 428, w: 188, h: 118 },
  { id: 'lantern', label: 'Lantern',    x: 1148, y: 148, w: 82, h: 128 },
  { id: 'marlow',  label: 'Marlow',     x: 468,  y: 228, w: 134, h: 334 },
];

function hotspotAt(x, y) {
  for (const h of HOTSPOTS) {
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
  }
  return null;
}

function say(text, seconds = 3.2) {
  state.toast = text;
  state.toastUntil = state.t + seconds;
}

function burst(x, y, hue) {
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.3;
    state.sparkles.push({
      x, y,
      vx: Math.cos(a) * (30 + (i % 4) * 14),
      vy: Math.sin(a) * (30 + (i % 4) * 14) - 22,
      life: 0.9,
      hue,
    });
  }
}

// ---- clicking ---------------------------------------------------------------
function onClick(cx, cy) {
  const rect = canvas.getBoundingClientRect();
  const x = ((cx - rect.left) / rect.width) * W;
  const y = ((cy - rect.top) / rect.height) * H;
  const h = hotspotAt(x, y);
  if (!h) {
    state.dialogue = false;
    return;
  }
  if (h.id === 'key') {
    if (state.key) { say('The desk keeps its books now. The key is yours.'); return; }
    state.key = true;
    burst(x, y, 48);
    say('Brass Key — taken. Something in this attic is locked.');
  } else if (h.id === 'chest') {
    if (state.chestOpen) {
      if (!state.flask) {
        state.flask = true;
        burst(x, y, 200);
        say('Oil Flask — taken. The lantern is waiting.');
      } else say('The chest is empty now, save for dust and old letters.');
      return;
    }
    if (!state.key) {
      say('Locked tight. Something brass might open it.');
      burst(x, y, 0);
      return;
    }
    state.chestOpen = true;
    burst(x, y, 48);
    say('The key turns! Inside: an oil flask, full and waiting.');
  } else if (h.id === 'lantern') {
    if (state.lit) { say('The lantern burns steady and warm.'); return; }
    if (!state.flask) {
      say('The lantern is dry as bone. It needs oil.');
      return;
    }
    state.lit = true;
    state.won = true;
    burst(1189, 210, 45);
    say('The attic glows again.');
  } else if (h.id === 'marlow') {
    state.dialogue = !state.dialogue;
    if (state.dialogue) say('Marlow has something to say.');
  }
}

canvas.addEventListener('click', (e) => onClick(e.clientX, e.clientY));
canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * W;
  const y = ((e.clientY - rect.top) / rect.height) * H;
  const h = hotspotAt(x, y);
  state.hover = h ? h.id : null;
  canvas.style.cursor = h ? 'pointer' : 'default';
});

// ---- drawing helpers ---------------------------------------------------------
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}

function text(str, x, y, size, color, align = 'center', italic = false) {
  ctx.font = `${italic ? 'italic ' : ''}${size}px Georgia, 'Times New Roman', serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// ---- the painted attic -------------------------------------------------------
function drawRoom(t) {
  // Dusk wall: plum at the top, warm umber near the floor.
  const wall = ctx.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, '#2c2140');
  wall.addColorStop(0.55, '#4a2f3d');
  wall.addColorStop(1, '#5d3b2e');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, H);

  // Slanted roof beams, the attic's ribs.
  ctx.fillStyle = '#241a20';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(430, 0);
  ctx.lineTo(180, 210);
  ctx.lineTo(0, 210);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(W, 0);
  ctx.lineTo(W - 430, 0);
  ctx.lineTo(W - 180, 210);
  ctx.lineTo(W, 210);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(216, 178, 120, 0.28)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(430, 0);
  ctx.lineTo(180, 210);
  ctx.moveTo(W - 430, 0);
  ctx.lineTo(W - 180, 210);
  ctx.stroke();

  // Plank floor.
  ctx.fillStyle = '#6b4426';
  ctx.fillRect(0, 560, W, 160);
  ctx.strokeStyle = 'rgba(30, 16, 8, 0.55)';
  ctx.lineWidth = 2;
  for (let y = 588; y < H; y += 28) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(30, 16, 8, 0.30)';
  for (let x = 90; x < W; x += 190) {
    ctx.beginPath();
    ctx.moveTo(x, 560);
    ctx.lineTo(x - 24, H);
    ctx.stroke();
  }

  // Woven rug, faded red with a gold border.
  ctx.fillStyle = '#7e2f28';
  rr(400, 585, 480, 108, 10);
  ctx.fill();
  ctx.strokeStyle = '#c9a24d';
  ctx.lineWidth = 4;
  rr(414, 597, 452, 84, 8);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(201, 162, 77, 0.5)';
  ctx.lineWidth = 2;
  rr(432, 611, 416, 56, 6);
  ctx.stroke();

  drawWindow(t);
}

function drawWindow(t) {
  // Window frame, upper left, looking out on a moonlit hill.
  ctx.fillStyle = '#1d1420';
  rr(84, 64, 252, 244, 8);
  ctx.fill();
  const sky = ctx.createLinearGradient(0, 76, 0, 296);
  sky.addColorStop(0, '#1b2a52');
  sky.addColorStop(1, '#7a5a78');
  ctx.fillStyle = sky;
  ctx.fillRect(96, 76, 228, 220);
  // Stars.
  ctx.fillStyle = '#f4ead2';
  const stars = [[120, 100], [160, 88], [210, 108], [280, 92], [300, 140], [140, 150], [250, 170], [190, 200], [110, 210], [300, 220]];
  for (const [sx, sy] of stars) {
    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 1.3 + sx);
    ctx.fillRect(sx, sy, 2.5, 2.5);
  }
  ctx.globalAlpha = 1;
  // Moon.
  ctx.fillStyle = '#f2e7c9';
  ellipse(262, 132, 30, 30);
  ctx.fill();
  ctx.fillStyle = '#d9cba6';
  ellipse(252, 124, 7, 7);
  ctx.fill();
  ellipse(272, 142, 5, 5);
  ctx.fill();
  // Distant hills.
  ctx.fillStyle = '#2c2140';
  ctx.beginPath();
  ctx.moveTo(96, 296);
  ctx.quadraticCurveTo(180, 236, 260, 282);
  ctx.quadraticCurveTo(300, 300, 324, 296);
  ctx.lineTo(324, 296);
  ctx.closePath();
  ctx.fill();
  // Mullions.
  ctx.fillStyle = '#1d1420';
  ctx.fillRect(206, 76, 8, 220);
  ctx.fillRect(96, 182, 228, 8);
  // Sill and a small potted plant.
  ctx.fillStyle = '#3a2a22';
  ctx.fillRect(76, 296, 268, 14);
  ctx.fill();
  ctx.fillStyle = '#8a4a2e';
  ctx.beginPath();
  ctx.moveTo(300, 296);
  ctx.lineTo(308, 268);
  ctx.lineTo(332, 268);
  ctx.lineTo(340, 296);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5d7a44';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(320, 268);
  ctx.quadraticCurveTo(306, 244, 296, 250);
  ctx.moveTo(320, 268);
  ctx.quadraticCurveTo(320, 238, 312, 232);
  ctx.moveTo(320, 268);
  ctx.quadraticCurveTo(336, 242, 346, 250);
  ctx.stroke();
}

// ---- furniture ----------------------------------------------------------------
function drawDesk(t) {
  // A heavy oak desk on the right, books and a candle on it.
  ctx.fillStyle = '#4a2c17';
  ctx.fillRect(860, 424, 330, 16);
  ctx.fillStyle = '#3a2110';
  ctx.fillRect(878, 440, 18, 120);
  ctx.fillRect(1154, 440, 18, 120);
  ctx.fillStyle = '#5d3a1e';
  ctx.fillRect(896, 440, 258, 10);
  // Stack of books, to the right of the key's place on the desk.
  const books = [
    ['#7e2f28', 1010, 396, 74, 28],
    ['#2f4a5d', 1014, 372, 66, 24],
    ['#4a5d2f', 1018, 352, 58, 20],
  ];
  for (const [c, bx, by, bw, bh] of books) {
    ctx.fillStyle = c;
    rr(bx, by, bw, bh, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(240, 220, 170, 0.85)';
    ctx.fillRect(bx + 6, by + 5, 4, bh - 10);
  }
  // A candle, unlit until the end.
  ctx.fillStyle = '#efe3c2';
  ctx.fillRect(1108, 388, 12, 36);
  ctx.fillStyle = '#c9a24d';
  ctx.fillRect(1104, 424, 20, 6);
  if (state.lit) {
    const flick = 0.8 + 0.2 * Math.sin(t * 9);
    ctx.fillStyle = `rgba(255, 190, 80, ${0.85 * flick})`;
    ellipse(1114, 378, 5, 9);
    ctx.fill();
  }
  // The brass key — the first thing to find.
  if (!state.key) {
    const bob = Math.sin(t * 2.2) * 2;
    const pulse = 0.55 + 0.45 * Math.sin(t * 3);
    ctx.save();
    ctx.shadowColor = `rgba(255, 205, 90, ${0.5 + 0.4 * pulse})`;
    ctx.shadowBlur = 16;
    ctx.strokeStyle = '#e8b64a';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(952, 402 + bob, 10, 0, Math.PI * 2);
    ctx.moveTo(962, 402 + bob);
    ctx.lineTo(1002, 402 + bob);
    ctx.moveTo(988, 402 + bob);
    ctx.lineTo(988, 412 + bob);
    ctx.moveTo(998, 402 + bob);
    ctx.lineTo(998, 412 + bob);
    ctx.stroke();
    ctx.restore();
  }
}

function drawChest(t) {
  // The old chest under the window.
  const x = 148, y = 428, w = 188, h = 112;
  ctx.fillStyle = '#4a2c14';
  rr(x, y + 22, w, h - 22, 6);
  ctx.fill();
  // Lid: closed, or standing open behind the chest.
  ctx.fillStyle = '#5d3a1c';
  if (state.chestOpen) {
    rr(x + 6, y - 12, w - 12, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#2c2c30';
    ctx.fillRect(x + 32, y - 12, 10, 34);
    ctx.fillRect(x + w - 42, y - 12, 10, 34);
  } else {
    rr(x, y, w, 40, 10);
    ctx.fill();
  }
  // Iron bands and lock.
  ctx.fillStyle = '#2c2c30';
  ctx.fillRect(x + 26, y + 18, 10, h - 18);
  ctx.fillRect(x + w - 36, y + 18, 10, h - 18);
  if (!state.chestOpen) {
    ctx.fillStyle = '#c9a24d';
    rr(x + w / 2 - 13, y + 30, 26, 30, 5);
    ctx.fill();
    ctx.fillStyle = '#2c2c30';
    ellipse(x + w / 2, y + 42, 4, 4);
    ctx.fill();
    ctx.fillRect(x + w / 2 - 2, y + 42, 4, 10);
  }
  // Inside: the oil flask, glinting, until it is taken.
  if (state.chestOpen && !state.flask) {
    const glow = 0.5 + 0.5 * Math.sin(t * 3);
    ctx.save();
    ctx.shadowColor = `rgba(140, 220, 255, ${0.4 + 0.4 * glow})`;
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#3f6d7a';
    rr(x + 78, y + 62, 32, 44, 8);
    ctx.fill();
    ctx.fillStyle = '#7fb8c9';
    ctx.fillRect(x + 88, y + 52, 12, 12);
    ctx.restore();
  }
}

function drawDoorAndLantern(t) {
  // An arched door on the right wall; the lantern hangs beside it.
  ctx.fillStyle = '#33241c';
  ctx.beginPath();
  ctx.moveTo(1080, 560);
  ctx.lineTo(1080, 210);
  ctx.quadraticCurveTo(1170, 130, 1260, 210);
  ctx.lineTo(1260, 560);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#1d1420';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.fillStyle = '#c9a24d';
  ellipse(1104, 392, 6, 6);
  ctx.fill();
  // Hook and chain.
  ctx.strokeStyle = '#2c2c30';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(1189, 148);
  ctx.lineTo(1189, 176);
  ctx.stroke();
  // The lantern itself.
  const sway = state.lit ? Math.sin(t * 1.4) * 2 : Math.sin(t * 0.8) * 3;
  const lx = 1189 + sway;
  ctx.fillStyle = '#1d1420';
  rr(lx - 26, 176, 52, 74, 8);
  ctx.fill();
  ctx.fillStyle = state.lit ? '#ffd98a' : '#3a3430';
  rr(lx - 18, 186, 36, 54, 6);
  ctx.fill();
  ctx.strokeStyle = '#c9a24d';
  ctx.lineWidth = 3;
  rr(lx - 26, 176, 52, 74, 8);
  ctx.stroke();
  ctx.fillStyle = '#c9a24d';
  ctx.fillRect(lx - 8, 168, 16, 10);
  if (state.lit) {
    const flick = 0.85 + 0.15 * Math.sin(t * 7 + 1);
    const glow = ctx.createRadialGradient(lx, 213, 8, lx, 213, 190);
    glow.addColorStop(0, `rgba(255, 205, 110, ${0.5 * flick})`);
    glow.addColorStop(1, 'rgba(255, 205, 110, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lx - 190, 23, 380, 380);
    ctx.fillStyle = '#fff2c9';
    ellipse(lx, 213, 10, 14);
    ctx.fill();
  } else {
    const pulse = 0.5 + 0.5 * Math.sin(t * 3);
    ctx.save();
    ctx.strokeStyle = `rgba(255, 205, 90, ${0.25 + 0.35 * pulse})`;
    ctx.lineWidth = 2;
    rr(lx - 30, 172, 60, 82, 10);
    ctx.stroke();
    ctx.restore();
  }
}

// ---- Marlow, the keeper -------------------------------------------------------
function drawMarlow(t) {
  const bob = Math.sin(t * 1.6) * 1.5;
  const x = 535, y = 562 + bob;
  // Cloak.
  ctx.fillStyle = '#3d4a6b';
  ctx.beginPath();
  ctx.moveTo(x - 52, y);
  ctx.quadraticCurveTo(x - 58, y - 150, x - 26, y - 196);
  ctx.lineTo(x + 26, y - 196);
  ctx.quadraticCurveTo(x + 58, y - 150, x + 52, y);
  ctx.closePath();
  ctx.fill();
  // Cloak trim and clasp.
  ctx.strokeStyle = '#c9a24d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 52, y);
  ctx.quadraticCurveTo(x - 58, y - 150, x - 26, y - 196);
  ctx.moveTo(x + 52, y);
  ctx.quadraticCurveTo(x + 58, y - 150, x + 26, y - 196);
  ctx.stroke();
  ctx.fillStyle = '#c9a24d';
  ellipse(x, y - 188, 7, 7);
  ctx.fill();
  // Head and beard.
  ctx.fillStyle = '#e8c39a';
  ellipse(x, y - 214, 24, 26);
  ctx.fill();
  ctx.fillStyle = '#e8e4da';
  ctx.beginPath();
  ctx.moveTo(x - 22, y - 208);
  ctx.quadraticCurveTo(x - 24, y - 168, x, y - 162);
  ctx.quadraticCurveTo(x + 24, y - 168, x + 22, y - 208);
  ctx.quadraticCurveTo(x, y - 196, x - 22, y - 208);
  ctx.closePath();
  ctx.fill();
  // Wide-brim hat.
  ctx.fillStyle = '#2c3350';
  ellipse(x, y - 232, 46, 10);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 26, y - 232);
  ctx.quadraticCurveTo(x - 24, y - 262, x, y - 264);
  ctx.quadraticCurveTo(x + 24, y - 262, x + 26, y - 232);
  ctx.closePath();
  ctx.fill();
  // Eyes: closed in a smile once the lantern burns.
  ctx.fillStyle = '#241a20';
  if (state.lit) {
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#241a20';
    ctx.beginPath();
    ctx.arc(x - 9, y - 216, 4, Math.PI, 0);
    ctx.arc(x + 9, y - 216, 4, Math.PI, 0);
    ctx.stroke();
  } else {
    ellipse(x - 9, y - 218, 2.5, 3.5);
    ctx.fill();
    ellipse(x + 9, y - 218, 2.5, 3.5);
    ctx.fill();
  }
  // Walking stick.
  ctx.strokeStyle = '#6b4426';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x + 58, y - 190);
  ctx.lineTo(x + 62, y);
  ctx.stroke();
  ctx.fillStyle = '#c9a24d';
  ellipse(x + 58, y - 192, 7, 7);
  ctx.fill();
}

// ---- overlays: hotspots, inventory, dialogue ----------------------------------
function drawHotspotGlows(t) {
  for (const h of HOTSPOTS) {
    if (h.id === 'key' && state.key) continue;
    const hovered = state.hover === h.id;
    const pulse = 0.45 + 0.4 * Math.sin(t * 2.6 + h.x);
    ctx.save();
    ctx.strokeStyle = hovered
      ? 'rgba(255, 220, 120, 0.95)'
      : `rgba(255, 205, 90, ${pulse})`;
    ctx.lineWidth = hovered ? 4 : 2.5;
    ctx.setLineDash([10, 7]);
    ctx.lineDashOffset = -t * 14;
    rr(h.x - 6, h.y - 6, h.w + 12, h.h + 12, 12);
    ctx.stroke();
    ctx.restore();
    if (hovered) {
      ctx.font = 'italic 17px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const tw = ctx.measureText(h.label).width + 22;
      const tx = Math.min(Math.max(h.x + h.w / 2, tw / 2 + 8), W - tw / 2 - 8);
      const ty = h.y - 22;
      ctx.fillStyle = 'rgba(20, 12, 22, 0.88)';
      rr(tx - tw / 2, ty - 14, tw, 28, 8);
      ctx.fill();
      ctx.fillStyle = '#f2dfae';
      ctx.fillText(h.label, tx, ty + 1);
    }
  }
}

function drawInventory() {
  // Inventory strip: two slots, Brass Key and Oil Flask.
  const bx = 440, by = 640, bw = 400, bh = 62;
  ctx.fillStyle = 'rgba(18, 12, 20, 0.82)';
  rr(bx, by, bw, bh, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(201, 162, 77, 0.6)';
  ctx.lineWidth = 2;
  rr(bx, by, bw, bh, 10);
  ctx.stroke();
  text('INVENTORY', bx + 14, by + 18, 13, '#c9a24d', 'left');
  const slots = [
    { x: bx + 118, got: state.key, name: 'Brass Key' },
    { x: bx + 258, got: state.flask, name: 'Oil Flask' },
  ];
  for (const s of slots) {
    ctx.fillStyle = s.got ? 'rgba(201, 162, 77, 0.22)' : 'rgba(255, 255, 255, 0.05)';
    rr(s.x, by + 10, 118, 42, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(201, 162, 77, 0.45)';
    ctx.lineWidth = 1.5;
    rr(s.x, by + 10, 118, 42, 8);
    ctx.stroke();
    if (s.got) {
      if (s.name === 'Brass Key') {
        ctx.strokeStyle = '#e8b64a';
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(s.x + 16, by + 31, 7, 0, Math.PI * 2);
        ctx.moveTo(s.x + 23, by + 31);
        ctx.lineTo(s.x + 34, by + 31);
        ctx.moveTo(s.x + 30, by + 31);
        ctx.lineTo(s.x + 30, by + 38);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#3f6d7a';
        rr(s.x + 10, by + 18, 18, 26, 5);
        ctx.fill();
        ctx.fillStyle = '#7fb8c9';
        ctx.fillRect(s.x + 15, by + 13, 8, 7);
      }
      text(s.name, s.x + 74, by + 31, 14, '#f2dfae');
    } else {
      text('— empty —', s.x + 59, by + 31, 13, 'rgba(216, 201, 163, 0.5)');
    }
  }
}

function drawDialogue() {
  if (!state.dialogue) return;
  // Marlow speaks. One line, the game's only dialogue.
  const bx = 396, by = 96, bw = 480, bh = 96;
  ctx.fillStyle = 'rgba(248, 240, 218, 0.96)';
  rr(bx, by, bw, bh, 14);
  ctx.fill();
  ctx.strokeStyle = '#c9a24d';
  ctx.lineWidth = 2;
  rr(bx, by, bw, bh, 14);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(520, by + bh - 2);
  ctx.lineTo(536, by + bh + 18);
  ctx.lineTo(556, by + bh - 2);
  ctx.closePath();
  ctx.fillStyle = 'rgba(248, 240, 218, 0.96)';
  ctx.fill();
  text('\u201cThe dark is only a door', 636, by + 28, 21, '#2c2140', 'center', true);
  text('that hasn\u2019t been opened yet.\u201d', 636, by + 58, 21, '#2c2140', 'center', true);
  text('— Marlow', 636, by + 82, 13, '#7a5a48', 'center', true);
}

function drawChrome(t) {
  // Objective line, top centre.
  ctx.fillStyle = 'rgba(18, 12, 20, 0.72)';
  rr(400, 10, 480, 34, 10);
  ctx.fill();
  text(
    state.won ? 'The attic glows again.' : 'Light the lantern before night falls.',
    640, 28, 18, '#f2dfae',
  );
  // Toast: the game's running narration, above the inventory.
  if (state.toast && state.t < state.toastUntil) {
    ctx.font = 'italic 19px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(state.toast).width + 30;
    ctx.fillStyle = 'rgba(18, 12, 20, 0.8)';
    rr(640 - tw / 2, 596, tw, 32, 9);
    ctx.fill();
    ctx.fillStyle = '#f2dfae';
    ctx.fillText(state.toast, 640, 613);
  }
  // Win banner, once the lantern burns.
  if (state.won) {
    ctx.fillStyle = 'rgba(24, 14, 8, 0.55)';
    ctx.fillRect(0, 300, W, 74);
    ctx.fillStyle = '#ffd98a';
    ctx.font = '38px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('The attic glows again.', 640, 326);
    ctx.font = 'italic 18px Georgia, serif';
    ctx.fillStyle = '#f2dfae';
    ctx.fillText('Marlow smiles. Night can wait a little longer.', 640, 358);
  }
}

function drawAtmosphere(t, dt) {
  // Dust motes, always drifting.
  for (const m of state.motes) {
    const y = m.y + Math.sin(t * m.drift + m.phase) * 8;
    ctx.globalAlpha = 0.25 + 0.2 * Math.sin(t * 0.9 + m.phase);
    ctx.fillStyle = state.lit ? '#ffe9b0' : '#cfd6e8';
    ellipse(m.x, y, m.r, m.r);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Warm wash over the whole room once the lantern burns.
  if (state.lit) {
    const wash = ctx.createRadialGradient(1189, 213, 40, 640, 360, 760);
    wash.addColorStop(0, 'rgba(255, 196, 96, 0.20)');
    wash.addColorStop(1, 'rgba(255, 196, 96, 0)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, W, H);
  }
  // Click sparkles.
  for (let i = state.sparkles.length - 1; i >= 0; i--) {
    const s = state.sparkles[i];
    s.life -= dt;
    if (s.life <= 0) { state.sparkles.splice(i, 1); continue; }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 60 * dt;
    ctx.globalAlpha = Math.max(0, s.life);
    ctx.fillStyle = `hsl(${s.hue}, 90%, 65%)`;
    ellipse(s.x, s.y, 3, 3);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---- frame --------------------------------------------------------------------
function render(t, dt) {
  ctx.clearRect(0, 0, W, H);
  drawRoom(t);
  drawChest(t);
  drawDesk(t);
  drawMarlow(t);
  drawDoorAndLantern(t);
  drawAtmosphere(t, dt);
  drawHotspotGlows(t);
  drawInventory();
  drawDialogue();
  drawChrome(t);
}

function frame(now) {
  const t = FIXED_T !== null ? FIXED_T : now / 1000;
  const dt = FIXED_T !== null ? 0 : 0.016;
  state.t = t;
  render(t, dt);
  if (FIXED_T === null) requestAnimationFrame(frame);
}

if (FIXED_T !== null) {
  state.t = FIXED_T;
  render(FIXED_T, 0);
} else {
  requestAnimationFrame(frame);
}

// For the play-tests: the state and the hotspot table, nothing else.
window.__game = { state, HOTSPOTS, hotspotAt, onClick };
