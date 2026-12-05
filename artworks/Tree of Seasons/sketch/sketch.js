// ============================================================
//  TREE OF SEASONS  -  p5.js version (responsive + touch friendly)
//
//  Controls
//   Mouse / touch : tap or hover the round button (bottom right) to open the
//                   control panel. Restart, play/pause, speed -/+, season
//                   buttons and a draggable year scrubber are all inside.
//   Keyboard      : SPACE play/pause   R restart   F cycle speed
//                   1-4 jump to season   H hide/show the panel   S save PNG
//                   ESC close the panel
//   Touch extras  : two-finger tap hides / shows the panel.
//
//  The artwork is composed on a 1280 x 800 stage which is centred and scaled
//  to fit the window; the sky, hills and ground extend to fill any extra
//  space, and the text and panel are laid out in screen pixels.
// ============================================================

// ---------- SPACING SYSTEM (4px base) ----------
const XS = 4, SM = 8, MD = 16, LG = 24, XL = 32, XXL = 48;
const ROW_GAP = 12;
const MARGIN = XXL;

// ---------- CONSTANTS ----------
const DW = 1280, DH = 800;                       // design stage size
const TAU = Math.PI * 2, HP = Math.PI / 2;
const YEAR_MS = 48000;
const YEARS = 5;
const ROMAN = ["i", "ii", "iii", "iv", "v"];
const SEASONS = ["spring", "summer", "autumn", "winter"];

const BASE_X = 700, BASE_Y = 670;
const TRUNK_LEN = 110, TRUNK_W = 30;
const CROWN_LEN = 150;
const TRUNK_LEAN = 0.05;
const FLARE_W = 60, FLARE_H = 40;
const TREE_DEPTH = 6;
const ANGLE_JITTER = 0.5;
const WIDTH_FACTOR = 0.66;
const BARK_CSS = "rgb(74,52,38)";
const SAPLING = 0.55;
const YEAR_I_SCALE = 0.75;
const GROUND_Y = BASE_Y + 10;

const HILL1_X = 360, HILL1_Y = 740, HILL1_W = 1240, HILL1_H = 340;
const HILL2_X = 980, HILL2_Y = 760, HILL2_W = 1120, HILL2_H = 300;
const GROUND_X = 640, GROUND_CY = 770, GROUND_W = 1800, GROUND_H = 300;

const NAVY = [0x1d, 0x3a, 0x55];
const WINTER_INK = [0xe8, 0xee, 0xfc];
const AURORA_LAYERS = 5;                          // lower this first if the frame rate drops

const LABEL_FONT = '"ITC Avant Garde Gothic", "ITCAvantGardeStd-Bold", "Avant Garde", "Century Gothic", Jost, Futura, "Avenir Next", "Helvetica Neue", Arial, sans-serif';
const SEASON_FONT = '"Cooper Black", "Cooper BT Black", "Cooper Std", Fraunces, Georgia, serif';

// ---------- MASTER CLOCK ----------
let T = 0;
let playing = true;
const SPEEDS = [1, 2, 4, 8, 12];
let speedIdx = 0;
let lastFrameMs = -1;

let prog = 0;                                     // 0..1 through the current year
let yr = 0;                                       // 0..4  (years i..v)
let tsec = 0;                                     // artwork seconds
let treeS = 1, treeA = 1, treeRot = 0;

// ---------- SCENE DATA ----------
let branches = [];
let tips = [];
let leaves = [];
let birds = [];
let petals = [], fireflies = [], blownLeaves = [], snowflakes = [], stars = [];
let branchPath;
let canopyTopY = 0;
let grainPattern = null;
let fadeCanvas = null, fadeCtx = null;
const cssCache = new Map();

let skyKeys, hillKeys, groundKeys, sunKeys, inkKeys, leafKeysA, leafKeysB, trackKeys;
let LUT_A = [], LUT_B = [];
const LUT_N = 512;

const LEAF_ALPHA_AT = [0, 0.03, 0.07, 0.72, 0.78, 1];
const LEAF_ALPHA_V  = [0, 0,    1,    1,    0,    0];
const LEAF_SCALE_AT = [0,   0.03, 0.11, 0.72, 0.78, 1];
const LEAF_SCALE_V  = [0.3, 0.3,  1,    1,    0.5,  0.3];
const GUST_AT  = [0, 0.54, 0.585, 0.625, 0.665, 0.71, 1];
const GUST_DEG = [0, 0,    2.4,   -0.6,  1.5,   0,    0];

// ---------- LAYOUT (recomputed on resize) ----------
let pd = 1;
let sc = 1, VW = DW, VH = DH, offX = 0, offY = 0, vx0 = 0, vy0 = 0, vx1 = DW, vy1 = DH;
let wideF = 1;
let uiS = 1, UM = 48, uiOX = 0, uiOY = 0;

// ---------- UI GEOMETRY (in UI units; drawn under a corner-anchored transform) ----------
const BTN = 44;
const PILL_H = 32;
const TRACK_ROW = 24;
const PANEL_W = 340;
const PANEL_H = MD + BTN + ROW_GAP + PILL_H + ROW_GAP + TRACK_ROW + MD;   // 156
const PANEL_X = DW - MARGIN - PANEL_W, PANEL_Y = DH - MARGIN - PANEL_H;
const CORNER_X = PANEL_X + PANEL_W, CORNER_Y = PANEL_Y + PANEL_H;
const PANEL_R = 32, PILL_R = 22;

const ROW1_Y = PANEL_Y + MD;
const ROW2_Y = ROW1_Y + BTN + ROW_GAP;
const ROW3_Y = ROW2_Y + PILL_H + ROW_GAP;

const BTN_RESTART = [PANEL_X + MD, ROW1_Y, BTN, BTN];
const BTN_PLAY = [PANEL_X + MD + BTN + SM, ROW1_Y, BTN, BTN];
const STEPPER = [PANEL_X + MD + 2 * (BTN + SM), ROW1_Y, 132, BTN];
const STEP_BTN = BTN - 2 * XS;
const BTN_MINUS = [STEPPER[0] + XS, ROW1_Y + XS, STEP_BTN, STEP_BTN];
const BTN_PLUS = [STEPPER[0] + STEPPER[2] - XS - STEP_BTN, ROW1_Y + XS, STEP_BTN, STEP_BTN];
const PILL_W = (PANEL_W - 2 * MD - 3 * SM) / 4;

const TRACK_X0 = PANEL_X + ROW_GAP, TRACK_X1 = PANEL_X + PANEL_W - ROW_GAP;
const TRACK_Y = ROW3_Y + TRACK_ROW / 2, TRACK_H = 4;

const FAB_D = 48;
const FAB_X = DW - MARGIN - FAB_D / 2, FAB_Y = DH - MARGIN - FAB_D / 2;

// UI state
let uiHidden = false;
let expandTarget = false;
let expandT = 0;
let lastMouseMove = -100000;
let collapsedAt = -100000;
let scrubbing = false;
let usingTouch = false;
let lastTouchMs = -100000;
let ptrX = 0, ptrY = 0;

// ============================================================
//  SMALL HELPERS
// ============================================================
function C(hex) { return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255]; }
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function mix(a, b, t) { return a + (b - a) * t; }
function ease(f) { f = clamp(f, 0, 1); return f * f * (3 - 2 * f); }
function lerpC(a, b, t) { return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]; }
function rgba(c, a255) {
  return "rgba(" + Math.round(c[0]) + "," + Math.round(c[1]) + "," + Math.round(c[2]) + "," + clamp(a255 / 255, 0, 1).toFixed(3) + ")";
}
function at(pos, hex) { return { at: pos, c: C(hex) }; }

function keyColor(t, stops) {
  if (t <= stops[0].at) return stops[0].c;
  for (let i = 0; i < stops.length - 1; i++) {
    if (t <= stops[i + 1].at) {
      const span = stops[i + 1].at - stops[i].at;
      const f = span <= 0 ? 1 : (t - stops[i].at) / span;
      return lerpC(stops[i].c, stops[i + 1].c, ease(f));
    }
  }
  return stops[stops.length - 1].c;
}

function keyValue(t, atArr, v) {
  if (t <= atArr[0]) return v[0];
  for (let i = 0; i < atArr.length - 1; i++) {
    if (t <= atArr[i + 1]) {
      const span = atArr[i + 1] - atArr[i];
      const f = span <= 0 ? 1 : (t - atArr[i]) / span;
      return mix(v[i], v[i + 1], ease(f));
    }
  }
  return v[v.length - 1];
}

// 0 before a, rises to 1 by b, holds to c, falls to 0 by d.
function envelope(t, a, b, c, d) {
  if (t <= a || t >= d) return 0;
  if (t < b) return ease((t - a) / (b - a));
  if (t <= c) return 1;
  return 1 - ease((t - c) / (d - c));
}

function rr(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

// soft radial glow (same falloff as the original sprite: (1 - d)^2.2)
function drawGlow(c, cx, cy, r, col, a255) {
  if (a255 <= 0.5) return;
  const g = c.createRadialGradient(cx, cy, 0, cx, cy, r);
  for (let i = 0; i <= 10; i++) {
    const d = i / 10;
    g.addColorStop(d, rgba(col, a255 * Math.pow(1 - d, 2.2)));
  }
  c.fillStyle = g;
  c.fillRect(cx - r, cy - r, r * 2, r * 2);
}

function leafCss(r, g, b) {
  const key = ((r & 0xfc) << 16) | ((g & 0xfc) << 8) | (b & 0xfc);
  let v = cssCache.get(key);
  if (!v) {
    v = "rgb(" + (r & 0xfc) + "," + (g & 0xfc) + "," + (b & 0xfc) + ")";
    cssCache.set(key, v);
  }
  return v;
}

// ============================================================
//  SETUP
// ============================================================
function preload() {}

function setup() {
  pixelDensity(Math.min(window.devicePixelRatio || 1, 2));
  createCanvas(windowWidth, windowHeight);
  pd = pixelDensity();
  frameRate(60);

  document.body.style.margin = "0";
  document.body.style.overflow = "hidden";
  document.body.style.touchAction = "none";
  document.body.style.background = "#1b2340";
  const cv = document.querySelector("canvas");
  if (cv) { cv.style.display = "block"; cv.style.touchAction = "none"; }

  loadWebFonts();

  // ---- colour keyframes ----
  skyKeys = [
    at(0, 0xfbe3e8), at(0.20, 0xcfe9f5), at(0.38, 0x8cc8ec), at(0.52, 0xf6c58a), at(0.68, 0xe08a6a),
    at(0.75, 0x2a2f55), at(0.80, 0x161c3a), at(0.96, 0x1b2340), at(1, 0xfbe3e8)];
  hillKeys = [
    at(0, 0xc9dfd0), at(0.25, 0x8fb89a), at(0.5, 0xc9a171), at(0.68, 0xb9774f),
    at(0.77, 0x46527f), at(0.96, 0x46527f), at(1, 0xc9dfd0)];
  groundKeys = [
    at(0, 0xa9d494), at(0.25, 0x6fb05f), at(0.45, 0x5a9a52), at(0.58, 0xb58a4a),
    at(0.76, 0xcfd9ec), at(0.96, 0xcfd9ec), at(1, 0xa9d494)];
  sunKeys = [
    at(0, 0xffe3b8), at(0.3, 0xfff3b0), at(0.45, 0xfff3b0), at(0.7, 0xffb36b), at(1, 0xffb36b)];
  inkKeys = [
    { at: 0, c: NAVY }, { at: 0.73, c: NAVY }, { at: 0.77, c: WINTER_INK }, { at: 0.975, c: WINTER_INK }, { at: 1, c: NAVY }];
  leafKeysA = [
    at(0, 0xf7c6d4), at(0.03, 0xf7c6d4), at(0.22, 0xf4a9c0), at(0.28, 0x7fbf6a), at(0.46, 0x3f8f4a),
    at(0.53, 0xd9a521), at(0.63, 0xd9622b), at(0.71, 0xa8321e), at(1, 0xa8321e)];
  leafKeysB = [
    at(0, 0xfbd5e0), at(0.03, 0xfbd5e0), at(0.22, 0xf7b6cb), at(0.28, 0x9ad37a), at(0.46, 0x4aa05a),
    at(0.53, 0xe6b422), at(0.63, 0xe8892a), at(0.71, 0xc9561f), at(1, 0xc9561f)];
  trackKeys = [
    at(0, 0xf4a9c0), at(0.18, 0xf4a9c0), at(0.30, 0x7fbf6a), at(0.46, 0x3f8f4a), at(0.56, 0xe0a83a),
    at(0.70, 0xc9561f), at(0.80, 0x5a6696), at(1, 0x2a2f55)];

  // leaf colour lookup tables (so each leaf only does a table read per frame)
  for (let i = 0; i < LUT_N; i++) {
    LUT_A.push(keyColor(i / (LUT_N - 1), leafKeysA));
    LUT_B.push(keyColor(i / (LUT_N - 1), leafKeysB));
  }

  buildLeafTemplate();

  // ---- tree: grown once with a fixed seed ----
  randomSeed(7);
  growBranch(BASE_X, BASE_Y, -HP + TRUNK_LEAN, TRUNK_LEN, TRUNK_W, TREE_DEPTH);
  canopyTopY = BASE_Y;
  for (const tip of tips) canopyTopY = Math.min(canopyTopY, tip.y);

  branchPath = new Path2D();
  addRootFlare(branchPath);
  for (const b of branches) b.tessellate(branchPath);

  // leaves along every outer branch, then three at each tip
  const all = [];
  for (const b of branches) if (b.level >= 3) b.placeLeaves(all);
  for (const tip of tips) {
    for (let k = 0; k < 3; k++) {
      all.push(new Leaf(tip.x + random(-6, 6), tip.y + random(-6, 6), random(TAU), random(16, 22), TREE_DEPTH));
    }
  }
  leaves = all;

  // four winter birds on high, well-spaced tips
  const sorted = tips.slice().sort((a, b) => a.y - b.y);
  let found = 0;
  for (const tip of sorted) {
    let clear = true;
    for (let i = 0; i < found; i++) if (Math.abs(birds[i].lx - tip.x) < 70) clear = false;
    if (clear) birds[found++] = new Bird(tip.x, tip.y);
    if (found === 4) break;
  }

  // hero moments
  for (let i = 0; i < 16; i++) petals.push(new Petal());
  for (let i = 0; i < 30; i++) fireflies.push(new Firefly());
  for (let i = 0; i < 30; i++) blownLeaves.push(new BlownLeaf());
  for (let i = 0; i < 40; i++) snowflakes.push(new Snowflake());
  for (let i = 0; i < 50; i++) stars.push(new Star());

  makeGrain();
  layout();
}

function loadWebFonts() {
  // optional: nicer fallbacks for the two display fonts (needs an internet connection)
  try {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Jost:wght@600;700&family=Fraunces:opsz,wght@9..144,900&display=swap";
    document.head.appendChild(link);
  } catch (e) {}
}

function layout() {
  sc = Math.min(width / DW, height / DH);
  if (width < height) sc = Math.max(sc, 0.55 * height / DH);   // portrait: crop the sides a little rather than shrink
  VW = width / sc;
  VH = height / sc;
  offX = (width - DW * sc) / 2;
  offY = (height - DH * sc) / 2;
  vx0 = -offX / sc; vy0 = -offY / sc;
  vx1 = vx0 + VW; vy1 = vy0 + VH;
  wideF = Math.max(1, VW / DW);

  uiS = Math.min(1.6, Math.max(1, sc));
  UM = width < 600 ? 16 : MARGIN * uiS;
  uiOX = width - UM - CORNER_X * uiS;
  uiOY = height - UM - CORNER_Y * uiS;

  fadeCanvas = document.createElement("canvas");
  fadeCanvas.width = Math.floor(width * pd);
  fadeCanvas.height = Math.floor(height * pd);
  fadeCtx = fadeCanvas.getContext("2d");
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  pd = pixelDensity();
  layout();
}

// paper grain tile (about 12% strength, drawn with MULTIPLY)
function makeGrain() {
  const S = 512;
  const cv = document.createElement("canvas");
  cv.width = S; cv.height = S;
  const c = cv.getContext("2d");
  const img = c.createImageData(S, S);
  const cw = S / 4 + 2, ch = S / 4 + 2;
  const coarse = new Float32Array(cw * ch);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) coarse[y * cw + x] = noise(x * 0.09, y * 0.35);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const n = 0.55 * Math.random() + 0.45 * coarse[((y / 4) | 0) * cw + ((x / 4) | 0)];
      const v = 255 * (1 - 0.12 * n);
      const i = (y * S + x) * 4;
      img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v; img.data[i + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);
  grainPattern = drawingContext.createPattern(cv, "repeat");
}

// ============================================================
//  DRAW
// ============================================================
function draw() {
  const ctx = drawingContext;
  ctx.setTransform(pd, 0, 0, pd, 0, 0);

  const now = millis();
  const dt = lastFrameMs < 0 ? 0 : clamp(now - lastFrameMs, 0, 50);
  lastFrameMs = now;
  if (playing && !scrubbing) T += dt * SPEEDS[speedIdx];
  T = Math.max(0, T);

  prog = (T % YEAR_MS) / YEAR_MS;
  yr = Math.floor(T / YEAR_MS) % YEARS;
  tsec = (T % (YEAR_MS * YEARS)) / 1000;

  treeS = treeScale();
  treeA = treeAlpha();
  treeRot = (0.9 * Math.PI / 180) * Math.sin(TAU * tsec / 9.0)
          + (keyValue(prog, GUST_AT, GUST_DEG) * Math.PI / 180);
  for (const l of leaves) l.update();

  const sky = keyColor(prog, skyKeys);

  // ---- the stage (design space) ----
  ctx.save();
  ctx.translate(offX, offY);
  ctx.scale(sc, sc);

  drawSky(ctx, sky);
  drawStars(ctx);
  drawAurora(ctx);
  drawSun(ctx);
  drawMoon(ctx);
  drawHills(ctx);
  drawGround(ctx);
  drawTreeGroundShadow(ctx);
  drawTreePaperShadow(ctx);
  drawTree(ctx);
  drawFireflies(ctx);
  drawPetals(ctx);
  drawBlownLeaves(ctx);
  drawSnow(ctx);
  drawVignette(ctx, sky);
  ctx.restore();

  // ---- screen space ----
  ctx.setTransform(pd, 0, 0, pd, 0, 0);
  drawType(ctx);

  ctx.save();
  ctx.globalCompositeOperation = "multiply";            // paper grain over everything but the UI
  ctx.fillStyle = grainPattern;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  updateUI(dt);
  drawUI(ctx);
}

// ============================================================
//  SKY, STARS, AURORA
// ============================================================
function drawSky(c, sky) {
  c.fillStyle = rgba(sky, 255);
  c.fillRect(vx0 - 2, vy0 - 2, VW + 4, VH + 4);
  const g = c.createLinearGradient(0, vy0, 0, vy1);
  g.addColorStop(0, rgba(lerpC(sky, C(0x1a2040), 0.10), 255));
  g.addColorStop(1, rgba(lerpC(sky, [255, 255, 255], 0.10), 255));
  c.fillStyle = g;
  c.fillRect(vx0 - 2, vy0 - 2, VW + 4, VH + 4);
}

function drawStars(c) {
  const amount = envelope(prog, 0.75, 0.79, 0.95, 0.99);
  if (amount <= 0) return;
  c.save();
  c.globalCompositeOperation = "lighter";
  for (const s of stars) s.display(c, amount);
  c.restore();
}

// Wide wavy ribbons, green -> blue -> purple, built from stacked translucent
// strokes (wide and faint to narrow and bright) so they look softly blurred.
function drawAurora(c) {
  const amount = envelope(prog, 0.76, 0.81, 0.93, 0.97);
  if (amount <= 0) return;
  const hues = [C(0x5cf2b5), C(0x7a8bff), C(0xd36cff)];
  const x0 = vx0 - 60, x1 = vx1 + 60;

  c.save();
  c.globalCompositeOperation = "lighter";
  c.lineJoin = "round";
  c.lineCap = "butt";
  for (let k = 0; k < hues.length; k++) {
    const baseY = vy0 + 140 + k * 50;
    const xs = [], ys = [], br = [];
    for (let x = x0; x <= x1; x += 24) {
      const y = baseY
              + 38 * Math.sin(x * 0.0045 + tsec * 0.12 + k * 1.7)
              + 70 * (noise(x * 0.0025 + k * 5, tsec * 0.04) - 0.5);
      const bright = noise(x * 0.004 - tsec * 0.05, k * 3.1) * 1.7;
      const edge = clamp(Math.min(x - x0, x1 - x) / 260.0, 0, 1);
      xs.push(x); ys.push(y); br.push(bright * edge);
    }
    for (let layer = 0; layer < AURORA_LAYERS; layer++) {
      const f = AURORA_LAYERS === 1 ? 1 : layer / (AURORA_LAYERS - 1);
      c.lineWidth = mix(110, 8, f);
      const alpha = mix(6, 38, f) * 5.0 / AURORA_LAYERS;
      const g = c.createLinearGradient(x0, 0, x1, 0);
      for (let i = 0; i < xs.length; i++) {
        g.addColorStop(clamp((xs[i] - x0) / (x1 - x0), 0, 1), rgba(hues[k], alpha * amount * br[i]));
      }
      c.strokeStyle = g;
      c.beginPath();
      for (let i = 0; i < xs.length; i++) {
        if (i === 0) c.moveTo(xs[i], ys[i]); else c.lineTo(xs[i], ys[i]);
      }
      c.stroke();
    }
  }
  c.restore();
}

// ============================================================
//  SUN AND MOON
// ============================================================
function sunU() { return clamp(prog / 0.74, 0, 1); }
function sunX() { return mix(vx0 + VW * 140 / DW, vx0 + VW * 1140 / DW, sunU()); }
function sunY() { const u = sunU() - 0.5; return 130 + 4 * 520 * u * u; }
function sunAlpha() { return envelope(prog, -0.001, 0.03, 0.69, 0.74); }

function drawSun(c) {
  const a = sunAlpha();
  if (a <= 0) return;
  const col = keyColor(prog, sunKeys);
  const x = sunX(), y = sunY();
  drawGlow(c, x, y, 150, col, 150 * a);
  c.fillStyle = rgba(col, 255 * a);
  c.beginPath(); c.arc(x, y, 56, 0, TAU); c.fill();
}

function drawMoon(c) {
  const a = envelope(prog, 0.75, 0.79, 0.975, 0.995);
  if (a <= 0) return;
  const mx = vx0 + VW * 1040 / DW, my = 150;
  drawGlow(c, mx, my, 120, C(0xeef2ff), 70 * a);
  c.fillStyle = rgba(C(0xeef2ff), 255 * a);
  c.beginPath(); c.arc(mx, my, 40, 0, TAU); c.fill();
  c.fillStyle = rgba(C(0xc5cde3), 90 * a);                // faint craters
  c.beginPath(); c.arc(mx - 12, my - 8, 7.5, 0, TAU); c.fill();
  c.beginPath(); c.arc(mx + 13, my + 10, 5, 0, TAU); c.fill();
  c.beginPath(); c.arc(mx + 3, my - 18, 3, 0, TAU); c.fill();
}

// ============================================================
//  HILLS AND GROUND (paper layers with soft drop shadows)
// ============================================================
function ell(c, x, y, w, h) {
  c.beginPath();
  c.ellipse(x, y, w / 2, h / 2, 0, 0, TAU);
}

function paperEllipse(c, x, y, w, h, col, alpha) {
  for (let i = 4; i >= 1; i--) {                          // soft shadow just above the edge
    c.fillStyle = rgba(C(0x0d1424), 8);
    ell(c, x + 3, y - 3, w + i * 9, h + i * 9);
    c.fill();
  }
  c.fillStyle = rgba(col, alpha);
  ell(c, x, y, w, h);
  c.fill();
}

function wx(x) { return 640 + (x - 640) * wideF; }        // stretch the landscape on wide screens

function drawHills(c) {
  const hill = keyColor(prog, hillKeys);
  paperEllipse(c, wx(HILL1_X), HILL1_Y, HILL1_W * wideF, HILL1_H, hill, 255 * 0.6);
  paperEllipse(c, wx(HILL2_X), HILL2_Y, HILL2_W * wideF, HILL2_H, hill, 255);
}

function drawGround(c) {
  const col = keyColor(prog, groundKeys);
  paperEllipse(c, GROUND_X, GROUND_CY, Math.max(GROUND_W, VW + 400), GROUND_H, col, 255);
  if (vy1 > DH - 10) {                                    // taller screens: keep the ground going to the bottom
    c.fillStyle = rgba(col, 255);
    c.fillRect(vx0 - 2, DH - 10, VW + 4, vy1 - DH + 14);
  }
}

// ============================================================
//  TREE
// ============================================================
class Branch {
  constructor(x1, y1, cx, cy, x2, y2, w1, w2, level) {
    this.x1 = x1; this.y1 = y1; this.cx = cx; this.cy = cy;
    this.x2 = x2; this.y2 = y2; this.w1 = w1; this.w2 = w2;
    this.level = level;
  }
  px(t) { const u = 1 - t; return u * u * this.x1 + 2 * u * t * this.cx + t * t * this.x2; }
  py(t) { const u = 1 - t; return u * u * this.y1 + 2 * u * t * this.cy + t * t * this.y2; }

  // tapered ribbon along the curve, plus round caps at both ends
  tessellate(path) {
    const steps = 8;
    const L = [], R = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, u = 1 - t;
      const x = this.px(t), y = this.py(t);
      const dx = 2 * u * (this.cx - this.x1) + 2 * t * (this.x2 - this.cx);
      const dy = 2 * u * (this.cy - this.y1) + 2 * t * (this.y2 - this.cy);
      const len = Math.max(0.0001, Math.sqrt(dx * dx + dy * dy));
      const nx = -dy / len, ny = dx / len;
      const hw = mix(this.w1, this.w2, t) / 2;
      L.push([x + nx * hw, y + ny * hw]);
      R.push([x - nx * hw, y - ny * hw]);
    }
    path.moveTo(L[0][0], L[0][1]);
    for (let i = 1; i <= steps; i++) path.lineTo(L[i][0], L[i][1]);
    for (let i = steps; i >= 0; i--) path.lineTo(R[i][0], R[i][1]);
    path.closePath();
    this.cap(path, this.x1, this.y1, this.w1 / 2);
    this.cap(path, this.x2, this.y2, this.w2 / 2);
  }

  cap(path, x, y, r) {
    path.moveTo(x + r, y);
    path.arc(x, y, r, 0, TAU, true);                       // same winding as the ribbons, so overlaps stay solid
    path.closePath();
  }

  // leaves every 18-26px along the curve: a pair, one to each side, and a third forward
  placeLeaves(out) {
    const n = 24;
    const cum = new Array(n + 1).fill(0);
    for (let i = 1; i <= n; i++) {
      const t0 = (i - 1) / n, t1 = i / n;
      cum[i] = cum[i - 1] + Math.hypot(this.px(t1) - this.px(t0), this.py(t1) - this.py(t0));
    }
    const total = cum[n];
    const size = map(this.level, 3, TREE_DEPTH, 30, 21);
    let s = random(4, 10);
    while (s < total - 3) {
      let i = 1;
      while (i < n && cum[i] < s) i++;
      const t = ((i - 1) + (s - cum[i - 1]) / Math.max(0.001, cum[i] - cum[i - 1])) / n;
      const x = this.px(t), y = this.py(t);
      const t0 = Math.max(0, t - 0.02), t1 = Math.min(1, t + 0.02);
      const tang = Math.atan2(this.py(t1) - this.py(t0), this.px(t1) - this.px(t0));
      for (let side = -1; side <= 1; side++) {
        const off = side * random(3, 7);
        const ang = tang + side * random(0.5, 1.1) + (side === 0 ? random(-0.3, 0.3) : 0);
        const lx = x + Math.cos(tang + HP) * off, ly = y + Math.sin(tang + HP) * off;
        out.push(new Leaf(lx, ly, ang, size * random(0.85, 1.15), this.level));
      }
      s += random(18, 26);
    }
  }
}

// recursive growth: each branch is a quadratic bezier bent by +-14% of its length
function growBranch(x, y, ang, len, w, depth) {
  const x2 = x + Math.cos(ang) * len;
  const y2 = y + Math.sin(ang) * len;
  const bend = random(-0.14, 0.14) * len;
  const cx = (x + x2) / 2 + Math.cos(ang + HP) * bend;
  const cy = (y + y2) / 2 + Math.sin(ang + HP) * bend;
  branches.push(new Branch(x, y, cx, cy, x2, y2, w, w * WIDTH_FACTOR, TREE_DEPTH - depth));
  if (depth === 0) {
    tips.push({ x: x2, y: y2 });
    return;
  }
  const endAng = Math.atan2(y2 - cy, x2 - cx);
  const kids = depth <= 2 ? 3 : 2;
  for (let i = 0; i < kids; i++) {
    const fan = kids === 2 ? (i === 0 ? -0.45 : 0.45) : (i - 1) * 0.55;
    let a = endAng + fan + random(-ANGLE_JITTER, ANGLE_JITTER);
    a = mix(a, -HP, 0.06);
    const parentLen = depth === TREE_DEPTH ? CROWN_LEN : len;
    growBranch(x2, y2, a, parentLen * random(0.72, 0.8), w * WIDTH_FACTOR, depth - 1);
  }
}

// widened, tapered base: about 60px wide at the ground, easing into the trunk
function addRootFlare(path) {
  const steps = 12;
  const dx = Math.cos(-HP + TRUNK_LEAN), dy = Math.sin(-HP + TRUNK_LEAN);
  const topHalf = mix(TRUNK_W, TRUNK_W * WIDTH_FACTOR, FLARE_H / TRUNK_LEN) / 2;
  const Lp = [], Rp = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const flare = Math.pow(1 - t, 2.4);
    const cx = BASE_X + dx * FLARE_H * t, cy = BASE_Y + 4 + dy * FLARE_H * t;
    const left = topHalf + (FLARE_W / 2 - topHalf) * flare;
    const right = topHalf + (FLARE_W / 2 * 1.1 - topHalf) * flare;
    Lp.push([cx - left, cy]);
    Rp.push([cx + right, cy]);
  }
  path.moveTo(Rp[0][0], Rp[0][1]);
  for (let i = 1; i <= steps; i++) path.lineTo(Rp[i][0], Rp[i][1]);
  for (let i = steps; i >= 0; i--) path.lineTo(Lp[i][0], Lp[i][1]);
  path.closePath();
}

// size: sapling -> 0.75 in year i -> 1.0 in year v, growing only in spring and early summer
function yearScale(y) { return YEAR_I_SCALE + (1 - YEAR_I_SCALE) * y / (YEARS - 1); }

function treeScale() {
  const prev = yr === 0 ? SAPLING : yearScale(yr - 1);
  return mix(prev, yearScale(yr), ease(prog / 0.36));
}

function treeAlpha() {
  if (yr === 0) return ease(prog / 0.04);
  if (yr === YEARS - 1) return 1 - ease((prog - 0.93) / 0.055);
  return 1;
}

function applyTreeTransform(c) {
  c.translate(BASE_X, BASE_Y);
  c.rotate(treeRot);
  c.scale(treeS, treeS);
  c.translate(-BASE_X, -BASE_Y);
}

// where a point on the tree (in tree coordinates) is on the stage right now
function treeToWorld(lx, ly) {
  const dx = (lx - BASE_X) * treeS, dy = (ly - BASE_Y) * treeS;
  const cs = Math.cos(treeRot), sn = Math.sin(treeRot);
  return { x: BASE_X + dx * cs - dy * sn, y: BASE_Y + dx * sn + dy * cs };
}

// soft feathered ground shadow that moves opposite the sun
function drawTreeGroundShadow(c) {
  const sun = sunAlpha();
  const dir = clamp((sunX() - 640) / (500 / DW * VW), -1, 1);
  const low = clamp((sunY() - 130) / 520.0, 0, 1);
  const stretch = 1 + 0.8 * low * sun;
  const offset = -dir * 110 * sun;
  const strength = mix(0.25, mix(0.9, 0.55, low), sun) * treeA;
  const w = 300 * treeS * stretch, h = 36 * treeS;
  c.save();
  c.globalAlpha = clamp(strength, 0, 1);
  c.translate(BASE_X + offset * treeS, BASE_Y + 4);
  c.scale(w / 2, h / 2);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (let i = 0; i <= 10; i++) {
    const d = i / 10;
    g.addColorStop(d, "rgba(26,20,16," + (0.55 * Math.pow(1 - d, 1.6)).toFixed(3) + ")");
  }
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

// cut-paper shadow: the whole tree in black, offset (5,4), 16% opacity.
// Everything is one path filled once, so overlaps never double up.
function drawTreePaperShadow(c) {
  if (treeA <= 0.001) return;
  const n = LEAF_STEPS + 1;
  const path = new Path2D(branchPath);
  for (const l of leaves) {
    if (l.alpha <= 0.01) continue;
    const pt = l.pt;
    path.moveTo(pt[2 * n], pt[2 * n + 1]);                 // right side base -> tip
    for (let i = 1; i < n; i++) path.lineTo(pt[2 * (n + i)], pt[2 * (n + i) + 1]);
    for (let i = n - 1; i >= 0; i--) path.lineTo(pt[2 * i], pt[2 * i + 1]);   // left side tip -> base
    path.closePath();
  }
  c.save();
  c.translate(5, 4);
  applyTreeTransform(c);
  c.globalAlpha = 0.16 * treeA;
  c.fillStyle = "#000";
  c.fill(path);
  const birdAmt = envelope(prog, 0.80, 0.82, 0.94, 0.96);
  if (birdAmt > 0) for (const b of birds) b.display(c, birdAmt, "#000");
  c.restore();
}

function drawTree(c) {
  if (treeA <= 0) return;
  if (treeA >= 0.999) {
    drawTreeInto(c);
    return;
  }
  // while the tree fades in or out, draw it opaque into a spare layer and fade the whole layer,
  // so overlapping pieces don't show through each other
  fadeCtx.setTransform(1, 0, 0, 1, 0, 0);
  fadeCtx.clearRect(0, 0, fadeCanvas.width, fadeCanvas.height);
  fadeCtx.setTransform(c.getTransform());
  drawTreeInto(fadeCtx);
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = treeA;
  c.drawImage(fadeCanvas, 0, 0);
  c.restore();
}

function drawTreeInto(c) {
  c.save();
  applyTreeTransform(c);
  c.fillStyle = BARK_CSS;
  c.fill(branchPath);

  const n = LEAF_STEPS + 1;
  for (const l of leaves) {
    if (l.alpha <= 0.01) continue;
    const pt = l.pt;
    c.globalAlpha = l.alpha;
    c.fillStyle = l.cssA;                                   // lit half
    c.beginPath();
    c.moveTo(pt[4 * n], pt[4 * n + 1]);
    for (let i = 0; i < n; i++) c.lineTo(pt[2 * i], pt[2 * i + 1]);
    c.closePath();
    c.fill();
    c.fillStyle = l.cssB;                                   // folded half
    c.beginPath();
    c.moveTo(pt[4 * n], pt[4 * n + 1]);
    for (let i = 0; i < n; i++) c.lineTo(pt[2 * (n + i)], pt[2 * (n + i) + 1]);
    c.closePath();
    c.fill();
  }
  c.globalAlpha = 1;

  const birdAmt = envelope(prog, 0.80, 0.82, 0.94, 0.96);
  if (birdAmt > 0) for (const b of birds) b.display(c, birdAmt, "#1a1d2b");
  c.restore();
}

// ---------- leaves ----------
const LEAF_STEPS = 4;
let leafLeft = [], leafRight = [];

function cubic(a, b, c, d, t) {
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
}

function buildLeafTemplate() {
  leafLeft = []; leafRight = [];
  for (let i = 0; i <= LEAF_STEPS; i++) {
    const t = i / LEAF_STEPS;
    const x = cubic(0, 0.25, 0.7, 1, t);
    const y = cubic(0, -0.34, -0.24, 0, t);
    leafLeft.push([x, y]);
    leafRight.push([x, -y]);
  }
}

// A pointed paper leaf. It runs slightly ahead of the season clock, more so
// higher up and further out, so the canopy changes in waves from the top down.
class Leaf {
  constructor(bx, by, ang, len, level) {
    this.bx = bx;
    this.by = by;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const n = LEAF_STEPS + 1;
    this.o = new Float32Array((2 * n + 1) * 2);
    this.pt = new Float32Array((2 * n + 1) * 2);
    for (let i = 0; i < n; i++) {
      this.o[2 * i]           = bx + (leafLeft[i][0] * ca - leafLeft[i][1] * sa) * len;
      this.o[2 * i + 1]       = by + (leafLeft[i][0] * sa + leafLeft[i][1] * ca) * len;
      this.o[2 * (n + i)]     = bx + (leafRight[i][0] * ca - leafRight[i][1] * sa) * len;
      this.o[2 * (n + i) + 1] = by + (leafRight[i][0] * sa + leafRight[i][1] * ca) * len;
    }
    this.o[4 * n] = bx + ca * 0.45 * len;                    // fan centre
    this.o[4 * n + 1] = by + sa * 0.45 * len;

    const heightUp = clamp((BASE_Y - by) / (BASE_Y - canopyTopY), 0, 1);
    this.lead = Math.min(2.5, heightUp * 1.8 + Math.abs(bx - BASE_X) / 600.0 * 0.5 + random(0, 0.3));
    this.variantB = random(1) < 0.5;
    this.shade = random(-0.06, 0.06);
    this.depthShade = map(level, 3, TREE_DEPTH, 0.14, 0);    // inner leaves a little darker
    this.jr = random(-0.04, 0.04);
    this.jg = random(-0.04, 0.04);
    this.jb = random(-0.04, 0.04);
    this.alpha = 0;
    this.scale = 1;
    this.cssA = "#000";
    this.cssB = "#000";
  }

  update() {
    let lp = prog + this.lead / 48.0;
    lp -= Math.floor(lp);
    this.alpha = keyValue(lp, LEAF_ALPHA_AT, LEAF_ALPHA_V);
    if (this.alpha <= 0.01) return;
    this.scale = keyValue(lp, LEAF_SCALE_AT, LEAF_SCALE_V);

    const lut = this.variantB ? LUT_B : LUT_A;
    const base = lut[Math.min(LUT_N - 1, (lp * (LUT_N - 1)) | 0)];
    const sh = this.shade, dsh = 1 - this.depthShade;
    let r = base[0], g = base[1], b = base[2];
    if (sh > 0) { r += (255 - r) * sh; g += (255 - g) * sh; b += (255 - b) * sh; }
    else { r *= 1 + sh; g *= 1 + sh; b *= 1 + sh; }
    r *= dsh * (1 + this.jr); g *= dsh * (1 + this.jg); b *= dsh * (1 + this.jb);
    r = clamp(r | 0, 0, 255); g = clamp(g | 0, 0, 255); b = clamp(b | 0, 0, 255);
    this.cssA = leafCss(r, g, b);
    this.cssB = leafCss((r * 0.87) | 0, (g * 0.87) | 0, (b * 0.87) | 0);

    const o = this.o, pt = this.pt, bx = this.bx, by = this.by, s = this.scale;
    const cnt = (LEAF_STEPS + 1) * 2 + 1;
    for (let k = 0; k < cnt; k++) {
      pt[2 * k] = bx + (o[2 * k] - bx) * s;
      pt[2 * k + 1] = by + (o[2 * k + 1] - by) * s;
    }
  }
}

// a free-standing paper leaf (used by the blown autumn leaves)
function drawLeafAt(c, x, y, ang, len, col, a255) {
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  c.scale(len, len);
  for (let side = 0; side < 2; side++) {
    const pts = side === 0 ? leafLeft : leafRight;
    c.fillStyle = rgba(side === 0 ? col : lerpC(col, [0, 0, 0], 0.13), a255);
    c.beginPath();
    c.moveTo(0.45, 0);
    for (let i = 0; i <= LEAF_STEPS; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath();
    c.fill();
  }
  c.restore();
}

// ---------- bird ----------
// small dark bird on a high branch tip in winter; drawn inside the tree transform
// so it sways with the tree but keeps its own size
class Bird {
  constructor(lx, ly) {
    this.lx = lx;
    this.ly = ly;
    this.phase = random(TAU);
    this.facingLeft = random(1) < 0.5;
  }

  display(c, amount, css) {
    c.save();
    c.translate(this.lx, this.ly);
    c.scale(1 / treeS, 1 / treeS);
    c.rotate(Math.sin(tsec * 1.7 + this.phase) * 0.06);
    if (this.facingLeft) c.scale(-1, 1);
    c.globalAlpha *= amount;
    c.fillStyle = css;
    c.beginPath(); c.ellipse(0, -7, 7.5, 5.5, 0, 0, TAU); c.fill();      // body
    c.beginPath(); c.ellipse(5, -13, 4, 4, 0, 0, TAU); c.fill();         // head
    c.beginPath(); c.moveTo(-6, -5); c.lineTo(-14, -1); c.lineTo(-11, -8); c.closePath(); c.fill();   // tail
    c.beginPath(); c.moveTo(8.5, -14.5); c.lineTo(12.5, -12.5); c.lineTo(8.5, -11.5); c.closePath(); c.fill();   // beak
    c.restore();
  }
}

// ============================================================
//  HERO MOMENTS (positions come from the clock, so scrubbing stays exact)
// ============================================================
function drawPetals(c) {
  const amount = envelope(prog, 0.04, 0.07, 0.17, 0.20) * treeA;
  if (amount <= 0) return;
  for (const q of petals) q.display(c, amount);
}

function drawFireflies(c) {
  const amount = envelope(prog, 0.26, 0.29, 0.46, 0.49);
  if (amount <= 0) return;
  c.save();
  c.globalCompositeOperation = "lighter";
  for (const f of fireflies) f.display(c, amount);
  c.restore();
}

function drawBlownLeaves(c) {
  const amount = envelope(prog, 0.52, 0.54, 0.70, 0.72) * treeA;
  if (amount <= 0) return;
  for (const b of blownLeaves) b.display(c, amount);
}

function drawSnow(c) {
  const amount = envelope(prog, 0.75, 0.78, 0.97, 1.0);
  if (amount <= 0) return;
  for (const s of snowflakes) s.display(c, amount);
}

class Petal {
  constructor() {
    const tip = tips[floor(random(tips.length))];
    this.lx = tip.x; this.ly = tip.y;
    this.period = random(5, 8);
    this.phase = random(this.period);
    this.drift = random(30, 90);
    this.size = random(5, 8);
    this.col = random(1) < 0.5 ? C(0xf7c6d4) : C(0xfbd5e0);
  }
  display(c, amount) {
    const u = ((tsec + this.phase) % this.period) / this.period;
    const s = treeToWorld(this.lx, this.ly);
    const x = s.x + u * this.drift + Math.sin(tsec * 1.6 + this.phase) * 18;
    const y = s.y + u * (GROUND_Y - s.y);
    const a = amount * Math.min(1, u / 0.08) * Math.min(1, (1 - u) / 0.15);
    const flip = Math.abs(Math.cos(tsec * 2.6 + this.phase));
    c.save();
    c.translate(x, y);
    c.rotate(tsec * 1.2 + this.phase);
    c.fillStyle = rgba(this.col, 235 * a);
    c.beginPath();
    c.ellipse(0, 0, (this.size * 1.6 * flip + 1) / 2, this.size / 2, 0, 0, TAU);
    c.fill();
    c.restore();
  }
}

class Firefly {
  constructor() {
    this.seed = random(1000);
    this.speed = random(2.0, 4.5);
    this.phase = random(TAU);
  }
  display(c, amount) {
    const x = BASE_X + (noise(this.seed, tsec * 0.12) - 0.5) * 640;
    const y = BASE_Y - 130 + (noise(this.seed + 50, tsec * 0.12) - 0.5) * 260;
    const flicker = Math.pow(0.5 + 0.5 * Math.sin(tsec * this.speed + this.phase), 3) * (0.6 + 0.4 * noise(this.seed + 9, tsec * 2));
    const a = amount * flicker;
    drawGlow(c, x, y, 15, C(0xfff3a0), 210 * a);
    c.fillStyle = rgba(C(0xfffbe0), 255 * a);
    c.beginPath(); c.arc(x, y, 1.75, 0, TAU); c.fill();
  }
}

class BlownLeaf {
  constructor() {
    const tip = tips[floor(random(tips.length))];
    this.lx = tip.x; this.ly = tip.y;
    this.launch = random(0.545, 0.64);
    this.dur = random(0.04, 0.075);
    this.dx = random(260, 560);
    this.dy = random(40, 220);
    this.spin = random(1.5, 4) * (random(1) < 0.5 ? -1 : 1);
    this.len = random(14, 20);
    this.phase = random(TAU);
    const autumn = [0xd9a521, 0xd9622b, 0xa8321e, 0xe6b422, 0xe8892a, 0xc9561f];
    this.col = C(autumn[floor(random(autumn.length))]);
  }
  display(c, amount) {
    const pr = (prog - this.launch) / this.dur;
    if (pr <= 0 || pr >= 1) return;
    const s = treeToWorld(this.lx, this.ly);
    const x = s.x + this.dx * (1 - Math.pow(1 - pr, 2));
    const y = s.y + this.dy * pr * pr - 40 * Math.sin(pr * Math.PI);
    const a = amount * Math.min(1, pr * 8) * Math.min(1, (1 - pr) / 0.25);
    drawLeafAt(c, x, y, this.phase + this.spin * TAU * pr, this.len, this.col, 245 * a);
  }
}

class Snowflake {
  constructor() {
    this.fx = random(1);
    this.speed = random(28, 60);
    this.offset = random(900);
    this.size = random(2.2, 4.6);
    this.phase = random(TAU);
    this.alpha = random(170, 255);
  }
  display(c, amount) {
    const y = (tsec * this.speed + this.offset) % (VH + 40) - 20;
    const x0 = vx0 - 220 + this.fx * (VW + 220);
    const x = x0 + (y + 20) * 0.25 + Math.sin(tsec * 0.9 + this.phase) * 14;
    c.fillStyle = rgba(C(0xf4f7ff), this.alpha * amount);
    c.beginPath(); c.arc(x, vy0 + y, this.size / 2, 0, TAU); c.fill();
  }
}

class Star {
  constructor() {
    this.fx = random(0.016, 0.984);
    this.y0 = random(18, 450);
    this.size = random(1.2, 2.8);
    this.speed = random(1.5, 4);
    this.phase = random(TAU);
  }
  display(c, amount) {
    const tw = 0.55 + 0.45 * Math.sin(tsec * this.speed + this.phase);
    const x = vx0 + this.fx * VW, y = vy0 + this.y0;
    drawGlow(c, x, y, this.size * 3, C(0xdfe7ff), 140 * amount * tw);
    c.fillStyle = rgba([255, 255, 255], 235 * amount * tw);
    c.beginPath(); c.arc(x, y, this.size / 2, 0, TAU); c.fill();
  }
}

// ============================================================
//  VIGNETTE (tinted toward the sky so spring stays clean)
// ============================================================
function drawVignette(c, sky) {
  const col = lerpC(sky, C(0x05070f), 0.55);
  const cx = vx0 + VW * 0.5, cy = vy0 + VH * 0.47;
  const maxD = Math.hypot(VW * 0.5, VH * 0.47);
  const g = c.createRadialGradient(cx, cy, 0, cx, cy, maxD);
  g.addColorStop(0, rgba(col, 0));
  g.addColorStop(0.45, rgba(col, 0));
  for (let i = 1; i <= 10; i++) {
    const f = i / 10;
    g.addColorStop(0.45 + 0.55 * f, rgba(col, Math.pow(f, 1.6) * 0.25 * 255));
  }
  c.fillStyle = g;
  c.fillRect(vx0 - 2, vy0 - 2, VW + 4, VH + 4);
}

// ============================================================
//  TYPE (all lowercase), aligned to the frame, drawn in screen pixels
// ============================================================
function drawType(c) {
  const ink = keyColor(prog, inkKeys);
  const M = Math.max(MARGIN * sc, 18);
  const labelPx = Math.max(17 * sc, 11);
  const subPx = Math.max(30 * sc, 16);
  const seasonPx = Math.min(120 * sc, (width - 2 * M) / 3.4);

  c.save();
  c.textBaseline = "alphabetic";

  // measure real glyph shapes so the type sits exactly on the frame
  c.font = "700 " + labelPx + "px " + LABEL_FONT;
  const labelBaseline = M + c.measureText("tree of seasons digital artwork").actualBoundingBoxAscent;

  c.font = "900 " + seasonPx + "px " + SEASON_FONT;
  const seasonAscent = c.measureText("springsummerautumnwinter").actualBoundingBoxAscent;
  const seasonBaseline = height - M;

  c.font = "700 " + subPx + "px " + LABEL_FONT;
  const subDescent = c.measureText("a year in one tree").actualBoundingBoxDescent;
  const subtitleBaseline = seasonBaseline - seasonAscent - 8 * sc - subDescent;

  // top row
  c.font = "700 " + labelPx + "px " + LABEL_FONT;
  c.fillStyle = rgba(ink, 255);
  c.textAlign = "left";
  c.fillText("tree of seasons", M, labelBaseline);
  c.textAlign = "right";
  c.fillText("digital artwork", width - M, labelBaseline);

  // bottom left, with a paper drop shadow that deepens in winter
  const night = envelope(prog, 0.73, 0.77, 0.975, 1.0);
  const dropA = mix(28, 120, night);
  const drop = C(0x0b1428);
  c.textAlign = "left";
  c.font = "700 " + subPx + "px " + LABEL_FONT;
  c.fillStyle = rgba(drop, dropA);
  c.fillText("a year in one tree", M + 2 * sc, subtitleBaseline + 2 * sc);
  c.fillStyle = rgba(ink, 255);
  c.fillText("a year in one tree", M, subtitleBaseline);

  // season name: fades in over the first 1.5% and out over the last 1.5% of its quarter
  const q = Math.min(3, Math.floor(prog * 4));
  const inQ = prog * 4 - q;
  const a = Math.min(1, Math.min(inQ / 0.06, (1 - inQ) / 0.06));
  c.font = "900 " + seasonPx + "px " + SEASON_FONT;
  c.fillStyle = rgba(drop, dropA * ease(a));
  c.fillText(SEASONS[q], M + 4 * sc, seasonBaseline + 4 * sc);
  c.fillStyle = rgba(ink, 255 * ease(a));
  c.fillText(SEASONS[q], M, seasonBaseline);
  c.restore();
}

// ============================================================
//  UI: a collapsed round button that expands into the control panel
// ============================================================
function ptrU() { return { x: (ptrX - uiOX) / uiS, y: (ptrY - uiOY) / uiS }; }

function overFab() {
  if (uiHidden) return false;
  const u = ptrU();
  const r = usingTouch ? FAB_D / 2 + 10 : FAB_D / 2;
  return Math.hypot(u.x - FAB_X, u.y - FAB_Y) <= r;
}
function overPanel() {
  const u = ptrU();
  return u.x >= PANEL_X && u.x <= CORNER_X && u.y >= PANEL_Y && u.y <= CORNER_Y;
}
function panelOpen() { return !uiHidden && expandT > 0.95; }

function over(r) {
  const u = ptrU();
  return u.x >= r[0] && u.x <= r[0] + r[2] && u.y >= r[1] && u.y <= r[1] + r[3];
}

function overTrack() {
  const u = ptrU();
  return u.x >= TRACK_X0 - 12 && u.x <= TRACK_X1 + 12 && u.y >= ROW3_Y - 6 && u.y <= ROW3_Y + TRACK_ROW + 6;
}

function updateUI(dt) {
  if (uiHidden) {
    expandTarget = false;
    expandT = 0;
    return;
  }
  if (expandTarget) {
    const idle = millis() - lastMouseMove > 3000;
    if (idle && !overPanel() && !scrubbing) collapse();
  } else if (!usingTouch && overFab() && lastMouseMove > collapsedAt) {
    expandTarget = true;                                    // hover expands
  }
  const step = dt / 250.0;
  expandT = clamp(expandT + (expandTarget ? step : -step), 0, 1);
}

function drawUI(c) {
  if (uiHidden) return;
  const e = ease(expandT);
  c.save();
  c.translate(uiOX, uiOY);
  c.scale(uiS, uiS);
  if (e < 0.999) drawFab(c, 1 - e);
  if (e > 0.001) {
    c.save();
    c.translate(CORNER_X, CORNER_Y);                        // scale from the bottom-right corner
    c.scale(mix(0.2, 1, e), mix(0.2, 1, e));
    c.translate(-CORNER_X, -CORNER_Y);
    drawPanel(c, e);
    c.restore();
  }
  c.restore();
}

// collapsed: a raised white button with a sliders icon and a year-progress ring
function drawFab(c, a) {
  drawGlow(c, FAB_X, FAB_Y + 4, 40, C(0x0b1a2a), 90 * a);
  c.fillStyle = rgba([255, 255, 255], 245 * a);
  c.beginPath(); c.arc(FAB_X, FAB_Y, FAB_D / 2, 0, TAU); c.fill();

  c.lineCap = "round";
  c.lineWidth = 2.5;
  c.strokeStyle = rgba(NAVY, 35 * a);
  c.beginPath(); c.arc(FAB_X, FAB_Y, (FAB_D - 6) / 2, 0, TAU); c.stroke();
  c.strokeStyle = rgba(NAVY, 230 * a);
  c.beginPath(); c.arc(FAB_X, FAB_Y, (FAB_D - 6) / 2, -HP, -HP + TAU * Math.max(prog, 0.001)); c.stroke();

  c.lineWidth = 1.8;
  c.strokeStyle = rgba(NAVY, 255 * a);
  const knobs = [-3, 4, -1];
  for (let i = 0; i < 3; i++) {
    const y = FAB_Y + (i - 1) * 5;
    c.beginPath(); c.moveTo(FAB_X - 8, y); c.lineTo(FAB_X + 8, y); c.stroke();
  }
  c.fillStyle = rgba(NAVY, 255 * a);
  for (let i = 0; i < 3; i++) {
    c.beginPath(); c.arc(FAB_X + knobs[i], FAB_Y + (i - 1) * 5, 2.5, 0, TAU); c.fill();
  }
}

function drawPanel(c, a) {
  // card with a soft lift
  c.fillStyle = rgba(C(0x0b1a2a), 14 * a);
  rr(c, PANEL_X, PANEL_Y + 6, PANEL_W, PANEL_H, PANEL_R); c.fill();
  c.fillStyle = rgba(C(0x0b1a2a), 18 * a);
  rr(c, PANEL_X, PANEL_Y + 2, PANEL_W, PANEL_H, PANEL_R); c.fill();
  c.fillStyle = rgba([255, 255, 255], 225 * a);
  rr(c, PANEL_X, PANEL_Y, PANEL_W, PANEL_H, PANEL_R); c.fill();

  // row 1: restart, play/pause, speed stepper, year
  c.fillStyle = rgba(NAVY, 20 * a);
  c.beginPath(); c.arc(BTN_RESTART[0] + BTN / 2, ROW1_Y + BTN / 2, BTN / 2, 0, TAU); c.fill();
  c.beginPath(); c.arc(BTN_PLAY[0] + BTN / 2, ROW1_Y + BTN / 2, BTN / 2, 0, TAU); c.fill();
  rr(c, STEPPER[0], STEPPER[1], STEPPER[2], STEPPER[3], PILL_R); c.fill();

  // restart icon: an open ring, gap at the top, arrowhead pointing anticlockwise into the gap
  let cx = BTN_RESTART[0] + BTN / 2, cy = ROW1_Y + BTN / 2 + 1;
  const ringR = 7.5, endA = -40 * Math.PI / 180;
  c.strokeStyle = rgba(NAVY, 255 * a);
  c.lineWidth = 2;
  c.lineCap = "round";
  c.beginPath(); c.arc(cx, cy, ringR, endA, 235 * Math.PI / 180); c.stroke();
  c.fillStyle = rgba(NAVY, 255 * a);
  const ex = cx + Math.cos(endA) * ringR, ey = cy + Math.sin(endA) * ringR;
  const tx = Math.sin(endA), ty = -Math.cos(endA);
  const nx = Math.cos(endA), ny = Math.sin(endA);
  c.beginPath();
  c.moveTo(ex + tx * 5, ey + ty * 5);
  c.lineTo(ex + nx * 4.2 - tx * 1, ey + ny * 4.2 - ty * 1);
  c.lineTo(ex - nx * 4.2 - tx * 1, ey - ny * 4.2 - ty * 1);
  c.closePath(); c.fill();

  // play / pause
  cx = BTN_PLAY[0] + BTN / 2;
  if (playing) {
    rr(c, cx - 5, cy - 6, 3.5, 12, 1); c.fill();
    rr(c, cx + 1.5, cy - 6, 3.5, 12, 1); c.fill();
  } else {
    c.beginPath(); c.moveTo(cx - 4, cy - 7); c.lineTo(cx - 4, cy + 7); c.lineTo(cx + 7, cy); c.closePath(); c.fill();
  }

  // speed stepper: [-]  4x  [+]; the end you can't go past dims to 35%
  const canDown = speedIdx > 0, canUp = speedIdx < SPEEDS.length - 1;
  stepButton(c, BTN_MINUS, false, a * (canDown ? 1 : 0.35));
  stepButton(c, BTN_PLUS, true, a * (canUp ? 1 : 0.35));
  c.font = "700 13px " + LABEL_FONT;
  c.textBaseline = "middle";
  c.textAlign = "center";
  c.fillStyle = rgba(NAVY, 255 * a);
  c.fillText(SPEEDS[speedIdx] + "\u00d7", STEPPER[0] + STEPPER[2] / 2, cy - 1);

  // year
  c.textAlign = "right";
  c.fillText("year " + ROMAN[yr], CORNER_X - MD, cy - 1);

  // row 2: season pills, the active one filled navy
  const active = Math.min(3, Math.floor(prog * 4));
  c.textAlign = "center";
  for (let i = 0; i < 4; i++) {
    const bx = PANEL_X + MD + i * (PILL_W + SM);
    if (i === active) {
      c.fillStyle = rgba(NAVY, 255 * a);
      rr(c, bx, ROW2_Y, PILL_W, PILL_H, PILL_R); c.fill();
      c.fillStyle = rgba([255, 255, 255], 255 * a);
    } else {
      c.strokeStyle = rgba(NAVY, 90 * a);
      c.lineWidth = 1.2;
      rr(c, bx, ROW2_Y, PILL_W, PILL_H, PILL_R); c.stroke();
      c.fillStyle = rgba(NAVY, 255 * a);
    }
    c.fillText(SEASONS[i], bx + PILL_W / 2, ROW2_Y + PILL_H / 2 - 1);
  }

  // row 3: one continuous rounded track, colours blending through the year
  const g = c.createLinearGradient(TRACK_X0, 0, TRACK_X1, 0);
  const n = 64;
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    g.addColorStop(f, rgba(keyColor(f, trackKeys), 255 * a));
  }
  c.fillStyle = g;
  rr(c, TRACK_X0 - TRACK_H / 2, TRACK_Y - TRACK_H / 2, TRACK_X1 - TRACK_X0 + TRACK_H, TRACK_H, TRACK_H / 2);
  c.fill();

  // playhead: a 24px white circle with a soft shadow
  const hx = mix(TRACK_X0, TRACK_X1, prog);
  drawGlow(c, hx, TRACK_Y + 3, 20, C(0x0b1a2a), 110 * a);
  c.fillStyle = rgba([255, 255, 255], 255 * a);
  c.beginPath(); c.arc(hx, TRACK_Y, 12, 0, TAU); c.fill();
}

function stepButton(c, r, plus, a) {
  const cx = r[0] + r[2] / 2, cy = r[1] + r[3] / 2;
  c.fillStyle = rgba([255, 255, 255], 230 * a);
  c.beginPath(); c.arc(cx, cy, r[2] / 2, 0, TAU); c.fill();
  c.strokeStyle = rgba(NAVY, 255 * a);
  c.lineWidth = 2;
  c.lineCap = "round";
  c.beginPath(); c.moveTo(cx - 5, cy); c.lineTo(cx + 5, cy); c.stroke();
  if (plus) { c.beginPath(); c.moveTo(cx, cy - 5); c.lineTo(cx, cy + 5); c.stroke(); }
}

// ---------- clock actions shared by the panel and the keyboard ----------
function restartArtwork() { T = 0; playing = true; }
function togglePlay() { playing = !playing; }
function cycleSpeed() { speedIdx = (speedIdx + 1) % SPEEDS.length; }
function stepSpeed(d) { speedIdx = clamp(speedIdx + d, 0, SPEEDS.length - 1); }
function yearStart() { return Math.floor(Math.max(0, T) / YEAR_MS) * YEAR_MS; }
function jumpToSeason(i) { T = Math.max(0, yearStart() + (i * 0.25 + 0.03) * YEAR_MS); }
function scrubToX(ux) {
  const f = clamp((ux - TRACK_X0) / (TRACK_X1 - TRACK_X0), 0, 0.9999);
  T = Math.max(0, yearStart() + f * YEAR_MS);
}
function collapse() { expandTarget = false; collapsedAt = millis(); }

// ============================================================
//  INPUT (mouse + touch share the same handlers)
// ============================================================
function pressAt(px, py) {
  ptrX = px; ptrY = py;
  lastMouseMove = millis();
  if (uiHidden) return;
  if (!panelOpen()) {
    if (overFab()) expandTarget = true;
    return;
  }
  if (over(BTN_RESTART)) restartArtwork();
  else if (over(BTN_PLAY)) togglePlay();
  else if (over(BTN_MINUS)) { if (speedIdx > 0) stepSpeed(-1); }
  else if (over(BTN_PLUS)) { if (speedIdx < SPEEDS.length - 1) stepSpeed(1); }
  else if (overTrack()) {
    scrubbing = true;
    scrubToX(ptrU().x);
  } else if (overPanel()) {
    for (let i = 0; i < 4; i++) {
      const r = [PANEL_X + MD + i * (PILL_W + SM), ROW2_Y, PILL_W, PILL_H];
      if (over(r)) jumpToSeason(i);
    }
  } else if (usingTouch) {
    collapse();                                              // tap on the artwork closes the panel
  }
}

function mouseMoved() {
  if (millis() - lastTouchMs < 800) return;
  usingTouch = false;
  ptrX = mouseX; ptrY = mouseY;
  lastMouseMove = millis();
}

function mouseDragged() {
  if (millis() - lastTouchMs < 800) return;
  ptrX = mouseX; ptrY = mouseY;
  lastMouseMove = millis();
  if (scrubbing) scrubToX(ptrU().x);
}

function mousePressed() {
  if (millis() - lastTouchMs < 800) return false;           // ignore emulated mouse events after a touch
  usingTouch = false;
  pressAt(mouseX, mouseY);
  return false;
}

function mouseReleased() { scrubbing = false; }

function touchStarted() {
  usingTouch = true;
  lastTouchMs = millis();
  if (touches.length >= 2) {                                // two-finger tap hides / shows the panel
    uiHidden = !uiHidden;
    scrubbing = false;
    return false;
  }
  if (touches.length > 0) pressAt(touches[0].x, touches[0].y);
  return false;
}

function touchMoved() {
  lastTouchMs = millis();
  if (touches.length > 0) {
    ptrX = touches[0].x; ptrY = touches[0].y;
    lastMouseMove = millis();
    if (scrubbing) scrubToX(ptrU().x);
  }
  return false;
}

function touchEnded() {
  lastTouchMs = millis();
  scrubbing = false;
  return false;
}

function keyPressed() {
  if (keyCode === ESCAPE) { collapse(); return false; }
  if (key === " ") { togglePlay(); return false; }
  else if (key === "r" || key === "R") restartArtwork();
  else if (key === "f" || key === "F") cycleSpeed();
  else if (key >= "1" && key <= "4") jumpToSeason(parseInt(key, 10) - 1);
  else if (key === "h" || key === "H") uiHidden = !uiHidden;
  else if (key === "s" || key === "S") saveCanvas("TreeOfSeasons", "png");
}