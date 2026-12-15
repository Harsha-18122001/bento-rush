import * as THREE from './three.module.min.js';

/* ------------------------------------------------------------------ data */
const RS = .68, RO = { x: -48, y: -77 }, ITEM_SIZE = 66;
const NAMES = ["Candle","Clock","Frame","Plant","Slippers","Book","Fruit","Cup","Basket","Tissues","Lamp","Teapot","Teddy","Duck","Can","Vase","Camera","Phones","Globe","Umbrella","Cookies","Backpack","Train","Radio",
"Salt","Pepper","Bottle","Mug","Teapot","Pan","Pot","Whisk","Spoon","Roller","Toaster","Microwave","Kettle","Blender","Bread","Jam","Tomato","Corn","Lemon","Pumpkin","Apron","Mitt","Board","Towel","Colander","Grater","Ladle","Spatula","Tin can","Egg box","Eggs","Juice","Milk","Coffee","Mixer","Waffles","Cupcake","Donut","Pie","Bananas","Carrots","Melon","Broccoli","Mushroom","Garlic","Onion","Cookies","Cutter",
"Cutlery","Plate","Soup","Wine","Lemonade","Sugar","Butter","Chili","Apple","Berry","Pineapple","Cheese","Croissant","Pizza","Burger","Ice cream","Chocolate","Salad","Ketchup","Honey","Tea cup","Napkins","Timer","Sponge",
"Teddy","Train","Duck","Blocks","Top","Rocket","Robot","Yo-yo","Kite","Jack","Drum","Xylophone","Horse","Doll","Car","Ball","Puzzle","Piggy","Piano","Scope","Bricks","Boat","Puppet","Music",
"Trowel","Gloves","Pot","Hose","Seeds","Sunflower","Tulips","Cactus","Orchid","Fern","Bonsai","Feeder","Barrow","Shears","Spray","Soil","Tomatoes","Berries","Pumpkin","Can","Sun hat","Boots","Ladybug","Twine",
"Birdhouse","Gnome","Labels","Rake","Seedlings","Basket","Lavender","Roses","Daisies","Mushroom","Snail","Butterfly","Compost","Honey","Tomato","Chilli","Lettuce","Cherries","Apples","Lantern","Chimes","Beehive","Carrots","Pickles"];
const KITCHEN_FIRST = 24, TOY_FIRST = 96, GREEN_FIRST = 120;
const ITEMS_PER_LEVEL = [15,18,21,24,20, 30,34,38,42,56, 44,48,52,56,46, 62,66,70,74,92, 76,80,84,88,72, 96,100,104,108,130];
const LEVEL_COUNT = 30, TRAY_SIZE = 7, THIRD_BIN_LEVEL = 5;
const world = l => l < 10 ? 0 : l < 20 ? 1 : 2;
const isBreather = l => (l + 1) % 5 === 0 && (l + 1) % 10 !== 0;
const copies = l => l < 9 ? 4 : l < 25 ? 5 : 6;
const poolSize = l => world(l) === 1 ? 72 : world(l) === 0 ? 24 : 48;
const poolFirst = l => world(l) === 1 ? KITCHEN_FIRST : world(l) === 0 ? TOY_FIRST : GREEN_FIRST;
const goalCount = l => Math.min(poolSize(l), Math.max(3, Math.round(ITEMS_PER_LEVEL[l] / copies(l))));
const openSlots = l => l < THIRD_BIN_LEVEL ? 2 : 3;
const worldStart = l => l < 10 ? 0 : l < 20 ? 10 : 20;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rint = (r, n) => Math.floor(r() * n);
function kindOrder(level, kinds) {
  const r = rng(worldStart(level) * 104729 + 7), order = [...Array(kinds).keys()];
  for (let i = order.length - 1; i > 0; i--) { const j = rint(r, i + 1); [order[i], order[j]] = [order[j], order[i]]; }
  return order;
}
function firstKind(level, kinds) { let used = 0; for (let e = worldStart(level); e < level; e++) used += goalCount(e); return used % kinds; }

/* ------------------------------------------------------------------ rules */
class Game {
  constructor(level) {
    const r = rng(level * 7919 + 13), kinds = poolSize(level), offset = poolFirst(level), count = goalCount(level), total = ITEMS_PER_LEVEL[level];
    const order = kindOrder(level, kinds), start = firstKind(level, kinds);
    this.queue = []; const items = [];
    for (let i = 0; i < count; i++) {
      const kind = offset + order[(start + i) % kinds], need = Math.max(3, 3 * Math.round((Math.floor(total / count) + (i < total % count ? 1 : 0)) / 3));
      this.queue.push({ item: kind, need });
      for (let n = 0; n < need; n++) items.push(kind);
    }
    const wilds = level >= 4 ? (level >= 14 ? 2 : 1) : 0; for (let w = 0; w < wilds; w++) items.push(-1);
    for (let i = items.length - 1; i > 0; i--) { const j = rint(r, i + 1); [items[i], items[j]] = [items[j], items[i]]; }
    this.items = items; this.taken = items.map(() => false);
    this.covered = items.map(k => k >= 0 && level >= 3 && r() < lerp(.06, .25, (level - 3) / 26) * (isBreather(level) ? .5 : 1));
    this.link = items.map(() => -1); const pairs = level >= 8 ? Math.min(6, 1 + Math.floor((level - 8) / 4)) : 0, pool = items.map((k, i) => i).filter(i => items[i] >= 0);
    for (let i = pool.length - 1; i > 0; i--) { const j = rint(r, i + 1); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    for (let p = 0; p < pairs && pool.length > 1; p++) { const a = pool.shift(), bi = pool.findIndex(j => items[j] !== items[a]); if (bi < 0) break; const b = pool.splice(bi, 1)[0]; this.link[a] = b; this.link[b] = a; this.covered[a] = this.covered[b] = false; }
    this.timeLimit = level < 6 ? 0 : (14 + items.length * 1.8) * lerp(1, .75, level / (LEVEL_COUNT - 1)) * (isBreather(level) ? 1.25 : 1);
    this.tray = []; this.completed = 0; this.nextGoal = 0; this.goals = [null, null, null]; this.matched = 0; this.nextGoal = this.queue.length;
  }
  newGoal() { if (this.nextGoal >= this.queue.length) return null; const g = this.queue[this.nextGoal++]; return { item: g.item, need: g.need, have: 0 }; }
  get won() { return this.tray.length === 0 && this.taken.every((t, i) => t || this.items[i] < 0); }
  get lost() { return this.tray.length >= TRAY_SIZE; }
  clone() { const g = Object.create(Game.prototype); g.queue = this.queue; g.items = this.items; g.link = this.link; g.matchedKinds = []; g.taken = [...this.taken]; g.covered = [...this.covered]; g.timeLimit = this.timeLimit; g.matched = 0; g.tray = [...this.tray]; g.completed = this.completed; g.nextGoal = this.nextGoal; g.goals = this.goals.map(x => x && { ...x }); return g; }
  findGoal(item) { return this.goals.findIndex(g => g && g.item === item && g.have < g.need); }
  freeOldest() { return this.tray.length ? this.tray.shift() : null; }
  reveal(id) { if (!this.covered[id] || this.taken[id]) return false; this.covered[id] = false; return true; }
  tryTake(id) {
    if (this.won || this.lost || this.taken[id] || this.covered[id]) return false;
    this.matchedKinds = []; this.take1(id);
    const p = this.link ? this.link[id] : -1; if (p >= 0 && !this.taken[p]) this.take1(p);
    this.matched = this.matchedKinds.length ? 1 : 0; return true;
  }
  take1(id) {
    this.taken[id] = true;
    if (this.items[id] < 0) { this.freed = this.tray.length; this.tray = []; return; }
    const k = this.items[id]; let at = this.tray.lastIndexOf(k); at = at < 0 ? this.tray.length : at + 1; this.tray.splice(at, 0, k);
    if (this.tray.filter(x => x === k).length >= 3) { this.tray = this.tray.filter(x => x !== k); this.matchedKinds.push(k); this.completed++; }
  }
  deliver(item, mayWait) {
    const slot = this.findGoal(item);
    if (slot < 0) { if (mayWait) this.tray.push(item); return; }
    const g = this.goals[slot]; g.have++;
    if (g.have < g.need) return;
    this.completed++; this.goals[slot] = this.newGoal();
  }
}

/* ------------------------------------------------------------------ room geometry (room picture pixels) */
const V = (x, y) => ({ x, y });
const FLOOR = [V(14,1090),V(468,888),V(918,1068),V(918,1200),V(468,1462),V(14,1200)];
const CABINET_BASE = [V(40,1005),V(405,835),V(440,880),V(150,1100),V(40,1075)];
const SOFA_BASE = [V(470,860),V(918,1010),V(918,1060),V(790,1100),V(470,905)];
const CABINET_TOP = [V(70,880),V(342,770),V(405,800),V(142,922)];
const SOFA_SEAT = [V(520,870),V(690,828),V(842,912),V(758,978),V(590,925)];
const TABLE = V(465,1072);
const SURFACE_SPOTS = [
  [V(184,1116),V(303,1128),V(267,1174),V(360,1274),V(468,1324),V(595,1251),V(697,1188),V(769,1119)],
  [V(TABLE.x-70,TABLE.y+11),V(TABLE.x,TABLE.y+34),V(TABLE.x+75,TABLE.y+15),V(TABLE.x+28,TABLE.y-11)],
  [V(150,881),V(224,855),V(295,825),V(348,803)],
  [V(567,870),V(638,897),V(721,926),V(770,925)],
  [V(390,1186),V(465,1200),V(540,1186)]];
const OUTLINE = [V(10,505),V(468,262),V(925,505),V(925,1205),V(468,1473),V(10,1205)];
const inside = (shape, p) => { let ins = false; for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) if ((shape[i].y > p.y) !== (shape[j].y > p.y) && p.x < (shape[j].x - shape[i].x) * (p.y - shape[i].y) / (shape[j].y - shape[i].y) + shape[i].x) ins = !ins; return ins; };
const inEllipse = (c, rx, ry, p) => ((p.x - c.x) / rx) ** 2 + ((p.y - c.y) / ry) ** 2 <= 1;
const toScene = p => V(RO.x + p.x * RS, RO.y + p.y * RS);
function randomSpot(r, surface) {
  const a = SURFACE_SPOTS[surface], anchor = a[rint(r, a.length)], spot = V(anchor.x + rint(r, 55) - 27, anchor.y + rint(r, 33) - 16);
  return surfaceOk(surface, spot) ? spot : anchor;
}
function surfaceOk(surface, spot) {
  if (surface === 4) return inEllipse(V(465, 1192), 130, 38, spot);
  if (surface === 1) return inEllipse(V(TABLE.x, TABLE.y + 20), 111, 38, spot);
  if (surface === 2) return inside(CABINET_TOP, spot);
  if (surface === 3) return inside(SOFA_SEAT, spot);
  return inside(FLOOR, spot) && !inside(CABINET_BASE, spot) && !inside(SOFA_BASE, spot) && !inEllipse(V(465, 1120), 178, 104, spot);
}
const DECOR_SLOTS = [[860,560,62],[590,470,74],[330,395,100],[700,610,100],[730,430,66],[560,665,66],[885,700,66],[830,470,52]];
const DECOR_ORDER = [[9,2,0,7,3,5,1,10],[7,4,5,6,0,2,11,9],[9,10,11,3,4,7,6,2]];
const DECOR_PREFIX = ['d', 'b', 'g'];

/* ------------------------------------------------------------------ view */
const canvas = document.getElementById('gl'), frameEl = document.getElementById('frame');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setClearColor(0xb5e4fd); renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene3 = new THREE.Scene();
const cam3 = new THREE.OrthographicCamera(-1, 1, 1, -1, -100, 100); cam3.position.z = 10;
let winW = 1, winH = 1, S = 1, frameLeft = 0, frameTop = 0;
function resize() {
  winW = innerWidth; winH = innerHeight; S = Math.min(winW / 540, winH / 960);
  frameLeft = (winW - 540 * S) / 2; frameTop = (winH - 960 * S) / 2;
  frameEl.style.transform = `translate(${frameLeft}px,${frameTop}px) scale(${S})`;
  renderer.setSize(winW, winH, false); updateCamera();
}
addEventListener('resize', resize);

const MIN_ZOOM = 1.9, CLOSE_ZOOM = 2.2, MAX_ZOOM = 3.2, FREE_TOP = 60, FREE_BOTTOM = 850, PARALLAX = .08;
let zoom = CLOSE_ZOOM, cam = { x: 0, y: 0 }, viewHome = null, speed = { x: 0, y: 0 }, lastDragT = 0;
function updateCamera() {
  const cx = (270 - cam.x) / zoom, cy = (480 + cam.y) / zoom;
  cam3.position.set(cx, -cy, 10);
  const hw = winW / (2 * S * zoom), hh = winH / (2 * S * zoom);
  cam3.left = -hw; cam3.right = hw; cam3.top = hh; cam3.bottom = -hh; cam3.updateProjectionMatrix();
  const centre = { x: cx, y: cy };
  if (!viewHome) viewHome = centre;
  if (wallGroup) wallGroup.position.set((centre.x - viewHome.x) * PARALLAX, -(centre.y - viewHome.y) * PARALLAX, 0);
}
function clampCamera(at) {
  let { x, y } = at; const H = 960;
  const centre = V(0, 0); OUTLINE.forEach(p => { centre.x += p.x / 6; centre.y += p.y / 6; });
  for (let pass = 0; pass < 16; pass++) {
    let moved = false;
    for (const c of [[0,0],[540,0],[0,H],[540,H]]) {
      const sp = V((c[0] - x) / zoom, (c[1] + y) / zoom);
      let px = (sp.x - RO.x) / RS, py = (sp.y - RO.y) / RS;
      for (let i = 0; i < 6; i++) {
        const f = OUTLINE[i], t = OUTLINE[(i + 1) % 6];
        let ex = t.x - f.x, ey = t.y - f.y; const l = Math.hypot(ex, ey); ex /= l; ey /= l;
        let nx = ey, ny = -ex;
        if (nx * (centre.x - f.x) + ny * (centre.y - f.y) > 0) { nx = -nx; ny = -ny; }
        const out = nx * (px - f.x) + ny * (py - f.y);
        if (out <= 0) continue;
        x += nx * out * RS * zoom; y += -ny * out * RS * zoom; // shift the seen point inward
        px -= nx * out; py -= ny * out; moved = true;
      }
    }
    if (!moved) break;
  }
  return { x, y };
}
const cameraFor = p => ({ x: 270 - p.x * zoom, y: p.y * zoom - (FREE_TOP + FREE_BOTTOM) / 2 });
function setCamera(at) { cam = clampCamera(at); updateCamera(); }
function zoomAbout(newZoom, fx, fy) {
  newZoom = clamp(newZoom, MIN_ZOOM, MAX_ZOOM); if (Math.abs(newZoom - zoom) < 1e-4) return;
  const sx = (fx - cam.x) / zoom, sy = (fy + cam.y) / zoom; zoom = newZoom;
  setCamera({ x: fx - sx * zoom, y: sy * zoom - fy });
  lastPinch = performance.now();
}
let lastPinch = 0;

/* ------------------------------------------------------------------ textures */
const texCache = new Map(), quad = new THREE.PlaneGeometry(1, 1);
let ATLAS = null, pageImgs = [], pageTex = [];
async function loadAtlas() {
  ATLAS = await (await fetch('atlas/atlas.json')).json();
  pageImgs = await Promise.all(Array.from({ length: ATLAS.pages }, (_, i) => new Promise(r => { const im = new Image(); im.onload = () => r(im); im.src = `atlas/p${i}.webp`; })));
  pageTex = pageImgs.map(im => { const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 1; t.needsUpdate = true; return t; });
}
function layerSprite(name) {
  return new Promise(res => { const img = new Image(); img.onload = () => { const tex = new THREE.Texture(img); tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 4; tex.needsUpdate = true; res({ tex, w: img.naturalWidth, h: img.naturalHeight }); }; img.onerror = () => res(null); img.src = `assets/${name}.webp`; });
}
function loadSprite(name) {
  if (texCache.has(name)) return texCache.get(name);
  let p;
  if (/^(Wall|Floor|Furn)\d/.test(name)) p = layerSprite(name);
  else {
    const m = ATLAS.sprites[name]; if (!m) p = Promise.resolve(null);
    else {
      const PS = ATLAS.pageSize, tex = pageTex[m.p].clone(); tex.repeat.set(m.w / PS, m.h / PS); tex.offset.set(m.x / PS, 1 - (m.y + m.h) / PS); tex.needsUpdate = true;
      const c = document.createElement('canvas'); c.width = c.height = 40; const g = c.getContext('2d'); g.drawImage(pageImgs[m.p], m.x, m.y, m.w, m.h, 0, 0, 40, 40);
      const d = g.getImageData(0, 0, 40, 40).data, mask = new Uint8Array(1600); for (let i = 0; i < 1600; i++) mask[i] = d[i * 4 + 3];
      p = Promise.resolve({ tex, w: m.w, h: m.h, mask, name });
    }
  }
  texCache.set(name, p); return p;
}
// A picture from the atlas as a CSS background, scaled to a box.
function css(elm, name, w, h) {
  const m = ATLAS.sprites[name], PS = ATLAS.pageSize, kx = w / m.w, ky = h / m.h;
  Object.assign(elm.style, { width: w + 'px', height: h + 'px', backgroundImage: `url(atlas/p${m.p}.webp)`, backgroundSize: `${PS * kx}px ${PS * ky}px`, backgroundPosition: `${-m.x * kx}px ${-m.y * ky}px`, backgroundRepeat: 'no-repeat' });
}
function cssFit(elm, name, box) { const m = ATLAS.sprites[name], k = box / Math.max(m.w, m.h); css(elm, name, m.w * k, m.h * k); }
const mats = new Map();
function quadMesh(sp, w, h, order) {
  const m = new THREE.Mesh(quad, new THREE.MeshBasicMaterial({ map: sp.tex, transparent: true, depthTest: false, depthWrite: false }));
  m.scale.set(w, h, 1); m.renderOrder = order; return m;
}
const shadowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(60,35,25,.6)'); gr.addColorStop(1, 'rgba(60,35,25,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t; })();
const ribbonTex = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 16; const g = c.getContext('2d'); g.fillStyle = '#7a1620'; g.fillRect(0, 0, 128, 16); g.fillStyle = '#e03a48'; g.fillRect(0, 2, 128, 12); g.fillStyle = '#ff9aa0'; for (let x = -16; x < 140; x += 16) { g.beginPath(); g.moveTo(x, 14); g.lineTo(x + 8, 14); g.lineTo(x + 16, 2); g.lineTo(x + 8, 2); g.fill(); } return new THREE.CanvasTexture(c); })();
const knotTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.fillStyle = '#7a1620'; g.beginPath(); g.arc(16, 16, 14, 0, 7); g.fill(); g.fillStyle = '#e03a48'; g.beginPath(); g.arc(16, 16, 11, 0, 7); g.fill(); g.fillStyle = '#ff9aa0'; g.beginPath(); g.arc(12, 12, 4, 0, 7); g.fill(); return new THREE.CanvasTexture(c); })();
const haloTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, 'rgba(255,225,60,.95)'); gr.addColorStop(1, 'rgba(255,225,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();

/* ------------------------------------------------------------------ state */
let game = null, level = 0, wallGroup = null, things = [], clutter = [], decorMeshes = [], shownDecor = 0;
let pending = 0, ended = false, paused = false, timeLeft = 0, timerRunning = false, timedOut = false, hints = 3, undos = 3, history = [], combo = 0, lastChain = 0, score = 0, bestCombo = 0;
const tweens = []; let now = performance.now();
const tween = (dur, fn, done, delay = 0) => tweens.push({ t: -delay, dur, fn, done });
const ease = t => t * t * (3 - 2 * t);
const root = new THREE.Group(); scene3.add(root);
let progress = 0; try { progress = Number(localStorage.getItem('bento.level') || 0) || 0; } catch (e) {}

/* ------------------------------------------------------------------ audio */
let actx = null;
function beep(freq, dur = .09, vol = .05, type = 'sine') {
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(), g = actx.createGain(); o.type = type; o.frequency.value = freq; g.gain.value = vol; g.gain.exponentialRampToValueAtTime(.0001, actx.currentTime + dur); o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + dur); } catch (e) {}
}

/* ------------------------------------------------------------------ HUD */
const el = (tag, cls, style, parent = frameEl) => { const e = document.createElement(tag); if (cls) e.className = cls; if (style) Object.assign(e.style, style); parent.appendChild(e); return e; };
const px = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? v + 'px' : v]));
const GOAL_X = [102, 218, 334], BIN_Y = 802, BIN_W = 104, BIN_H = 80, TRAY_X = 70, TRAY_TOP = 876, TRAY_W = 400, TRAY_H = TRAY_W * 348 / 2115;
const SLOT_SHARE = [.0946,.1962,.2969,.3980,.4989,.5999,.7007], BOOST_SHARE = [.8061,.9097];
const hud = {};
function sprite(parent, name, left, top, w, h) { const d = el('div', 'abs', px({ left, top }), parent); css(d, name, w, h); return d; }
function buildHud() {
  frameEl.innerHTML = '';
  const restart = el('div', 'btn', px({ left: 8, top: 6, width: 44, height: 44 })); sprite(restart, 'hudRestart', 0, 0, 44, 44); restart.onclick = () => { ensureAudio(); startLevel(level); };
  const pause = el('div', 'btn', px({ left: 488, top: 6, width: 44, height: 44 })); sprite(pause, 'hudPause', 0, 0, 44, 44); pause.onclick = showPause;
  hud.levelText = el('div'); hud.levelText.id = 'levelText'; frameEl.appendChild(hud.levelText); hud.levelText.onclick = showMenu;
  hud.timer = el('div'); hud.timer.id = 'timer'; frameEl.appendChild(hud.timer); hud.timerFill = el('div', '', null, hud.timer); hud.timerFill.id = 'timerFill'; hud.timerText = el('div', '', null, hud.timer); hud.timerText.id = 'timerText';
  hud.bins = GOAL_X.map(x => {
    const b = el('div', 'abs', px({ left: x, top: BIN_Y, width: BIN_W, height: BIN_H }));
    const pic = sprite(b, 'hudBin', 0, 0, BIN_W, BIN_H), lock = sprite(b, 'hudBinLocked', 0, 0, BIN_W, BIN_H); lock.style.display = 'none';
    const count = el('div', 'txt count', px({ left: 0, top: 8, width: BIN_W, fontSize: 18, lineHeight: '24px' }), b);
    const label = el('div', 'txt label', px({ left: BIN_W * .27, top: BIN_H * .6, width: BIN_W * .46, height: BIN_H * .24, fontSize: 10, lineHeight: BIN_H * .24 + 'px', overflow: 'hidden' }), b);
    return { b, pic, lock, count, label };
  });
  const tray = el('div', 'abs', px({ left: TRAY_X, top: TRAY_TOP, width: TRAY_W, height: TRAY_H })); hud.tray = tray;
  sprite(tray, 'hudTray', 0, 0, TRAY_W, TRAY_H);
  hud.slots = SLOT_SHARE.map(s => { const d = el('div', 'abs', px({ left: s * TRAY_W, top: TRAY_H / 2 }), tray); d.style.transform = 'translate(-50%,-50%)'; d.style.display = 'none'; return d; });
  const bs = TRAY_W * 178 / 2115 * 1.05;
  hud.boost = [['hudHint', hint], ['hudUndo', undo]].map(([name, fn], i) => {
    const b = el('div', 'btn', px({ left: TRAY_X + BOOST_SHARE[i] * TRAY_W - bs / 2, top: TRAY_TOP + TRAY_H / 2 - bs / 2, width: bs, height: bs }));
    const pic = sprite(b, name, 0, 0, bs, bs); const badge = el('div', 'badge', px({ left: bs - 14, top: bs - 12 }), b); b.onclick = fn; return { b, pic, badge };
  });
  hud.peekBtn = el('div', 'btn peekbtn', px({ left: 12, top: 700 })); hud.peekBtn.innerHTML = '<svg viewBox="0 0 24 24" width="30" height="30"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" fill="#fff" stroke="#1c3032" stroke-width="1.5"/><circle cx="12" cy="12" r="4.2" fill="#376e60" stroke="#1c3032" stroke-width="1.2"/><circle cx="12" cy="12" r="1.6" fill="#1c3032"/></svg><span class="pbadge"></span><span class="plabel">LOOK UNDER</span>'; hud.peekBtn.onclick = () => togglePeek(); hud.peekBadge = hud.peekBtn.querySelector('.pbadge');
  { const pt = el('div'); pt.id = 'peekText'; pt.textContent = 'Under the table - tap the eye to return'; }
  hud.warn = el('div'); hud.warn.id = 'trayWarn'; frameEl.appendChild(hud.warn);
  const qb = el('div', 'btn qbtn', px({ left: 58, top: 12 })); qb.textContent = '?'; qb.onclick = () => { if (ended || pending) return; showHow(() => { paused = false; hideCard(); }); };
  hud.comboText = el('div'); hud.comboText.id = 'comboText'; frameEl.appendChild(hud.comboText); hud.scoreText = el('div'); hud.scoreText.id = 'scoreText'; frameEl.appendChild(hud.scoreText);
  [['Hint', 0], ['Undo', 1]].forEach(([t, i]) => { const l = el('div', 'blabel', px({ left: TRAY_X + BOOST_SHARE[i] * TRAY_W - 22, top: TRAY_TOP + TRAY_H + 1, width: 44 })); l.textContent = t; });
  hud.zoomBtn = el('div', 'btn', px({ left: 12, top: 800, width: 54, height: 54 })); hud.zoomImg = sprite(hud.zoomBtn, 'hudZoomOut', 0, 0, 54, 54); hud.zoomBtn.onclick = toggleZoom;
}
function refreshHud() {
  hud.levelText.textContent = `Level ${level + 1} · ${game.items.filter((k, i) => k >= 0 && !game.taken[i]).length + game.tray.length} left`;
  hud.timer.style.display = game.timeLimit > 0 ? 'block' : 'none';
  hud.bins.forEach((b, i) => { b.b.style.display = 'none'; return;
    const g = game.goals[i], open = i < openSlots(level);
    b.lock.style.display = open ? 'none' : 'block'; b.pic.style.display = open ? 'block' : 'none';
    b.count.style.display = b.label.style.display = open && g ? 'block' : 'none';
    if (open && g) { b.count.textContent = `${g.have}/${g.need}`; b.label.textContent = NAMES[g.item]; }
  });
  hud.slots.forEach((s, i) => { if (i < game.tray.length) { s.style.display = 'block'; cssFit(s, `i${game.tray[i]}`, 37); const pair = game.tray.filter(x => x === game.tray[i]).length === 2; s.style.filter = pair ? 'drop-shadow(0 0 3px #ff9f1c) drop-shadow(0 0 5px #ff9f1c)' : ''; s.style.boxShadow = pair ? '0 0 0 2px #ff9f1c, 0 0 10px #ffb400' : ''; s.style.borderRadius = '9px'; } else s.style.display = 'none'; });
  { const n = lowLeft(); hud.peekBtn.style.display = n || peekMode ? 'block' : 'none'; hud.peekBadge.textContent = n; hud.peekBtn.classList.toggle('on', peekMode); }
  hud.warn.style.display = game.tray.length >= 5 && !game.won ? 'block' : 'none'; hud.warn.textContent = `Tray ${game.tray.length}/${TRAY_SIZE} - match to clear space!`;
  hud.comboText.innerHTML = combo >= 2 ? `COMBO x${combo}<div>match fast for bonus points</div>` : ''; hud.scoreText.textContent = score ? `Score ${score}` : '';
  hud.boost[0].badge.textContent = hints; hud.boost[1].badge.textContent = undos;
  hud.boost[0].pic.style.filter = hints > 0 ? '' : 'grayscale(1) brightness(.7)'; hud.boost[1].pic.style.filter = undos > 0 && history.length ? '' : 'grayscale(1) brightness(.7)';
}
let lastZoomIcon = '';
function floatText(text, x, y, color = '#ffe08a') {
  const d = el('div', 'floatx'); d.textContent = text; d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.color = color;
  const t0 = performance.now(); (function st() { const t = (performance.now() - t0) / 900; if (t >= 1) return d.remove(); d.style.transform = `translate(-50%,${-t * 46}px) scale(${1 + Math.sin(Math.min(1, t * 3) * Math.PI) * .2})`; d.style.opacity = t < .6 ? 1 : 1 - (t - .6) / .4; requestAnimationFrame(st); })();
}
function toast(text, sub) {
  const t = document.getElementById('toast'); t.innerHTML = `${text}${sub ? `<div style="font-size:18px;color:#fff;margin-top:4px">${sub}</div>` : ''}`; t.style.transition = 'none'; t.style.opacity = 1; t.style.transform = 'translate(-50%,-50%) scale(.6)';
  requestAnimationFrame(() => { t.style.transition = 'opacity .5s .7s, transform .3s'; t.style.transform = 'translate(-50%,-50%) scale(1)'; t.style.opacity = 0; });
}
function confetti(fx, fy, n = 22, spread = 260) {
  const cols = ['#ff6b6b', '#ffd23f', '#3bceac', '#5aa9ff', '#c77dff', '#ff9f43'];
  for (let i = 0; i < n; i++) {
    const c = el('div', 'confetti', { left: fx + 'px', top: fy + 'px', background: cols[i % 6], borderRadius: i % 2 ? '50%' : '2px' });
    const a = Math.random() * Math.PI * 2, v = (.35 + Math.random() * .65) * spread, rot = Math.random() * 720;
    const t0 = performance.now(); (function step() { const t = (performance.now() - t0) / 800; if (t >= 1) return c.remove(); const x = Math.cos(a) * v * t, y = Math.sin(a) * v * t - 90 * t + 260 * t * t; c.style.transform = `translate(${x}px,${y}px) rotate(${rot * t}deg)`; c.style.opacity = 1 - t * t; requestAnimationFrame(step); })();
  }
}

/* ------------------------------------------------------------------ building a level */
const frameOf = (sx, sy) => ({ x: cam.x + sx * zoom, y: sy * zoom - cam.y }); // scene -> frame
const sceneOf = (fx, fy) => ({ x: (fx - cam.x) / zoom, y: (fy + cam.y) / zoom });
async function startLevel(l) {
  level = clamp(l, 0, LEVEL_COUNT - 1); document.getElementById('loading').style.display = 'flex'; document.getElementById('loading').textContent = `Level ${level + 1}…`;
  hideCard(); game = new Game(level); ended = false; pending = 0; paused = false; timeLeft = game.timeLimit; timerRunning = false; timedOut = false; hints = 3; undos = 3; history = []; shownDecor = 0; clearCritter(); started = false; orders = []; nextOrder = 7; if (orderBox) renderOrders(); combo = 0; lastChain = 0; score = 0; bestCombo = 0;
  // clear
  root.clear(); things = []; clutter = []; decorMeshes = []; wallGroup = new THREE.Group(); root.add(wallGroup); viewHome = null; tweens.length = 0;
  const w = world(level), look = [5, 6, 7][w];
  const rnd = rng(level * 31 + 5), kinds = poolSize(level), first = poolFirst(level);
  // work out what is needed
  const goalKinds = new Set(game.items.filter(k => k >= 0)); const spare = [...Array(kinds).keys()].map(k => first + k).filter(k => !goalKinds.has(k));
  for (let i = spare.length - 1; i > 0; i--) { const j = rint(rnd, i + 1); [spare[i], spare[j]] = [spare[j], spare[i]]; }
  const progressL = level / (LEVEL_COUNT - 1), decorCount = Math.round(lerp(3, 44, progressL)), crowd = lerp(78, 52, progressL), itemSize = lerp(ITEM_SIZE, 54, progressL);
  const clutterKinds = [...new Set(Array.from({ length: decorCount }, (_, i) => spare[i % Math.max(1, spare.length)]))];
  const need = new Set(); [...goalKinds, ...clutterKinds].forEach(k => ['', 'v1', 'v2'].forEach(s => need.add(`i${k}${s}`)));
  const names = [...need, `Wall${look}`, `Floor${look}`, `Furn${look}`, 'cloth', ...Array.from({ length: 12 }, (_, i) => DECOR_PREFIX[w] + i)];
  await Promise.all(names.map(loadSprite));
  const looksOf = k => ['', 'v1', 'v2'].map(s => texCache.get(`i${k}${s}`)).filter(Boolean); const looksResolved = new Map();
  for (const k of [...goalKinds, ...clutterKinds]) looksResolved.set(k, (await Promise.all(['', 'v1', 'v2'].map(s => loadSprite(`i${k}${s}`)))).filter(Boolean));
  // room layers
  const lw = 936 * RS, lh = 1664 * RS;
  for (const [n, parent, ord] of [['Wall', wallGroup, 0], ['Floor', root, 2], ['Furn', root, 3]]) { const sp = await loadSprite(`${n}${look}`); const m = quadMesh(sp, lw, lh, ord); m.position.set(RO.x + lw / 2, -(RO.y + lh / 2), 0); parent.add(m); if (n === 'Furn') furnMesh = m; }
  // placement
  peekMode = false; peekP = 0; peekSaved = null;
  const lowN = level >= 9 ? Math.min(9, 2 + Math.floor((level - 9) / 3)) : 0, lowPool = game.items.map((k, i) => i).filter(i => game.items[i] >= 0 && game.link[i] < 0);
  for (let i = lowPool.length - 1; i > 0; i--) { const j = rint(rnd, i + 1); [lowPool[i], lowPool[j]] = [lowPool[j], lowPool[i]]; }
  const lowSet = new Set(lowPool.slice(0, lowN)); lowSet.forEach(i => { game.covered[i] = false; });
  const taken = [], placed = [], surfOf = [];
  const depthOf = fy => clamp((fy - toScene(CABINET_TOP[1]).y) / (toScene(FLOOR[4]).y - toScene(CABINET_TOP[1]).y), 0, 1);
  const makeThing = (sp, longest, footP, tappable, key) => {
    const foot = toScene(footP), depth = depthOf(foot.y), scale = longest * lerp(.72, .94, depth) / Math.max(sp.w, sp.h), W = sp.w * scale, H = sp.h * scale;
    const order = 10 + Math.round(key * 2);
    const shadow = new THREE.Mesh(quad, new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthTest: false, depthWrite: false })); shadow.scale.set(W * .95, clamp(W * .26, 7, 16), 1); shadow.position.set(foot.x + H * .08, -foot.y + 2, 0); shadow.renderOrder = order; root.add(shadow);
    const m = quadMesh(sp, W, H, order + 1); m.material.color.setRGB(...(tappable ? mixTint(depth) : [.97, .97, .97])); m.position.set(foot.x, -foot.y + H / 2, 0); root.add(m);
    return { sp, mesh: m, shadow, foot, W, H, order, key, baseY: -foot.y + H / 2, shadowBase: shadow.position.y };
  };
  for (let i = 0; i < decorCount; i++) {
    const spot = randomSpot(rnd, 0); rint(rnd, 4);
    const kind = spare.length ? spare[i % spare.length] : first, lk = looksResolved.get(kind)[0];
    const th = makeThing(lk, 46, spot, false, spot.y - 40); clutter.push(th); taken.push(spot);
  }
  const cloth = texCache.get('cloth') && await loadSprite('cloth');
  for (let id = 0; id < game.items.length; id++) {
    let best = null, bestScore = Infinity, bestSurface = 1; const pref = 1;
    for (let a = 0; a < 40 && bestScore > 0; a++) {
      const nearId = game.link[id] >= 0 && game.link[id] < id ? game.link[id] : -1;
      const surface = nearId >= 0 ? surfOf[nearId] : lowSet.has(id) ? 4 : a < 14 || game.items[id] < 0 ? pref : rint(rnd, 4);
      let cand = null; if (nearId >= 0) { const ang = rnd() * 6.283, d = 52 + rnd() * 40, p = V(placed[nearId].x + Math.cos(ang) * d, placed[nearId].y + Math.sin(ang) * d * .6); if (surfaceOk(surface, p)) cand = p; }
      if (!cand) cand = randomSpot(rnd, surface); let c = surface === pref ? 0 : .35; if (nearId >= 0) { const dd = Math.hypot(cand.x - placed[nearId].x, cand.y - placed[nearId].y); if (dd < 50) c += 6; else if (dd > 105) c += (dd - 105) / 15; }
      for (const o of placed) { if (nearId >= 0 && o === placed[nearId]) continue; const d = Math.hypot(o.x - cand.x, o.y - cand.y); if (d < crowd) c += 1 + (crowd - d) / crowd; }
      for (const s of taken) if (Math.hypot(s.x - cand.x, s.y - cand.y) < 40) c += .5;
      if (c < bestScore) { bestScore = c; best = cand; bestSurface = surface; }
    }
    placed.push(best); surfOf.push(bestSurface);
    const wildItem = game.items[id] < 0, looks = looksResolved.get(wildItem ? (spare[0] ?? [...goalKinds][0]) : game.items[id]), sp = looks[rint(rnd, looks.length)];
    const key = bestSurface === 1 ? 1169 + (best.y - 1030) * .1 : best.y;
    const th = makeThing(sp, itemSize, best, true, key); th.id = id; th.kind = game.items[id]; if (lowSet.has(id)) th.low = true; if (wildItem) { th.wild = true; th.mesh.material.color.setRGB(1.25, 1.0, .35); const gl = new THREE.Mesh(quad, new THREE.MeshBasicMaterial({ map: haloTex, color: 0xffc83a, transparent: true, depthTest: false, depthWrite: false })); gl.scale.set(th.W * 2.3, th.W * 2.3, 1); gl.position.set(th.foot.x, -th.foot.y + th.H / 2, 0); gl.renderOrder = th.order; root.add(gl); th.glow = gl; }
    const cm = quadMesh(cloth, th.W * 1.02, th.W * 1.02 * cloth.h / cloth.w, th.order + 2); cm.position.set(th.foot.x, -th.foot.y + th.W * 1.02 * cloth.h / cloth.w / 2, 0); root.add(cm); th.cloth = cm; th.clothBase = cm.position.y;
    things.push(th); showCover(id);
  }
  for (let id = 0; id < game.link.length; id++) { const p = game.link[id]; if (p > id) {
    const a = things[id], b = things[p], ax = a.foot.x, ay = -(a.foot.y - a.H * .4), bx = b.foot.x, by = -(b.foot.y - b.H * .4), len = Math.hypot(bx - ax, by - ay);
    const rope = new THREE.Group(), band = new THREE.Mesh(quad, new THREE.MeshBasicMaterial({ map: ribbonTex, transparent: true, depthTest: false, depthWrite: false })), ro = Math.max(a.order, b.order) + 3;
    band.scale.set(len, 11, 1); band.position.set((ax + bx) / 2, (ay + by) / 2, 0); band.rotation.z = Math.atan2(by - ay, bx - ax); band.renderOrder = ro; rope.add(band);
    for (const [kx, ky] of [[ax, ay], [bx, by]]) { const kn = new THREE.Mesh(quad, new THREE.MeshBasicMaterial({ map: knotTex, transparent: true, depthTest: false, depthWrite: false })); kn.scale.set(20, 20, 1); kn.position.set(kx, ky, 0); kn.renderOrder = ro + .1; rope.add(kn); }
    root.add(rope); a.rope = b.rope = rope; a.partner = p; b.partner = id; } }
  zoom = CLOSE_ZOOM; setCamera(cameraFor(toScene(TABLE))); speed = { x: 0, y: 0 };
  things.forEach((th, i) => land(th, Math.min(i * .01, .45) + (1 - th.foot.y / 960) * .2));
  applyPeek(0); refreshHud(); document.getElementById('loading').style.display = 'none';
  coach.done = !(level === 0 && !seen('tut')); coach.halo = null; coach.target = null; coachSay(''); if (!coach.done) setTimeout(coachNext, 900); setTimeout(intro, 500);
  history = []; refreshHud();
}
const mixTint = d => { const t = (1 - d) * .45; return [lerp(1, .82, t), lerp(1, .86, t), lerp(1, .94, t)]; };
function showCover(id) { const th = things[id], c = game.covered[id], v = th.low ? peekP > .02 : true; th.mesh.visible = !c && v; th.cloth.visible = c && v; }
/* look-under view */
let peekMode = false, peekP = 0, peekSaved = null, furnMesh = null;
const lowLeft = () => things.filter(t => t.low && !game.taken[t.id]).length;
function applyPeek(p) {
  peekP = p; if (furnMesh) furnMesh.material.opacity = 1 - .8 * p;
  for (const th of things) {
    if (game.taken[th.id]) continue; const a = th.low ? p : 1 - .78 * p, v = th.low ? p > .02 : true;
    th.mesh.material.opacity = a; th.cloth.material.opacity = a; th.shadow.material.opacity = a; th.shadow.visible = v; showCover(th.id);
  }
  for (const th of clutter) { const a = 1 - .85 * p; th.mesh.material.opacity = a; th.shadow.material.opacity = a; }
  document.getElementById('peekShade').style.opacity = p;
}
function togglePeek(force) {
  if (ended || paused || pending) return; const on = force === undefined ? !peekMode : force; if (on === peekMode || (on && !lowLeft())) return; peekMode = on;
  if (on) peekSaved = { cam: { ...cam }, zoom };
  const from = { cam: { ...cam }, zoom, p: peekP }, tz = 2.6, pt = toScene(V(468, 1170));
  const to = on ? { cam: { x: 270 - pt.x * tz, y: pt.y * tz - (FREE_TOP + FREE_BOTTOM) / 2 }, zoom: tz } : peekSaved || { cam: { ...cam }, zoom };
  beep(on ? 500 : 420, .12, .05);
  tween(.55, q => { const e = ease(q); zoom = lerp(from.zoom, to.zoom, e); cam = clampCamera({ x: lerp(from.cam.x, to.cam.x, e), y: lerp(from.cam.y, to.cam.y, e) }); updateCamera(); applyPeek(lerp(from.p, on ? 1 : 0, e)); });
  document.getElementById('peekText').style.display = on ? 'block' : 'none'; refreshHud();
}
function land(th, delay) {
  th.mesh.position.y = th.baseY + 400; th.cloth.position.y = th.clothBase + 400; th.shadow.scale.x = 0;
  tween(.32, p => { const t = p; th.mesh.position.y = th.baseY + (1 - t * t) * 150; th.shadow.position.y = th.shadowBase; th.shadow.scale.x = th.W * .95 * lerp(.35, 1, t * t); th.cloth.position.y = th.clothBase + (th.mesh.position.y - th.baseY); }, () => {
    th.mesh.position.y = th.baseY; th.cloth.position.y = th.clothBase;
    tween(.16, p => { const sq = Math.sin(p * Math.PI) * .12; th.mesh.scale.set(th.W * (1 + sq), th.H * (1 - sq), 1); }, () => th.mesh.scale.set(th.W, th.H, 1));
  }, delay);
  th.mesh.visible = th.cloth.visible ? false : true;
}
function punch(th, amount = .14, dur = .24) { tween(dur, p => { const s = 1 + Math.sin(p * Math.PI) * amount; th.mesh.scale.set(th.W * s, th.H * s, 1); th.cloth.scale.set(th.cloth.scale.x, th.cloth.scale.y, 1); }, () => th.mesh.scale.set(th.W, th.H, 1)); }

/* ------------------------------------------------------------------ playing */
function itemFramePos(th) { const f = frameOf(th.foot.x, th.foot.y - th.H / 2); return f; }
function remember() { history.push({ game: game.clone(), time: timeLeft }); if (history.length > 40) history.shift(); }
function take(id) {
  if (ended || paused || pending > 0 && false || game.taken[id] || performance.now() - lastPinch < 250) return;
  const th = things[id];
  if (game.timeLimit > 0) timerRunning = true;
  started = true; remember();
  if (game.covered[id]) { game.reveal(id); showCover(id); punch(th, .3, .25); beep(520, .08, .04); refreshHud(); return; }
  const isWild = game.items[id] < 0, goal = -1, kk = game.items[id], li = game.tray.lastIndexOf(kk), slot = Math.min(6, li < 0 ? game.tray.length : li + 1), before = game.completed;
  const pid = game.link[id], pWas = pid < 0 ? true : game.taken[pid]; game.tryTake(id); beep(660, .07, .05); const pth = pid >= 0 && !pWas ? things[pid] : null;
  if (th.rope) th.rope.visible = false;
  if (peekMode && th.low && lowLeft() === 0) setTimeout(() => togglePeek(false), 500);
  coachNext(); if (isWild) bomb(th); else { chain(game.matched === 1, th); for (const mk of game.matchedKinds) orderMatched(mk); }
  // pop the neighbours that were under it
  let popped = 0; for (const o of things) if (o !== th && !game.taken[o.id] && !game.covered[o.id] && Math.hypot(o.foot.x - th.foot.x, o.foot.y - th.foot.y) < 75 && popped < 8) { punch(o, .14, .24); popped++; }
  const completed = game.completed > before && !isWild; if (completed && game.timeLimit > 0) timeLeft = Math.min(game.timeLimit, timeLeft + 3);
  pending++;
  const from = itemFramePos(th), start = { x: from.x, y: from.y }, size = th.W * zoom;
  th.mesh.visible = false; th.shadow.visible = false; if (th.glow) th.glow.visible = false;
  const target = isWild ? { x: TRAY_X + TRAY_W / 2, y: TRAY_TOP + TRAY_H / 2 } : goal >= 0 ? { x: GOAL_X[goal] + BIN_W / 2, y: BIN_Y + 30 } : { x: TRAY_X + SLOT_SHARE[slot] * TRAY_W, y: TRAY_TOP + TRAY_H / 2 };
  const endSize = isWild ? 60 : goal >= 0 ? 46 : 36;
  const fly = el('div', 'fly'); css(fly, th.sp.name, size, size * th.sp.h / th.sp.w);
  const t0 = performance.now(), dur = 380;
  (function step() {
    const t = Math.min(1, (performance.now() - t0) / dur), e = ease(t);
    const x = lerp(start.x, target.x, e), y = lerp(start.y, target.y, e) - Math.sin(t * Math.PI) * 60, sc = lerp(1, endSize / size, e), st = Math.sin(t * Math.PI) * .14;
    fly.style.transform = `translate(${x - size / 2}px,${y - size * th.sp.h / th.sp.w / 2}px) scale(${sc * (1 - st)},${sc * (1 + st)}) rotate(${Math.sin(t * Math.PI * 2) * 12}deg)`;
    if (t < 1) return requestAnimationFrame(step);
    fly.remove(); pending--; refreshHud();
    if (isWild) confetti(target.x, target.y, 26, 300);
    if (completed) { floatText('Match!', TRAY_X + SLOT_SHARE[slot] * TRAY_W, TRAY_TOP - 8); beep(880, .16, .06); beep(1175, .2, .05); confetti(TRAY_X + SLOT_SHARE[slot] * TRAY_W, TRAY_TOP + 20); decorate(); }
    if (pending === 0 && !ended && (game.won || game.lost)) finish();
  })();
  if (pth) {
    const pk = game.items[pid], pl = game.tray.lastIndexOf(pk), ps = Math.min(6, pl < 0 ? game.tray.length : pl), pf = itemFramePos(pth), psz = pth.W * zoom, ptg = { x: TRAY_X + SLOT_SHARE[ps] * TRAY_W, y: TRAY_TOP + TRAY_H / 2 };
    pth.mesh.visible = false; pth.shadow.visible = false; pending++; const pfly = el('div', 'fly'); css(pfly, pth.sp.name, psz, psz * pth.sp.h / pth.sp.w); const q0 = performance.now() + 90;
    (function pstep() { const t = Math.max(0, Math.min(1, (performance.now() - q0) / 380)), e = ease(t), x = lerp(pf.x, ptg.x, e), y = lerp(pf.y, ptg.y, e) - Math.sin(t * Math.PI) * 60, sc = lerp(1, 36 / psz, e);
      pfly.style.transform = `translate(${x - psz / 2}px,${y - psz * pth.sp.h / pth.sp.w / 2}px) scale(${sc})`; if (t < 1) return requestAnimationFrame(pstep); pfly.remove(); pending--; refreshHud(); if (pending === 0 && !ended && (game.won || game.lost)) finish(); })();
  }
  refreshHud();
}
/* customer orders */
let orders = [], nextOrder = 0, orderBox = null, started = false;
const maxOrders = () => level < 5 ? 0 : level < 12 ? 1 : 2;
function remainingKinds() { const c = new Map(); game.items.forEach((k, i) => { if (k >= 0 && !game.taken[i]) c.set(k, (c.get(k) || 0) + 1); }); game.tray.forEach(k => c.set(k, (c.get(k) || 0) + 1)); return [...c].filter(([k, n]) => n >= 3).map(([k]) => k); }
function newOrder() {
  const used = new Set(orders.flatMap(o => o.kinds)), pool = remainingKinds().filter(k => !used.has(k)), want = level >= 15 ? 3 : 2;
  if (pool.length < want) return null; const kinds = [];
  while (kinds.length < want) kinds.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return { kinds, done: kinds.map(() => false), left: 40 };
}
function renderOrders() {
  if (!orderBox) { orderBox = el('div', 'abs', px({ left: 8, top: 58, width: 200 })); orderBox.id = 'orders'; }
  orderBox.innerHTML = '';
  for (const o of orders) {
    const card = el('div', 'order', null, orderBox); el('div', 'otitle', null, card).textContent = 'ORDER · clear each one';
    const row = el('div', 'orow', null, card);
    o.kinds.forEach((k, i) => { const ic = el('div', 'oicon' + (o.done[i] ? ' odone' : ''), null, row); const pic = el('div', '', null, ic); cssFit(pic, `i${k}`, 28); pic.style.margin = '1px auto 0'; if (o.done[i]) el('div', 'ock', null, ic).textContent = '✓'; });
    const bar = el('div', 'obar', null, card); o.bar = el('div', 'ofill', null, bar);
  }
  ordersBar();
}
function ordersBar() { for (const o of orders) if (o.bar) o.bar.style.width = Math.max(0, o.left / 40 * 100) + '%'; }
function ordersTick(dt) {
  if (!game || ended || !started) return;
  let changed = false;
  for (let i = orders.length - 1; i >= 0; i--) { orders[i].left -= dt; if (orders[i].left <= 0) { orders.splice(i, 1); nextOrder = 6; changed = true; } }
  if (orders.length < maxOrders()) { nextOrder -= dt; if (nextOrder <= 0) { const o = newOrder(); if (o) { orders.push(o); changed = true; beep(1320, .1, .05); } nextOrder = 5; } }
  if (changed) renderOrders(); else ordersBar();
}
function orderMatched(kind) {
  let changed = false;
  for (let i = orders.length - 1; i >= 0; i--) {
    const o = orders[i], at = o.kinds.indexOf(kind); if (at < 0 || o.done[at]) continue; o.done[at] = true; changed = true;
    if (o.done.every(Boolean)) { orders.splice(i, 1); nextOrder = 4; score += 300; game.freeOldest(); game.freeOldest(); if (game.timeLimit > 0) timeLeft = Math.min(game.timeLimit, timeLeft + 4); toast('Order up!', '+300 and 2 tray slots freed'); beep(1175, .2, .07); confetti(110, 110, 18, 200); }
  }
  if (changed) { renderOrders(); refreshHud(); }
}
/* teaching */
const seen = k => { try { return localStorage.getItem('bento.seen.' + k); } catch (e) { return '1'; } };
const mark = k => { try { localStorage.setItem('bento.seen.' + k, '1'); } catch (e) {} };
const HOW = [['👆', 'Tap an item', 'It flies into the tray at the bottom.'], ['3', 'Match 3', 'Three of the same kind disappear from the tray.'], ['7', 'Mind the tray', 'It holds 7 items. If it fills up, you lose.'], ['✓', 'Clear the room', 'Take every item to win and decorate the wall.']];
function showHow(back) {
  paused = true; const card = document.getElementById('card');
  card.innerHTML = `<h1>How to play</h1>${HOW.map(([i, t, d]) => `<div class="how"><div class="hi">${i}</div><div><b>${t}</b><br>${d}</div></div>`).join('')}<div class="how"><div class="hi">?</div><div>Stuck? Use the <b>bulb</b> for a hint and the <b>arrow</b> to undo.</div></div><button class="big" id="b1">Got it</button>`;
  document.getElementById('overlay').style.display = 'flex'; document.getElementById('b1').onclick = back;
}
const INTROS = { 3: ['cover', '🧺', 'Hidden items', 'Tap a cloth to uncover what is under it. Uncovering is free.'], 4: ['gold', '⭐', 'Golden item', 'Tap the glowing golden item to clear your whole tray.'], 5: ['orders', '📋', 'Customer orders', 'A ticket appears at the top left. Match every item on it before the bar runs out for a bonus.'], 6: ['timer', '⏱', 'Beat the clock', 'Matching adds time. If the bar runs out, the level ends.'], 9: ['peek', '👁', 'Look under', 'Some items hide under the table. Tap the eye button to look down there, grab them, then tap it again to come back.'],
  8: ['link', '🎀', 'Tied together', 'Two items joined by a ribbon travel as a pair. Tap one and both go to the tray, so check you have room.'], 7: ['critter', '<img src="assets/critter0a.webp" width="120">', 'Mischief maker!', 'Tap the critter before it runs away, or it hides more items.'] };
function intro() {
  const i = INTROS[level]; if (!i || seen(i[0])) return; mark(i[0]); paused = true;
  document.getElementById('card').innerHTML = `<div style="font-size:52px;line-height:1.1">${i[1]}</div><h1 style="font-size:26px">${i[2]}</h1><p>${i[3]}</p><button class="big" id="b1">Got it</button>`;
  document.getElementById('overlay').style.display = 'flex'; document.getElementById('b1').onclick = () => { paused = false; hideCard(); };
}
let coach = { el: null, halo: null, target: null, done: true };
function coachSay(t) { if (!coach.el) { coach.el = el('div'); coach.el.id = 'coach'; } coach.el.innerHTML = t; coach.el.style.display = t ? 'block' : 'none'; }
function coachPoint(th) {
  if (coach.halo) { root.remove(coach.halo); coach.halo = null; } coach.target = th; if (!th) return;
  const h = new THREE.Mesh(quad, new THREE.MeshBasicMaterial({ map: haloTex, color: 0xffd35a, transparent: true, depthTest: false, depthWrite: false })); h.scale.set(th.W * 2, th.W * 2, 1); h.position.set(th.foot.x, -th.foot.y + th.H / 2, 0); h.renderOrder = th.order + 1; root.add(h); coach.halo = h;
  const f = frameOf(th.foot.x, th.foot.y - th.H / 2); if (f.x < 40 || f.x > 500 || f.y < FREE_TOP + 50 || f.y > FREE_BOTTOM - 40) panTo({ x: th.foot.x, y: th.foot.y }, .5);
}
function coachNext() {
  if (level !== 0 || coach.done || !game) return;
  if (game.won) { coachSay(''); coachPoint(null); coach.done = true; return; }
  if (game.tray.length) {
    const k = game.tray[0], have = game.tray.filter(x => x === k).length;
    coachSay(have === 1 ? 'Find <b>2 more</b> that look the same' : 'Just <b>one more</b> to match!');
    coachPoint(things.find(t => !game.taken[t.id] && t.kind === k && !game.covered[t.id]));
  } else if (game.completed > 0) {
    coachSay('<b>Matched!</b> Now clear the whole room'); coachPoint(null); coach.done = true; mark('tut'); setTimeout(() => coachSay(''), 4500);
  } else {
    coachSay('Tap an item to <b>collect</b> it.<br><span>It goes to the tray below</span>');
    const vis = things.filter(t => !game.taken[t.id] && !game.covered[t.id] && t.kind >= 0), cnt = new Map(); vis.forEach(t => cnt.set(t.kind, (cnt.get(t.kind) || 0) + 1));
    const inView = t => { const f = frameOf(t.foot.x, t.foot.y - t.H / 2); return f.x > 40 && f.x < 500 && f.y > FREE_TOP + 50 && f.y < FREE_BOTTOM - 40; };
    const mid = t => { const f = frameOf(t.foot.x, t.foot.y - t.H / 2); return Math.hypot(f.x - 270, f.y - 420); };
    coachPoint(vis.filter(t => cnt.get(t.kind) >= 3 && inView(t)).sort((a, b) => mid(a) - mid(b))[0] || vis[0]);
  }
}
/* mischief critter */
let critter = null, nextCritter = 14;
const CRITTERS = [[0, 3.4, 92], [1, 3.6, 92], [2, 6.2, 92]];
function critterTick(dt) {
  if (!started || ended || level < 7) return;
  if (!critter) { nextCritter -= dt; if (nextCritter <= 0) spawnCritter(); return; }
  const c = critter; c.t += dt; c.x += c.vx * dt; const y = c.y + Math.sin(c.t * 9) * 7;
  c.el.style.transform = `translate(${c.x - 56}px,${y - 44}px) scaleX(${c.vx > 0 ? -1 : 1}) rotate(${Math.sin(c.t * 14) * 5}deg)`;
  const fr = Math.floor(c.t / (c.slow ? .3 : .12)) % 2; if (fr !== c.fr) { c.fr = fr; c.img.src = `assets/critter${c.kind}${'ab'[fr]}.webp`; }
  if ((c.vx > 0 && c.x > 600) || (c.vx < 0 && c.x < -60)) { c.el.remove(); critter = null; nextCritter = 16 + Math.random() * 8; escaped(); }
}
function spawnCritter() {
  const [kind, dur, wpx] = CRITTERS[world(level)], dir = Math.random() < .5 ? 1 : -1, y = FREE_TOP + 90 + Math.random() * (FREE_BOTTOM - FREE_TOP - 190);
  const e = el('div', 'critter'), img = new Image(); img.src = `assets/critter${kind}a.webp`; img.draggable = false; e.appendChild(img); const c = { el: e, img, kind, fr: 0, slow: kind === 2, x: dir > 0 ? -50 : 590, y, vx: dir * 640 / dur, t: 0 }; critter = c;
  e.addEventListener('pointerdown', ev => { ev.stopPropagation(); ev.preventDefault(); caught(); });
  toast('Mischief!', 'Catch it before it escapes'); beep(1500, .06, .05); setTimeout(() => beep(1800, .06, .05), 90);
}
function caught() {
  if (!critter) return; const { x, y } = critter; critter.el.remove(); critter = null; nextCritter = 18 + Math.random() * 8;
  score += 200; game.freeOldest(); toast('Caught!', '+200 and a tray slot freed'); beep(880, .12, .06); beep(1320, .15, .05); confetti(x, y, 18, 220); refreshHud();
}
function escaped() {
  if (ended) return; const pool = things.filter(t => !game.taken[t.id] && !game.covered[t.id] && t.kind >= 0); let n = 0;
  while (n < 3 && pool.length) { const t = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]; game.covered[t.id] = true; showCover(t.id); punch(t, .25, .3); n++; }
  if (n) { toast('Mischief!', `${n} items hidden under cloths`); beep(240, .2, .06, 'triangle'); }
}
function clearCritter() { if (critter) { critter.el.remove(); critter = null; } nextCritter = 14; }
function bomb(th) {
  const n = game.freed || 0; score += 150 + n * 40; combo = 0; beep(300, .25, .07, 'sawtooth'); beep(900, .3, .06);
  toast('Golden Bento!', n ? `Tray cleared (${n})` : 'Saved for later'); refreshHud();
}
function chain(direct, th) {
  const t = performance.now();
  if (!direct) { combo = 0; score += 10; return; }
  combo = t - lastChain < 3000 ? combo + 1 : 1; lastChain = t; bestCombo = Math.max(bestCombo, combo);
  score += 50 * combo;
  if (combo === 3 || combo === 6) { if (game.timeLimit > 0) timeLeft = Math.min(game.timeLimit, timeLeft + 2); }
  if (combo >= 4 && combo % 2 === 0 && game.tray.length) { const gone = game.freeOldest(); toast(`Combo x${combo}!`, 'Tray slot freed'); confetti(TRAY_X + 40, TRAY_TOP + 20, 12, 120); beep(1046, .12, .06); }
  else if (combo >= 2) beep(660 + combo * 70, .08, .05);
}
function decorate() {
  const w = world(level), wanted = Math.min(DECOR_SLOTS.length, Math.floor(game.completed * DECOR_SLOTS.length / Math.max(1, game.queue.length)));
  while (shownDecor < wanted) { const idx = shownDecor++; hang(idx, w); }
}
async function hang(idx, w) {
  const [ax, ay, size] = DECOR_SLOTS[idx], sp = await loadSprite(DECOR_PREFIX[w] + DECOR_ORDER[w][idx]);
  const sc = size / Math.max(sp.w, sp.h), W = sp.w * sc, H = sp.h * sc, pos = { x: RO.x + ax * RS, y: RO.y + ay * RS };
  const m = quadMesh(sp, W, H, 1); m.position.set(pos.x, -pos.y, 0); m.scale.set(0.001, 0.001, 1); wallGroup.add(m); decorMeshes.push(m);
  const f = frameOf(pos.x, pos.y); const off = f.x < 40 || f.x > 500 || f.y < FREE_TOP + 40 || f.y > FREE_BOTTOM - 30; const back = { ...cam };
  const pop = () => { const fp = frameOf(pos.x + wallGroup.position.x, pos.y - wallGroup.position.y); confetti(fp.x, fp.y, 14, 170); beep(990, .1, .04);
    tween(.4, p => { const s = Math.min(1, p * 2.2) * (1 + Math.sin(p * Math.PI) * .25); m.scale.set(W * s, H * s, 1); }, () => { m.scale.set(W, H, 1); if (off) setTimeout(() => panTo(null, .5, back), 600); }); };
  if (off) panTo(toScene({ x: ax, y: ay }), .5, null, pop); else pop();
}
function panTo(scenePoint, dur = .45, rawCam = null, done = null) {
  const from = { ...cam }, to = clampCamera(rawCam || cameraFor(scenePoint));
  tween(dur, p => { const e = ease(p); cam = clampCamera({ x: lerp(from.x, to.x, e), y: lerp(from.y, to.y, e) }); updateCamera(); }, () => { cam = to; updateCamera(); done && done(); });
}
function finish() {
  ended = true; timerRunning = false;
  if (game.won) { progress = Math.max(progress, Math.min(level + 1, LEVEL_COUNT - 1)); try { localStorage.setItem('bento.level', progress); } catch (e) {} beep(784, .2, .06); setTimeout(() => beep(988, .3, .06), 180); showResult(true); }
  else showResult(false);
}
function stars() { return Math.min(3, 1 + (score >= game.items.length * 38 ? 1 : 0) + (hints + undos >= 5 ? 1 : 0)); }
function starsOld() { return hints === 3 && undos === 3 ? 3 : hints + undos >= 4 ? 2 : 1; }
function showResult(won, timeUp) {
  const card = document.getElementById('card'); const next = (level + 1) % LEVEL_COUNT;
  if (won) card.innerHTML = `<h1>Room tidied!</h1><p>Score ${score} · best combo x${bestCombo}</p><p style="font-size:13px;opacity:.7;margin-top:-6px">Stars: high score and few hints/undos used</p><div id="stars">${'★'.repeat(stars())}<span style="opacity:.3">${'★'.repeat(3 - stars())}</span></div><button class="big" id="b1">Next level</button><button class="big ghost" id="b3">Levels</button>`;
  else card.innerHTML = `<h1>${timeUp ? "Time's up!" : 'Tray full!'}</h1><p>${timeUp ? 'Clear goals to win time back' : 'Undo your last move, or start again'}</p>${timeUp || !history.length ? '' : '<button class="big alt" id="b2">Undo</button>'}<button class="big" id="b1">Retry</button><button class="big ghost" id="b3">Levels</button>`;
  document.getElementById('overlay').style.display = 'flex';
  document.getElementById('b1').onclick = () => startLevel(won ? next : level);
  const b2 = document.getElementById('b2'); if (b2) b2.onclick = () => { hideCard(); undo(); };
  document.getElementById('b3').onclick = showMenu;
}
const hideCard = () => { document.getElementById('overlay').style.display = 'none'; };
function showPause() { if (ended || pending) return; paused = true; document.getElementById('card').innerHTML = `<h1>Paused</h1><button class="big" id="b1">Resume</button><button class="big alt" id="b2">Restart</button><button class="big ghost" id="b4">How to play</button><button class="big ghost" id="b3">Levels</button>`; document.getElementById('overlay').style.display = 'flex'; document.getElementById('b4').onclick = () => showHow(showPause); document.getElementById('b1').onclick = () => { paused = false; hideCard(); }; document.getElementById('b2').onclick = () => startLevel(level); document.getElementById('b3').onclick = showMenu; }
function showMenu() {
  paused = true; const card = document.getElementById('card');
  card.innerHTML = `<h1>Bento Rush</h1><p>Tap items to collect them. Match 3 of the same to clear them.</p><button class="big" id="play">Play level ${Math.min(progress, LEVEL_COUNT - 1) + 1}</button><button class="big ghost" id="how">How to play</button><div id="levels"></div>`;
  const grid = card.querySelector('#levels'); for (let i = 0; i < LEVEL_COUNT; i++) { const b = document.createElement('button'); b.textContent = i + 1; if (i === level && game) b.className = 'cur'; b.onclick = () => { paused = false; startLevel(i); }; grid.appendChild(b); }
  document.getElementById('how').onclick = () => showHow(showMenu);
  document.getElementById('play').onclick = () => { paused = false; startLevel(Math.min(progress, LEVEL_COUNT - 1)); };
  document.getElementById('overlay').style.display = 'flex'; ensureAudio();
}
function ensureAudio() { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch (e) {} }
function undo() {
  if (pending > 0 || timedOut || undos === 0 || !history.length || game.won) return;
  const h = history.pop(); undos--; game = h.game; timeLeft = h.time; ended = false;
  things.forEach(th => { const taken = game.taken[th.id]; th.shadow.visible = !taken; if (th.glow) th.glow.visible = !taken; if (th.rope) th.rope.visible = !taken && !game.taken[th.partner]; th.mesh.scale.set(th.W, th.H, 1); th.mesh.position.y = th.baseY; th.shadow.position.y = th.shadowBase; th.shadow.scale.x = th.W * .95; showCover(th.id); if (taken) { th.mesh.visible = false; th.cloth.visible = false; } });
  beep(400, .1, .05); refreshHud();
}
function hint() {
  if (pending > 0 || ended || hints === 0 || game.won || game.lost) return;
  let best = null;
  for (let pass = 0; pass < 2 && !best; pass++) for (const th of things) if (!game.taken[th.id] && !!th.low === peekMode && game.covered[th.id] === (pass === 1) && th.kind >= 0 && (!best || game.tray.filter(x => x === th.kind).length * 1e4 + th.key > game.tray.filter(x => x === best.kind).length * 1e4 + best.key)) best = th;
  if (!best) { if (!peekMode && lowLeft()) togglePeek(true); return; } hints--; timerRunning = game.timeLimit > 0; refreshHud();
  panTo({ x: best.foot.x, y: best.foot.y }, .45);
  const halo = new THREE.Mesh(quad, new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, depthTest: false, depthWrite: false })); halo.scale.set(best.W * 1.9, best.W * 1.9, 1); halo.position.set(best.foot.x, -best.foot.y + best.H / 2, 0); halo.renderOrder = best.order + 1; root.add(halo);
  tween(2.4, p => { const pulse = 1 + Math.abs(Math.sin(p * 2.4 * 5)) * .18; halo.scale.set(best.W * 1.9 * pulse, best.W * 1.9 * pulse, 1); }, () => root.remove(halo));
}
function toggleZoom() { const target = zoom < 2.05 ? 2.9 : MIN_ZOOM; const from = zoom; tween(.4, p => zoomAbout(lerp(from, target, ease(p)), 270, 600)); }

/* ------------------------------------------------------------------ input */
const pointers = new Map(); let tapStart = null, pinch0 = null;
canvas.addEventListener('pointerdown', e => {
  ensureAudio(); canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 1) tapStart = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false }; else { tapStart = null; const [a, b] = [...pointers.values()]; pinch0 = { d: Math.hypot(a.x - b.x, a.y - b.y), z: zoom }; }
  speed = { x: 0, y: 0 };
});
canvas.addEventListener('pointermove', e => {
  const p = pointers.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (pointers.size >= 2) { const [a, b] = [...pointers.values()]; if (pinch0 && pinch0.d > 1) zoomAbout(pinch0.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch0.d, ((a.x + b.x) / 2 - frameLeft) / S, ((a.y + b.y) / 2 - frameTop) / S); return; }
  if (tapStart && Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y) > 8) tapStart.moved = true;
  if (tapStart && !tapStart.moved) return;
  if (paused) return;
  const fx = dx / S, fy = dy / S; setCamera({ x: cam.x + fx, y: cam.y - fy });
  const dt = Math.max(.008, (performance.now() - lastDragT) / 1000); lastDragT = performance.now(); speed = { x: lerp(speed.x, fx / dt, .5), y: lerp(speed.y, -fy / dt, .5) };
});
canvas.addEventListener('pointerup', e => {
  const wasTap = tapStart && !tapStart.moved && performance.now() - tapStart.t < 500; pointers.delete(e.pointerId); if (pointers.size < 2) pinch0 = null;
  if (wasTap && !paused) tapAt((e.clientX - frameLeft) / S, (e.clientY - frameTop) / S); tapStart = null;
});
canvas.addEventListener('pointercancel', e => { pointers.delete(e.pointerId); tapStart = null; pinch0 = null; });
canvas.addEventListener('wheel', e => { e.preventDefault(); zoomAbout(zoom * Math.pow(1.0015, -e.deltaY), (e.clientX - frameLeft) / S, (e.clientY - frameTop) / S); }, { passive: false });
addEventListener('keydown', e => { if (e.key === 'h') hint(); if (e.key === 'u') undo(); });
function tapAt(fx, fy) {
  if (!game || ended) return; const p = sceneOf(fx, fy); const list = [...things].filter(t => !game.taken[t.id] && !!t.low === peekMode).sort((a, b) => b.order - a.order);
  for (const th of list) {
    const x0 = th.foot.x - th.W / 2, y0 = th.foot.y - th.H, u = (p.x - x0) / th.W, v = (p.y - y0) / th.H; if (u < 0 || u > 1 || v < 0 || v > 1) continue;
    const m = th.sp.mask; let hit = false; const cx = Math.floor(u * 39), cy = Math.floor(v * 39);
    for (let dy = -1; dy <= 1 && !hit; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = clamp(cx + dx, 0, 39), yy = clamp(cy + dy, 0, 39); if (m[yy * 40 + xx] > 60) { hit = true; break; } }
    if (game.covered[th.id] || hit) { take(th.id); return; }
  }
}

/* ------------------------------------------------------------------ loop */
function frame(t) {
  const dt = Math.min(.05, (t - now) / 1000); now = t;
  for (let i = tweens.length - 1; i >= 0; i--) { const tw = tweens[i]; tw.t += dt; if (tw.t < 0) continue; const p = Math.min(1, tw.t / tw.dur); tw.fn(p); if (p >= 1) { tweens.splice(i, 1); tw.done && tw.done(); } }
  if (game && !paused) {
    if (!ended) { ordersTick(dt); critterTick(dt); }
    const pu = 1 + Math.sin(now / 220) * .12; for (const th of things) if (th.glow && th.glow.visible) th.glow.scale.set(th.W * 2.3 * pu, th.W * 2.3 * pu, 1);
    if (coach.halo) { if (coach.target && !game.taken[coach.target.id]) coach.halo.scale.set(coach.target.W * 2 * pu, coach.target.W * 2 * pu, 1); else { root.remove(coach.halo); coach.halo = null; } }
    if (timerRunning && !ended && game.timeLimit > 0) { timeLeft -= dt; if (timeLeft <= 0) { timeLeft = 0; timerRunning = false; timedOut = true; ended = true; showResult(false, true); } }
    if (game.timeLimit > 0) { const share = clamp(timeLeft / game.timeLimit, 0, 1); hud.timerFill.style.width = Math.max(8, 228 * share) + 'px'; hud.timerFill.style.background = share > .5 ? '#408071' : share > .25 ? '#c9a33a' : '#ad5143'; hud.timerText.textContent = `${Math.floor(timeLeft / 60)}:${String(Math.floor(timeLeft % 60)).padStart(2, '0')}`; }
    if (!pointers.size && (Math.abs(speed.x) + Math.abs(speed.y)) > 5) { setCamera({ x: cam.x + speed.x * dt, y: cam.y + speed.y * dt }); const k = Math.exp(-5 * dt); speed.x *= k; speed.y *= k; }
    if (combo && performance.now() - lastChain > 3000) { combo = 0; refreshHud(); }
    const icon = zoom < 2.05 ? 'hudZoomIn' : 'hudZoomOut'; if (icon !== lastZoomIcon) { css(hud.zoomImg, icon, 54, 54); lastZoomIcon = icon; }
  }
  renderer.render(scene3, cam3); requestAnimationFrame(frame);
}

/* ------------------------------------------------------------------ start */
resize();
(async () => {
  await loadAtlas(); buildHud(); await Promise.all(['cloth'].map(loadSprite));
  const q = new URLSearchParams(location.search).get('level');
  if (q) await startLevel(Number(q) - 1); else { await startLevel(Math.min(progress, LEVEL_COUNT - 1)); showMenu(); }
  requestAnimationFrame(frame);
})();
window.__bento = { get peekMode() { return peekMode; }, lowLeft, get critter() { return critter; }, spawnCritter, Game, get orders() { return orders; }, get root() { return root; }, get game() { return game; }, take, startLevel, things: () => things, get cam() { return cam; }, get zoom() { return zoom; }, get S() { return S; }, get fl() { return frameLeft; }, get ft() { return frameTop; }, tapAt, frameOf, sceneOf };
