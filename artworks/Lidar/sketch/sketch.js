// Webcam point cloud with faces - p5.js version
//
// SETUP: the twelve faces are stored as hex text in the Processing file (the PHOTOS block).
// Paste that whole block, exactly as it is, between the two backticks of PHOTOS_TEXT at the
// very bottom of THIS file. Nothing in it needs editing.
//
// The camera needs permission, and browsers only allow it on https:// pages or http://localhost.
// If there is no camera, a simulated moving view is used instead.
//
// Keys:   SPACE  summon a face      J  force a jaw drop      E  a small event
//         G      glitches on / off  S  save a PNG
// Touch:  tap anywhere to summon a face; the buttons replace J, E, G and S.
//
// The picture is drawn on a fixed 800x600 stage which is scaled to fit the window.

const N = 96;              // face resolution
const W = 800, H = 600;
const CW = 240, CH = 180;  // webcam resolution used
const MAXP = 90000;        // points kept in memory
const NEWP = 2600;         // new points per frame
const LIFE = 28;           // frames before a point dies

let faces = [];            // each face: Float32Array(N * N), values 0..1
let faceCount = 0;
let scene = new Float32Array(CW * CH);
let old = new Float32Array(CW * CH);   // a remembered moment, for the echo
let glow = new Float32Array(W * H);

// the point cloud
const PX = new Float32Array(MAXP), PY = new Float32Array(MAXP);
const PZ = new Float32Array(MAXP), PL = new Float32Array(MAXP);
const born = new Int32Array(MAXP).fill(-1000);
let head = 0;

// ---------- the visit ----------
// how it forms
const GATHER = 0, RISE = 1, DRIP = 2, PATCHES = 3;
// what it does once formed
const JAW = 0, MANY_EYES = 1, TILT = 2, WATCH = 3, LUNGE = 4;

let present = false;
let who = 0, style = 0, act = JAW, lastAct = -1;
let startAt = 0, stay = 10000, nextAt = 4000, actStart = 4000;
let ex = 0.5, ey = 0.5, es = 0.5, seed = 0;
let form = 0, eyes = 0, power = 0;   // how formed, eye glow, action strength
let tilt = 0, size = 1;

// ---------- small events between visits ----------
const QUIET = 0, PULSE = 1, DROPOUT = 2, FAR_EYES = 3, ECHO = 4;
let eventKind = QUIET, eventStart = 0, eventLength = 0, nextEvent = 7000;
let evX = 0, evY = 0;

// ---------- glitches ----------
let glitches = true;
let glitchUntil = 0, nextGlitch = 6000, ghost = 0;
const gx = new Int32Array(4), gy = new Int32Array(4), gw = new Int32Array(4);
const gh = new Int32Array(4), gs = new Int32Array(4);

// ---------- drawing surfaces ----------
let off, offCtx, offData, off32;      // the 800x600 picture
let stageScale = 1, stageX = 0, stageY = 0;

// ---------- camera ----------
let vid = null, vcanvas, vctx;
let camOK = false, camErr = false;

// ---------- touch ----------
let usingTouch = false;
let isTouchDevice = false;
let photoCount = 0;

// small random helper: R(a, b) is a random number from a to b
function R(a, b) {
  return a + Math.random() * (b - a);
}

function setup() {
  pixelDensity(1);
  const cnv = createCanvas(windowWidth, windowHeight);
  cnv.style("touch-action", "none"); // no page scrolling / zooming
  frameRate(60);                     // the animation is tuned for 60 frames per second
  textFont("Arial");
  isTouchDevice = ("ontouchstart" in window) || (navigator.maxTouchPoints > 0);

  parsePhotos();

  off = document.createElement("canvas");
  off.width = W;
  off.height = H;
  offCtx = off.getContext("2d");
  offData = offCtx.createImageData(W, H);
  off32 = new Uint32Array(offData.data.buffer);

  vcanvas = document.createElement("canvas");
  vcanvas.width = CW;
  vcanvas.height = CH;
  vctx = vcanvas.getContext("2d", { willReadFrequently: true });

  startCamera();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

// Turns the pasted Processing text into the face arrays.
// Each face is one innermost { ... } group of quoted hex rows.
function parsePhotos() {
  faces = [];
  const groups = PHOTOS_TEXT.match(/\{[^{}]*\}/g) || [];
  for (const g of groups) {
    const rows = [];
    const re = /"([0-9a-fA-F]+)"/g;
    let m;
    while ((m = re.exec(g)) !== null) rows.push(m[1]);
    if (rows.length === 0) continue;
    const f = new Float32Array(N * N);
    for (let y = 0; y < N && y < rows.length; y++) {
      for (let x = 0; x < Math.min(N, rows[y].length); x++) {
        const level = Math.max(0, parseInt(rows[y].charAt(x), 16) || 0);
        f[x + y * N] = level / 15.0;
      }
    }
    faces.push(f);
  }
  faceCount = faces.length;
}

function draw() {
  background(0);
  stageScale = min(width / W, height / H);
  stageX = (width - W * stageScale) / 2;
  stageY = (height - H * stageScale) / 2;

  readCamera();
  updateVisit();
  updateEvent();
  scan();
  addEyes();
  if (glitches && millis() > nextGlitch) {
    startGlitch(Math.floor(R(3, 8)));
    nextGlitch = millis() + Math.floor(R(5000, 13000));
  }
  render();

  drawingContext.imageSmoothingEnabled = true;
  drawingContext.drawImage(off, stageX, stageY, W * stageScale, H * stageScale);

  drawMessages();
  drawTouchButtons();
}

// ---------- timing ----------

function updateVisit() {
  const now = millis();
  form = 0;
  eyes = 0;
  power = 0;
  tilt = 0;
  size = 1;
  if (faceCount === 0) return;
  if (!present && now > nextAt) summon();
  if (!present) return;

  const age = now - startAt;
  if (age > stay) {
    present = false;
    nextAt = now + Math.floor(R(3500, 14000));
    return;
  }

  // eyes lead the way, with the odd blink
  eyes = Math.min(constrain(age / 700.0, 0, 1), constrain((stay - age) / 500.0, 0, 1));
  if (noise(seed, now * 0.004) > 0.72) eyes = 0;

  const inn = constrain((age - 1200) / 3200.0, 0, 1);
  const out = constrain((stay - 400 - age) / 1800.0, 0, 1);
  form = Math.min(inn, out);

  const a = constrain((age - actStart) / 4000.0, 0, 1);
  power = a * a * (3 - 2 * a);
  if (act === JAW && a > 0.9) power += R(-0.04, 0.04);     // trembling
  if (act === TILT) tilt = power * 0.75 * (seed % 2 < 1 ? -1 : 1);
  if (act === LUNGE) size = 1 + Math.pow(constrain((age - actStart - 1500) / 900.0, 0, 1), 3) * 1.1;
  if (act === WATCH) form *= 0.4;                           // never fully arrives
}

function summon() {
  if (faceCount === 0) return;
  who = (who + 1 + Math.floor(R(0, Math.max(1, faceCount - 1)))) % faceCount;
  style = Math.floor(R(0, 4));

  // the jaw drop is the favourite, but never twice running
  const roll = Math.random();
  act = roll < 0.45 ? JAW : roll < 0.6 ? MANY_EYES : roll < 0.75 ? TILT : roll < 0.88 ? WATCH : LUNGE;
  if (act === lastAct) act = (act === JAW) ? Math.floor(R(1, 5)) : JAW;
  lastAct = act;

  present = true;
  startAt = millis();
  stay = Math.floor(R(8500, 12500));
  actStart = Math.floor(R(3600, 4800));
  seed = R(0, 100);

  es = Math.random() < 0.15 ? R(0.9, 1.1) : R(0.4, 0.75);
  ex = es > 0.85 ? 0.5 : R(0.18, 0.82);
  ey = es > 0.85 ? 0.44 : R(0.3, 0.52);
}

function updateEvent() {
  const now = millis();
  if (eventKind !== QUIET && now - eventStart > eventLength) {
    eventKind = QUIET;
    nextEvent = now + Math.floor(R(3000, 9000));
  }
  if (eventKind === QUIET && now > nextEvent) startEvent(1 + Math.floor(R(0, 4)));
}

function startEvent(kind) {
  eventKind = kind;
  eventStart = millis();
  eventLength = Math.floor(R(1500, 3800));
  evX = R(0.1, 0.9);
  evY = R(0.15, 0.65);
  if (eventKind === ECHO) old.set(scene);   // remember how you looked just now
}

// ---------- drawing the world with points ----------

function addPoint(u, v, depth, lum) {
  PX[head] = (u - 0.5) * W + R(-1.5, 1.5);
  PY[head] = (v - 0.5) * H + R(-1.5, 1.5);
  PZ[head] = (depth - 0.4) * 150 + R(-5, 5);
  PL[head] = lum + R(-20, 35);
  born[head] = frameCount;
  head = (head + 1) % MAXP;
}

// face coordinates (0..1) to screen coordinates (0..1)
function screenU(fu, fv) {
  const x = (fu - 0.5) * es * size, y = (fv - 0.5) * es * size;
  return ex + (x * Math.cos(tilt) - y * Math.sin(tilt)) * H / W;
}

function screenV(fu, fv) {
  const x = (fu - 0.5) * es * size, y = (fv - 0.5) * es * size;
  const lift = act === JAW ? power * 0.1 * es : 0;
  return ey - lift + x * Math.sin(tilt) + y * Math.cos(tilt);
}

const EYE_U = [0.50, 0.30, 0.70, 0.40, 0.62];
const EYE_V = [0.20, 0.57, 0.55, 0.84, 0.07];

function scan() {
  const hx = noise(frameCount * 0.025, 3) * 1.8 - 0.4;
  const hy = noise(frameCount * 0.025, 9) * 1.8 - 0.4;
  const since = (millis() - eventStart) / 1000.0;
  const lift = act === JAW ? power * 0.1 * es : 0;
  const cs = Math.cos(tilt), sn = Math.sin(tilt);

  for (let k = 0; k < NEWP; k++) {
    let u = Math.random();
    let v = Math.random();
    if (k % 4 === 0) {
      u = hx + randomGaussian() * 0.07;
      v = hy + randomGaussian() * 0.09;
    }
    if (form > 0 && k % 3 === 1) {               // extra detail on the face
      u = ex + R(-0.42, 0.42) * es * size * H / W;
      v = ey + R(-0.52, 0.52) * es * size;
    }
    if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;

    const cx = Math.min(CW - 2, Math.floor(u * CW));
    const cy = Math.min(CH - 2, Math.floor(v * CH));
    const d = scene[cx + cy * CW];
    const edge = Math.abs(d - scene[cx + 1 + cy * CW]) + Math.abs(d - scene[cx + (cy + 1) * CW]);
    let depth = d;
    let lum = 35 + d * 200 + edge * 450;
    let keep = 0.28 + d * 0.6 + edge * 3;
    let pu = u, pv = v;                          // where the point is drawn
    let tight = 0;

    if (eventKind === PULSE) {                   // a ripple through the room
      const ring = Math.abs(Math.hypot(u * 1.33 - evX * 1.33, v - evY) - since * 0.55);
      if (ring < 0.04) {
        lum += 90;
        depth += 0.5;
        keep += 0.4;
      }
    }
    if (eventKind === DROPOUT) {                 // the sensor loses a region
      const hole = Math.hypot(u * 1.33 - evX * 1.33, v - evY);
      if (hole < 0.35 * Math.sin(Math.PI * constrain(since * 1000 / eventLength, 0, 1))) keep *= 0.08;
    }
    if (eventKind === ECHO) {                    // a second you, slightly out of place
      const ox = Math.max(0, Math.min(CW - 1, cx - 55 * (evX < 0.5 ? 1 : -1)));
      const was = old[ox + cy * CW];
      if (Math.random() < 0.4) {
        lum = was * 170;
        keep = was * 0.8;
        depth = was * 0.6;
      }
    }

    if (form > 0) {
      // which part of the face lives here?
      const x = (u - ex) * W / H;
      const y = v - ey + lift;
      const fu = (x * cs + y * sn) / (es * size) + 0.5;
      const fv = (y * cs - x * sn) / (es * size) + 0.5;

      const jaw = act === JAW ? power : 0;
      const middle = Math.max(0, 1 - Math.abs(fu - 0.5) / 0.38);
      const sv = fv > 0.62 ? 0.62 + (fv - 0.62) / (1 + jaw * 1.9 * middle) : fv;
      const ox = (fu - 0.5) / 0.38;
      const oy = (fv - 0.52) / (fv > 0.52 ? 0.5 + jaw * 0.8 : 0.5);
      const r = ox * ox + oy * oy;

      // each patch of the face arrives at its own moment
      let when = noise(fu * 5 + seed, fv * 5);
      if (style === RISE) when = lerp(when, 1 - fv * 0.8, 0.6);
      if (style === DRIP) when = lerp(when, fv * 0.8, 0.6);
      let m = constrain((form * 1.5 - when) * 2.5, 0, 1);
      m *= constrain((1.15 - r) * 2.5, 0, 1);    // soft edge into the room

      if (fu >= 0 && fu < 1 && sv >= 0 && sv < 1 && m > 0 && Math.random() < m) {
        let e = photo(who, fu, sv);

        if (act === MANY_EYES && power > 0) {    // more eyes open, one by one
          for (let i = 0; i < 5; i++) {
            const open = constrain(power * 5 - i, 0, 1);
            const away = Math.hypot(fu - EYE_U[i], fv - EYE_V[i]);
            if (open > 0 && away < 0.1 * open) {
              e = photo(who, 0.33 + (fu - EYE_U[i]), 0.38 + (fv - EYE_V[i]) / open);
            }
          }
        }

        const socket = Math.min(Math.hypot(fu - 0.33, fv - 0.38), Math.hypot(fu - 0.67, fv - 0.38));
        if (socket < 0.09) e *= 0.85;              // keep the real eyes

        let mouth = false;
        if (jaw > 0.04) {
          const mx = (fu - 0.5) / (0.14 + jaw * 0.06);
          const my = (fv - 0.71 - jaw * 0.24) / (0.01 + jaw * 0.32);
          const hole = mx * mx + my * my;
          if (hole < 1) {
            e = 0;
            mouth = true;
            // uneven teeth
            const reach = 0.75 - noise(fu * 40, seed) * 0.6;
            if (hole > 0.4 && Math.abs(my) > reach && Math.sin(fu * 150) > -0.1) e = 0.8;
          } else if (hole < 1.5) {
            e = Math.min(1, e + 0.3);
          }
        }

        // blend with the room instead of pasting over it.
        // Dark parts of the photo are just the photo's background, so the room
        // shows through there (the open mouth stays truly dark).
        const presence = mouth ? 1 : constrain(e * 6, 0, 1);
        const mix = 0.95 * constrain((1.15 - r) * 2.5, 0, 1) * presence;
        lum = lerp(lum * 0.6, 8 + Math.pow(e, 1.15) * 265, mix);
        depth = lerp(depth, 0.45 + e * 0.35, mix);
        keep = lerp(keep, 0.2 + e * 0.8, mix);
        tight = m * presence;                      // less scatter once settled

        // pixels drift in from elsewhere and settle into place
        const loose = Math.pow(1 - m, 2) + Math.pow(1 - form, 2) * 0.7;
        if (style === GATHER || style === PATCHES) {
          const angle = noise(fu * 3, fv * 3, seed) * TWO_PI * 3;
          const far = style === GATHER ? 0.22 : 0.05;
          pu += Math.cos(angle) * loose * far;
          pv += Math.sin(angle) * loose * far;
        }
        if (style === RISE) pv += loose * R(0.05, 0.3);
        if (style === DRIP) pv -= loose * R(0.05, 0.3);
      }
    }

    if (Math.random() > keep) continue;
    addPoint(pu, pv, depth, lum);
    if (tight > 0) {                            // calm the jitter on faces
      const last = (head + MAXP - 1) % MAXP;
      PX[last] = lerp(PX[last], (pu - 0.5) * W, tight);
      PY[last] = lerp(PY[last], (pv - 0.5) * H, tight);
      PL[last] = lerp(PL[last], lum, tight * 0.7);
    }
  }
}

function addEyes() {
  if (eyes > 0) {
    for (let k = 0; k < 36; k++) {
      if (Math.random() > eyes * (1 - 0.93 * form)) continue;
      const eu = k % 2 === 0 ? 0.33 : 0.67;
      const spread = (1.3 + es * size * 4) * (1 - 0.6 * form);
      addPoint(screenU(eu, 0.38) + randomGaussian() * spread / W,
               screenV(eu, 0.38) + randomGaussian() * spread * 0.7 / H, 1.0, 235);
    }
  }
  if (eventKind === FAR_EYES && !present) {     // something small, watching
    for (let k = 0; k < 8; k++) {
      const side = k % 2 === 0 ? -0.012 : 0.012;
      addPoint(evX + side + randomGaussian() * 0.0015, evY + randomGaussian() * 0.002, 0.8, 190);
    }
  }
}

// ---------- glitches ----------

function startGlitch(frames) {
  glitchUntil = frameCount + frames;
  ghost = Math.floor(R(5, 18));
  for (let i = 0; i < gx.length; i++) {
    gw[i] = Math.floor(R(60, 260));
    gh[i] = Math.floor(R(6, 40));
    gx[i] = Math.floor(R(0, W - gw[i]));
    gy[i] = Math.floor(R(0, H - gh[i]));
    gs[i] = Math.floor(R(-22, 22));
  }
  if (Math.random() < 0.4) flashFace();         // sometimes
}

// a face made of the same points as everything else
function flashFace() {
  if (faceCount === 0) return;
  const f = Math.floor(R(0, faceCount));
  const s = R(0.3, 0.65);
  const cu = R(0.15, 0.85), cv = R(0.25, 0.65);
  const count = Math.floor(s * s * 28000);
  for (let k = 0; k < count; k++) {
    const fu = Math.random(), fv = Math.random();
    const e = photo(f, fu, fv);
    if (Math.random() > e * 0.9) continue;      // broken and incomplete
    addPoint(cu + (fu - 0.5) * s * H / W, cv + (fv - 0.5) * s, 0.3 + e * 0.6, e * 270);
    born[(head + MAXP - 1) % MAXP] = frameCount - Math.floor(R(4, 16));  // dies quickly
  }
}

// ---------- screen ----------

function render() {
  for (let i = 0; i < glow.length; i++) glow[i] *= 0.45;

  // handheld camera: slow drift, a little roll, a tiny tremor
  const t = frameCount * 0.018;
  const shakeX = (noise(t, 11) - 0.5) * 22 + (noise(t * 9, 12) - 0.5) * 4;
  const shakeY = (noise(t, 21) - 0.5) * 18 + (noise(t * 9, 22) - 0.5) * 4;
  const roll = (noise(t * 0.8, 31) - 0.5) * 0.035;
  const cs = Math.cos(roll), sn = Math.sin(roll);

  for (let i = 0; i < MAXP; i++) {
    const age = frameCount - born[i];
    if (age >= LIFE || age < 0) continue;

    const persp = 1.03 * 700 / (700 - PZ[i]);
    const x = PX[i] * persp, y = PY[i] * persp;
    // nearer points move more, which gives depth
    const near = 1 + PZ[i] / 200;
    const sx = Math.trunc(W / 2 + x * cs - y * sn + shakeX * near);
    const sy = Math.trunc(H / 2 + x * sn + y * cs + shakeY * near);
    if (sx < 0 || sx >= W - 1 || sy < 0 || sy >= H - 1) continue;

    let lum = PL[i] * (1 - 0.7 * age / LIFE);
    if (age === 0) lum += 45;
    const p = sx + sy * W;
    if (lum > glow[p]) glow[p] = lum;
    if (lum * 0.65 > glow[p + 1]) glow[p + 1] = lum * 0.65;
    if (lum * 0.65 > glow[p + W]) glow[p + W] = lum * 0.65;
  }

  const glitching = frameCount < glitchUntil;
  for (let y = 0; y < H; y++) {
    const row = y * W;
    for (let x = 0; x < W; x++) {
      let sx = x;
      if (glitching) {
        for (let i = 0; i < gx.length; i++) {
          if (x >= gx[i] && x < gx[i] + gw[i] && y >= gy[i] && y < gy[i] + gh[i]) {
            sx = Math.max(0, Math.min(W - 1, x + gs[i]));
          }
        }
      }
      let v = glow[sx + row];
      if (glitching && sx >= ghost) v = Math.max(v, glow[sx - ghost + row] * 0.4);
      if (Math.random() < 0.035) v += 15 + Math.random() * 65;
      const g = v < 0 ? 0 : (v > 255 ? 255 : v | 0);
      off32[x + row] = 0xff000000 | (g << 16) | (g << 8) | g;
    }
  }
  offCtx.putImageData(offData, 0, 0);
}

function photo(f, u, v) {
  const face = faces[f];
  const x = constrain(u, 0, 1) * (N - 1);
  const y = constrain(v, 0, 1) * (N - 1);
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const x1 = Math.min(x0 + 1, N - 1), y1 = Math.min(y0 + 1, N - 1);
  const top = lerp(face[x0 + y0 * N], face[x1 + y0 * N], x - x0);
  const bot = lerp(face[x0 + y1 * N], face[x1 + y1 * N], x - x0);
  return lerp(top, bot, y - y0);
}

// ---------- messages ----------

function drawMessages() {
  noStroke();
  textAlign(CENTER, TOP);
  textSize(Math.max(12, Math.min(width, height) * 0.025));
  if (faceCount === 0) {
    fill(255, 120, 120);
    text("No faces yet: paste the PHOTOS block into PHOTOS_TEXT at the bottom of the sketch file.",
         width / 2, 12, width - 24);
  } else if (camErr) {
    fill(200, 200, 200, 170);
    text("No camera available, showing a simulated view.", width / 2, 12, width - 24);
  }
  textAlign(LEFT, BASELINE);
}

// ---------- touch buttons ----------

const BTN = ["SUMMON", "JAW", "EVENT", "GLITCH", "SAVE"];

function showButtons() {
  return isTouchDevice || usingTouch;
}

function buttonRects() {
  const n = 5, gap = 6;
  const bh = constrain(min(width, height) * 0.09, 36, 48);
  const stageR = stageX + W * stageScale;
  const stageB = stageY + H * stageScale;
  const rects = [];
  if (height - stageB >= bh + 16 || width - stageR < 96) {
    const bw = Math.min(96, (width - 16 - gap * (n - 1)) / n);
    const x0 = (width - (bw * n + gap * (n - 1))) / 2;
    const y0 = height - bh - 8;
    for (let i = 0; i < n; i++) rects.push({ x: x0 + i * (bw + gap), y: y0, w: bw, h: bh });
  } else {
    const bw = 88;
    const bh2 = Math.min(bh, (height - 16 - gap * (n - 1)) / n);
    const x0 = width - bw - 8;
    const y0 = (height - (bh2 * n + gap * (n - 1))) / 2;
    for (let i = 0; i < n; i++) rects.push({ x: x0, y: y0 + i * (bh2 + gap), w: bw, h: bh2 });
  }
  return rects;
}

function btnAt(px, py) {
  if (!showButtons()) return -1;
  const rects = buttonRects();
  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return i;
  }
  return -1;
}

function drawTouchButtons() {
  if (!showButtons()) return;
  const rects = buttonRects();
  textAlign(CENTER, CENTER);
  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    const on = (i === 3 && !glitches);
    fill(20, 20, 20, 170);
    stroke(255, 255, 255, on ? 60 : 130);
    strokeWeight(1.2);
    rect(r.x, r.y, r.w, r.h, 8);
    noStroke();
    fill(255, 255, 255, on ? 120 : 230);
    textSize(Math.max(10, r.h * 0.3));
    text(BTN[i], r.x + r.w / 2, r.y + r.h / 2);
  }
  textAlign(LEFT, BASELINE);
}

// ---------- actions (keys and buttons share these) ----------

function doSummon() {
  summon();
}

function doJaw() {                              // force a jaw drop
  summon();
  act = lastAct = JAW;
}

function doEvent() {
  startEvent(1 + Math.floor(R(0, 4)));
}

function doGlitchToggle() {
  glitches = !glitches;
  glitchUntil = 0;
}

function doSave() {
  // save just the picture, not the black bars around it
  const img = get(Math.round(stageX), Math.round(stageY), Math.round(W * stageScale), Math.round(H * stageScale));
  save(img, "horror-" + nf(photoCount++, 4) + ".png");
}

function doButton(i) {
  if (i === 0) doSummon();
  else if (i === 1) doJaw();
  else if (i === 2) doEvent();
  else if (i === 3) doGlitchToggle();
  else if (i === 4) doSave();
}

// ---------- input ----------

function keyPressed() {
  if (key === " ") {
    doSummon();
    return false; // don't scroll the page
  }
  if (key === "j" || key === "J") doJaw();
  if (key === "e" || key === "E") doEvent();
  if (key === "g" || key === "G") doGlitchToggle();
  if (key === "s" || key === "S") doSave();
}

// Mouse. Defining this also stops p5 from calling touchStarted for mouse clicks.
function mousePressed() {
  window.focus();
}

// Touch: tap anywhere to summon a face, or press a button.
function touchStarted(e) {
  if (e && e.type && e.type.indexOf("touch") !== 0) return;
  usingTouch = true;
  const tc = touches[touches.length - 1];
  if (tc) {
    const b = btnAt(tc.x, tc.y);
    if (b >= 0) doButton(b);
    else doSummon();
  }
  return false;
}

function mouseMoved() {
  if (usingTouch && touches.length === 0) usingTouch = false;
}

// ---------- webcam ----------

function startCamera() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    camErr = true;
    return;
  }
  vid = document.createElement("video");
  vid.setAttribute("playsinline", "");
  vid.muted = true;
  vid.autoplay = true;
  vid.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none;";
  document.body.appendChild(vid);

  navigator.mediaDevices.getUserMedia({
    video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
    audio: false
  }).then((stream) => {
    vid.srcObject = stream;
    const p = vid.play();
    if (p && p.catch) p.catch(() => {});
    camOK = true;
  }).catch(() => {
    camErr = true;
  });
}

function readCamera() {
  if (camOK && vid && vid.readyState >= 2 && vid.videoWidth > 0) {
    // take the middle 4:3 part of the picture, mirrored, scaled down to CW x CH
    const vw = vid.videoWidth, vh = vid.videoHeight;
    let sw = vw, sh = vw * CH / CW;
    if (sh > vh) {
      sh = vh;
      sw = vh * CW / CH;
    }
    const sx = (vw - sw) / 2, sy = (vh - sh) / 2;
    vctx.save();
    vctx.translate(CW, 0);
    vctx.scale(-1, 1);
    vctx.drawImage(vid, sx, sy, sw, sh, 0, 0, CW, CH);
    vctx.restore();
    const d = vctx.getImageData(0, 0, CW, CH).data;
    for (let i = 0, o = 0; i < CW * CH; i++, o += 4) {
      const g = Math.max(d[o], d[o + 1], d[o + 2]) / 255.0;   // brightness
      scene[i] = constrain((g - 0.5) * 1.35 + 0.5, 0, 1);
    }
  } else if (camErr) {
    // no camera: a slowly moving soft shape stands in for the room
    const t = frameCount * 0.01;
    for (let y = 0; y < CH; y++) {
      for (let x = 0; x < CW; x++) {
        const dx = x / CW - (0.5 + 0.2 * Math.sin(t)), dy = y / CH - (0.55 + 0.1 * Math.cos(t * 1.3));
        const blob = Math.max(0, 1 - Math.hypot(dx * 1.3, dy) * 2.2);
        scene[x + y * CW] = constrain(0.25 + blob * 0.6 + (noise(x * 0.03, y * 0.03, t) - 0.5) * 0.4, 0, 1);
      }
    }
  }
}

// ===== FACE DATA =====
// Paste the whole "final String[][] PHOTOS = { ... };" block from the Processing sketch
// between the backticks below, exactly as it is (do not edit it).
const PHOTOS_TEXT = `
{ // 1: bulging eyes
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000010000025545611202004647a999a9988a9b831000120000000000000000000000",
"0000000000000000001123001221108d20111fffeff5b6280dfdaffffffffffeedd51100140000000000000000000000",
"000000000000000000123200122101c800106ffeaf95a1513fab9ffffeffffefeed90000041000000000000000000000",
"000000000000000001123000132006c10000bffbbe595010be9b9ffffeefffeefeed2000033000000000000000000000",
"00000000000000001123200023001c800002eff8db390003faaaafeffeeefeedffee6000003000000000000000000000",
"00000000000000001234000033007c200005efe6d6560009f9c9cfeeedeedeeddffea000003100000000000000000000",
"0000000000000001123300005100b9200007ded8a261001dbad9dedddcdeccddceffe100002100000000000000000000",
"0000000000000001234200016003c740000addba5240007e9cc8dedddcddcbceccfff500000200000000000000000000",
"0000000000000012345100025008a740002acea9330000ccaca7ddddcbcccbcedbeff800000200000100000000000000",
"000000000000001234500004202aa741004acda5440005dbbca8edddcbcccaacdcdffa00000200000100000000000000",
"000000000000012345300003007a9670005bcd91930028bbcc89eddcbccccaabcdbdfb00010200000110000000000000",
"00000000000001235641000201aa97a0007bcd44a0116aabbb59dddcccccbbbbcdbbfe20030300000110000000000000",
"00000000000011345740000103aabab0009cd829702399abba49ccdcccdcbcbbdedcdf40030300000111000000000000",
"000000000000123568500000089cbca010ad986a3216aacbc94bccccdcdcccccdeeede60040300000121000000000000",
"0000000000011245784000112abbbc902079ac7634669cbbc75cbbbcddcccbcccdefed70041300000021000000000000",
"0000000000012346896000336bcabd90557cda847986acbbb57dcbcddccdcbbbbcdeed60033500000021100000000000",
"00000000000123578aa000549ddcbd808abdca76aa79cccbb59cbcddddcddcbbabcded40035500000022110000000000",
"00000000001124579ac00047cecba9507accb988bb8acbbbb59cbddddddccbbaabcedb40036400000022110000000000",
"00000000001234689bc00059ddcaa93079aa9ab9ab9bbbbb95bbcdddeecbaa999aced865138400000013210000000000",
"0000000000123578ac80005aedcba9305568a9aba98aaabb85bcccbccb86654689ced77721b500000003211000000000",
"0000000001124579bc20006ceddb98312113699aa89aabba67bbcba97510000005aee979609400000002311000000000",
"0000000001234689bb10018cdda7300000000588999aaaa968aaba9510000000004bf98ba57300000001321000000000",
"000000000123568aca2003bdda4000000000004799aa9aaa99aaa850000000000006fa8bddb300000001321000000000",
"000000001124579acb0004ddc5000566320000048aaaaaaabbaa960000079cda4000cb7cdfd300000001321100000000",
"000000001134679bcb0007ec91009cddb8520000699aaaaaaba9830004bdfffffb005b7cefe400000000332100000000",
"00000000123468abdb000aea7006efdaacb750003899aaaabbab700039cdffffffa01c8ceff500000000332100000000",
"00000000123468acda000dea600cec2004cb7300179aaaabbbba300079cedffffff20c9cfff600000000232100000000",
"00000000123578acda001eea601ee500003b8500069bbabbccc800037b92006ffef60cadfff700000000242110000000",
"00000001124579acda102fea602fc1000008a600059bbbccccb5000489100005fff70bacfff700000000143110000000",
"00000001134679bceb002fea701ec00000069700049bbcdcdcb6000585000000def50aadfff600000000143210000000",
"00000001234689bdeb002fdb940bd4000008740004abccdddca6000485000000cdc009befff600000000143210000000",
"0000000123468abcec001edca704a9300058400005abccddedb8000267000002ab800abefff300000000053210000000",
"0000000123568acdea000ddca70069865774200016abbccdedb920004850002999007bdfffd200000000153210000000",
"00000001234689bdc8000bfca630035565200001469bbccdedba5000047756887003acefffb000000000253210000000",
"000000011245689aa8000afdb733100000000014679abbdeedcb7000001455440018bdefeea000000000354210000000",
"0000000123578acdec0007fcc842331000010156789abcdeeddca40000000000049bdeffee8000000000344211000000",
"0000001124579bcded0005fdb96311343210169889aabccdedddb83000000000479cefffed8000000000334311000000",
"0000001124579bcdee0001eeba852000000179aa9aaabcdeedcdba7100355554449cfffedb6000000000334311000000",
"0000001124579bcdee00009eba9631000027aaaa9aaabcdedcccbaa61001320016aceeedb95000000000333311000000",
"0000001124579bceed00004ddba86421247aaab99aaabcdddcbbbaa95310000358acdddc973000000000154321000000",
"0000001134579bceec00004cdba9765568aaaaa99aabcddddbbbbaaa975323578abcddd9520000000000044321000000",
"0000001124579bceec00001adca9877679aaaaa99aabcddddcbbabbbbb977678aaccccb9300000000000043321000000",
"0000001124579bceec0000049bb98888889aa9999aacddeedcbbabbbbba99789accccbaa500000000000043311000000",
"0000001124579bcdeb00000179998889899999999abcdeeeddcbaabbbba9989accbbb988500000000000044311000000",
"0000001124579bcdea00000178788899899a9999abcddeeedddcbbbbbbaaa9aabcba8442100000000000034311000000",
"0000000124579bcdea00000079777888899a9888accdeefeeedcbbbbbbbaaaaaba864320000000000000023311000000",
"0000000124579bcdea00000069877888899a9779bbbcddeeeeedbbbbbbba9a9875436521000000000000013211000000",
"0000000123579acde91000004898778899aa9779aaba9bbbcdedbabbbbb9987642476453000000000000003211000000",
"0000000123568abde9000000179987789aaa9779966998999bccbabbbaaaa97546872772000000000000003210000000",
"0000000123568abce7000000058878779aaa97797001885005ababcbbbaba86669923a62000000000000003210000000",
"0000000123468aace60000000378787899aa977960008930019aabbbcbbba877aa219950000000000000003210000000",
"0000000123468aace8000000015778889aaa987860039a70009a9bcccbbb9989b308a730000000000000003210000000",
"000000011345799cd90000000047779a9aaa98787217abb504aaabcccbcaaabb308b7410000000000000013210000000",
"000000011245799ccb0000000036856a9aaa988775589bdb78baaccccbbaabb207c75200000000000000013100000000",
"000000001235789cbc00000000058736bbaaa99886689bdc99abbcccbbaaba104d943000000000000000012100000000",
"000000001235689bcd100000000368617cbaa99887789abb99abcccbbbacb004b9531000000000000000022100000000",
"000000001234688add100000000057940acbb99887899aba99abcccbbbc8005aa6410000000000000000022100000000",
"000000001124588acc1000000000269820abba9888899aaaaabbcccbcd5007bb84300000000000000000011100000000",
"0000000011235789cc1000000000048a7009ca998999aaaaabcccccdc4005ac973000000000000000000121100000000",
"0000000001235689cb3000000000016a96007b99aaa99abbbbccccd90006aa9740000000000000000000111000000000",
"000000000123468aba30000000000028b94006baaaaaaaabbccccc60006baa8400000000000000000000111000000000",
"0000000001124579ab100000000000028a840039bbaaaaabccccb20017bb975000000000000000000000011000000000",
"0000000000123578ac1000000000000039a830007cba99bbccc700038aa9851000000000000000000000011000000000",
"0000000000123468aa2000000000000004997300049a99acb9400049a998620000000000000000000000010000000000",
"000000000011245798200000000000000049974000036777300005899887300000000000000000000000010000000000",
"000000000001235688200000000000000004887420000000000478888874100000000000000000000000010000000000",
"000000000001234687300000000000000000387644300000246898888751000000000000000000000000000000000000",
"000000000001123577400000000000000000048766543334567887787510000000000000000000000000000000000000",
"000000000000123466500000000000000000004987666556777678875100000000000000000000000000000000000000",
"000000000000112456600000000000000000300599766677777899862111000000000000000000000000000000000000",
"000000000000012356600000000000000000120069976666678998533321000000000000000000000000000000000000",
"000000000000011345500000000000000000250006987666788875344311000000000000000000000000000000000000",
"000000000000001234500000000000000000210001488777888644455311000000000000000000000000000000000000",
"000000000000001233400000000000000000000100245665655445565221000000000000000000000000000000000000",
"000000000000000122300000000000000000000011223334344556675221000000000000000000000000000000000000",
"000000000000000122200000000000000000000001234334555667775221000000000000000000000000000000000000",
"000000000000000011100000000000000000000001134445566677764211000001000000000000000000000000000000",
"000000000000000010000000000000000000000001235555677777764211000001000000000000000000000000000000",
"000000000000000000000000000000000000001101234665677788764211001101000000000000000000000000000000",
"000000000000000000000000000000000000012101124566777887664211001211000000000000000000000000000000",
"000000000000000000000000000000000000033101123566777877654211001210000000000000000000000000000000",
"000000000000000000000000000000000000243101123456688887654210002320000000000000000000000000000000",
"000000000000000000000000000000000000433210112455678877543111002330000000000000000000000000000000",
"000000000000000000000000000000000000432211112355677876542111012331000000000000000000000000000000",
"000000000000000000000000000000000000331111111355677876543111112331000000000000000000000000000000",
"000000000000000000000000000000000000221121122245678876543211111221000000000000000000000000000000",
"000000000000000000000000000000000000111112112235678876543211111110000000000000000000000000000000",
"000000000000000000000000000000000000111112223335789987654221111110000000000000000000000000000000",
"000000000000000000000000000000000000011112112223456655431000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000"
},
{ // 2: grey skin
"00000000000000000000000001233345567aaabaaa778799acddc856559dba9765432110000000000000000000000000",
"00000000000000000000000012233445547aa9abccbaa9ba99bba7575478bb9875432210000000000000000000000000",
"0000000000000000000000011222345662388799bcccbabda7788866546668a986543221000000000000000000000000",
"00000000000000000000001111223457634676699bbccbacba8768864345438a87654321100000000000000000000000",
"00000000000000000000011101234557766765588aabdbaabadb999865565329a8765432110000000000000000000000",
"0000000000000000000011100124677787876569789aca9abcdd999987798623ba876543211000000000000000000000",
"00000000000000000001111112246888888756698788aba99bcc86bba768b9716aa97654321100000000000000000000",
"00000000000000000001111123234687888633588899aba76acca38aa986caa625aa9765432110000000000000000000",
"00000000000000000011113446534576787665568acccca88bfdb53569aabdc9319ca876543210000000000000000000",
"000000000000000001112335785356878879bb88cffffedcccdec74347accdeb506cb987643221000000000000000000",
"000000000000000001112334786468a78abdffb8dfffffeddddeec97ababdccb822cca98754321100000000000000000",
"000000000000000012122334555568857acefeb7bffffffdddeeffd9bebada567409dba9865432110000000000000000",
"000000000000000112123356544446778abcdeaabffefffddeeeffebbddabb656413dcba876532210000000000000000",
"000000000000000121233586544456899bcabdbbddfedffeeeeefffdceebbca96351adba987543211000000000000000",
"000000000000001221234686345666899abbbbbbccdfddffffedfffeedccbbbc92436ecba98654321000000000000000",
"00000000000000122123668954477789aaaaa9bcbbcffdeefffdfffeefba99aca4453ddcba8764321100000000000000",
"00000000000001222224677864446669bcaab76aaabccdfdcdfdeffddeb8899875443bdccb9865432100000000000000",
"00000000000001231135559756536768cdcacb779989abedcacddfeddc9689a876631aeccba976532110000000000000",
"00000000000011333124577769947879cedcbdcaab88bcddcabddeeeed96789a888518edcbb987543210000000000000",
"00000000000012324324589679978769cffdbdebbdcbcdddcbbddeecddd99889777517dddcba97643211000000000000",
"0000000000011242243556755669c98aaeffdefeeeedfebddccddffcccbbb989886307eddcbb98754321000000000000",
"0000000000012343134457744458ceaaaceeffffffffffccedcccffeec88a988896306eddccba9764321000000000000",
"00000000000123411134875345558cb999abfffffffdbddbedcccefffd6689867a6424dddccba9865321100000000000",
"000000000011344000339b2244535aaa9657befffeccaabcdedcdefeba657896697495cdccccb9875432100000000000",
"00000000001235500154574242113899753149baaa9ccaacdffddedda8647896697479cdccccba976432100000000000",
"00000000001235500255632233101467632104421349b99aeffeddcb87546765686227ccccccba986542110000000000",
"00000000011246600376742234321113332221100168988aeffdcb9988533442343213cdccccbaa87543210000000000",
"0000000001234660058854355332222223422322039ba88aeffdc96655511233222112bdccccbba97653211000000000",
"0000000001235760078863345420244444654323338aa989dfdba744311112353431009dcbbccba98654211000000000",
"000000000123577027766333333013445556744431346789bcba6432200123343452007dccbccba98754321000000000",
"0000000011245772486643353234333444446547531136899bb94223410245434354107dccbcccba8764321000000000",
"000000001234688459675247753454211000277466401589ab97423674355551114544adbcbbccba9765321000000000",
"00000000123568954856853666344410000000454674228ddc85335787554100000544bdccbbccba9865421100000000",
"0000000012357894354598545565329f008900025688646ceec5346988cf7a00000354bdccccbbba9875432100000000",
"00000000124579943545aa65578407ffb03d0012196a8766bdb53579befffca00001536accbbcbbaa875432100000000",
"0000000123323463237aba6aa95203fff000009f3797a8877c955669fffffe000002635acccbcbbba976432100000000",
"000000011100011112589a6ad9641137fb0002bfb598a8888b954678cfffff300012749dcccbbbbba976532100000000",
"000000011000232012545868b997554445764466988999766b854364668bdea11113748dcccbcbbba986532110000000",
"00000000000015422356586799886666767875358888997647a55222211222343324748dcbcccbbba986542110000000",
"000000000000012223568b967ba7777866556556aa88887445955310366545444235637dcbcbcccbb987542110000000",
"000000000000000325559ab76cc8788876667789aa799764568653216ba886545346725dcbcbccccba87543210000000",
"00000001000001234665589a8be9897767a9bbabaa558876668776227cdba9644458733cccccccccba87543210000000",
"00000001100002845656689a979aaa9888bbbc99aa627767867657435bbbbb864467633bccccccccba87543210000000",
"00000001200003a4265767999879bca989aaaa658a7567567767555248abbbb97776532accccbcccba97643210000000",
"0000000121001687654886998878aba99aa9a953599987667656a442369bbacca8765339ccccbcccba97643210000000",
"0000000122002788753686a87657aa999bcbb94359a986666765b733238bbbacc9745439cccbbbccba97643210000000",
"0000000123001547654777aa75359cbbbcccc9545aa7534567859a32337bba9aca954428cbcbbbccba97643210000000",
"00000001232006545436868da5457bccddccc9656aa632235688aa414669cbaacba74427cbccbbcbba97643210000000",
"000000012340148755347a7aa6567aabcedba85678842222499cdb414966ac99aba96548cbccbbcbba97643210000000",
"000000012352146a7555689875579bbabdeb9656876521334acbfc5249a6798888998769bbbbbbcbba97643210000000",
"0000000123462547953346688679aabcccdda567875533456adadb6559b987557667888abbbbbccbba87643210000000",
"000000012346756564323544777aa99bbbbba667776676548cdeb95558cb97546655799abbbbbbcbba87543210000000",
"00000001124577667633444356789878a9ba9879769999957ccffa5546bb9755675469abbbbbbbbba987543210000000",
"00000001123567769944432256777877979b998975778a9769bcdb6455aba746775458abbbbbbbbba987543210000000",
"00000001123467897104421246765677878ba9aa6540036666798763369ba847876447abbbbbbbbba987542110000000",
"0000000112345789a202442246765677999baaac6330001576554311169a9967a87557abbbbbbbbba986532110000000",
"0000000112345688aa44543235677689abbaaaaca0001002553111002699a877997568bbbbbbbbaba986532110000000",
"00000001123456789ab8541134448989baabbaaac5004500022100004789aa8877757abbbbbbbaaa9976432100000000",
"000000001234567899a9661123336a99cb9aca9aab4036400001011467988bb876647bbbbbaaaaa99876432100000000",
"000000001234567899a967401332599abbaaca99aaa6775200022346b89a89c976427bbbbaaaaa998875432100000000",
"000000001223556789aa566102434899baacc999aaa99a9522466568b99b988b74227bbbaaa999988765321100000000",
"000000001123456789ab5562124546889aabb989abaaaaa9679aa98aa98b9a8874228aaa999888887664321100000000",
"0000000011234567899b746413454456899879799bb999998aaaaaaaba7a999663239aa9887788887654321000000000",
"0000000001234567789a83663353222368755b889ab8999889aa88999979787432149998877778877654321000000000",
"0000000001234556789a94565453222034444daa87989887789877879867755312258888777777777654211000000000",
"00000000011234567899a6456654111100234b8996565555454456658665632331367777777677776643211000000000",
"00000000011234567889a845776521200001267496332100000023345444430143467777666667776543210000000000",
"00000000001234567789aa55787542210000014263000000000000012102220135566666666667776532100000000000",
"000000000012344567899a7567a854430001000021000000000000000000000233566666666666765321000000000000",
"000000000011234567889985568984662003345294270056004000030000000234555555556666542100000000000000",
"0000000000012344567888844668987740005afcff6d607f30bb297f9133112345555555554433311000000000000000",
"0000000000011234556778842567a9a8611018ffdf79736f909f8cdff764323454444434442112210000000000000000",
"00000000000012334556678523669789632201cd7776577c958daac9e853333442222233442023211000000000000000",
"0000000000001123345567751366697785220028679999bcb99baaa88422334531112344433133110000000000000000",
"000000000000012334456676226868888732200379bbbceecdbbbba86313434531112344433122110000000000000000",
"0000000000000112334556662247887777633000259bbcdebddba9533214444421112444333221110000000000000000",
"000000000000011223445666323569867785320001477653379864100125543321212444332221110000000000000000",
"000000000000001123344443223467767786421000011100002310000135533221123443332221100000000000000000",
"000000000000001111112221233347866787731110000000000000000245532121134443332211100000000000000000",
"000000000000000000000232234236865677653210000000000000001355532111234333332211000000000000000000",
"000000000000000000000232244334685667655410000000000000013565421111234334432111000000000000000000",
"000000000000000000001122245432575466776642100000000000036666321111133334432110000000000000000000",
"000000000000000000001122235543455466899976420100001123368754222111233334421100000000000000000000",
"00000000000000000000012222466333455689aa89874333344556778762112111233334421100000000000000000000",
"000000000000000000000111114685533446789a999a9666667778888741012111243334311000000000000000000000",
"000000000000000000000110013577542235578998a99876666677887520012112343223210000000000000000000000",
"000000000000000000000000001467643222468897888765344556786410001113453222110000000000000000000000",
"000000000000000000000000001136654321357776677655334445664200001135564211100000000000000000000000",
"000000000000000000000000001112455432235665555533433444552100000146553110000000000000000000000000",
"000000000000000000000000000111235542223444444522443344442200001356421000000000000000000000000000",
"000000000000000000000000000111233443222223344443443334332111002455311000000000000000000000000000",
"000000000000000000000000000011233333332111233333333334332111113544210000000000000000000000000000",
"000000000000000000000000000001123343332200122222233323322222224443200000000000000000000000000000",
"000000000000000000000000000001122343332210000011124212323223434332100000000000000000000000000000",
"000000000000000000000000000001112234332221100011134223444334444321000000000000000000000000000000",
"000000000000000000000000000000111234332122111112244235655444443211000000000000000000000000000000"
},
{ // 3: white eyes
"000000000000000000000000000000000000000001111100000000000010000000000011000000000000000000000000",
"000000000000000000000000000000000000000001111100000000000000000000000001000000000000000000000000",
"000000000000000000000000000000000000000001100000000000000000000000000000100000000000000000000000",
"000000000000000000000000000000000000000000111000000000000000000000000000010000000000000000000000",
"000000000000000000000000000000000001000001122222100000110000100000000000001000000000000000000000",
"000000000000000000000000000000000011000012223333333322222121000000000000001100000000000000000000",
"000000000000000000000000000000000000000123334344333444322232211100000000000110000000000000000000",
"000000000000000000000000000000000000002234344445544454444434431100000000000010000000000000000000",
"000000000000000000000000000000000000002334445656665565556554432110000000000011000000000000000000",
"000000000000000000000000000000000000013344556655555555566554433210000000000001100000000000000000",
"000000000000000010000000000000000000034545565555555555555445443321000000000001100000000000000000",
"000000000000000010000000000011000000145555555555555555555556643321100000000000210000000000000000",
"000000000000000110000000000111110002336564555555555555556556644322010000000000111000000000000000",
"000000000000000100000000000001110004446655555555555555555655554332111000000000021000000000000000",
"000000000000001100000000000000000005566655555555555555555654444332101000000000022100000000000000",
"000000000000011100000000000000000124455555555555555555555654443332100000000000002100000000000000",
"000000000000011000000000001000001233444555555555555555555544443443100000000000002210000000000000",
"000000000000011000000000001100002243444555555555555555555544444443100000000000002210000000000000",
"000000000000121000000000001101012344444555555555555555555543444433210000000000000311000000000000",
"000000000000120000000001111110112344444555555555555555555543444543210110000000000321000000000000",
"000000000001110000000001111110123344444555555555555555444356444433210110000000000221100000000000",
"000000000001200000000011111100333344444445555555555555555544444332232100000000000032100000000000",
"000000000001100000000011111101423444444445555555555555555654443332232100000000000032110000000000",
"000000000011000000000011111101434444444445555555555555555554443333221100000000000023110000000000",
"000000000010000000000011001102434444445445555555555555444444443333221000000000000023210000000000",
"000000000010000000000011000102344443444445555555555555444443333343221011100000000003211000000000",
"000000000010000000000011000001222333344556555554676555444433333234321111100000000003321000000000",
"000000000000000000000110000001221000233444555546797655443333333344221111100000000002321000000000",
"0000000000000000000001100001000000000122332255569a9865434443333332210011000000000001321000000000",
"0000000000000000000001100000000000000021342135679ba865543422231100000011000000000000321100000000",
"000000000000000000011110000000000000001022201679bec864333321031000000000000000000000232100000000",
"00000000000000000011111000000000000000111122479acca753233221000000000000000010000000132100000000",
"00000000000000000000000000000019b9520111222368bbcca432211111245533000000000111000000032100000000",
"00000000000000000000000000001cfffffc643123446abcdd95411321039fffffb40000000110000000032100000000",
"0000000000000000000000000004cfffffffd54434447aefdc744113200afffffff70000000110000000013100000000",
"000000000000000000000000000bfffd1afffc6342147aefed842333219ffff8bffb2000000110000000003100000000",
"0000000000000000000000000009fff205ffffd632147addcb74111225ffff602ffb2000000110000000002000000000",
"0000000000000000000000100004ffff6cffff84322459cddb63011225dfffc39ff70000000000100000001000000000",
"00000000000000000000001000019ffffff96333332359beea5311223359cfffffb10000000000100000000000000000",
"0000000000000000000011110000003586421210120369beea4322333312335974000000000000100000000000000000",
"0000000000000000000011111110000001122100000346ade94222222321221010000000000000100000000000000000",
"0000000000000000000000111110000000000001001447bcda6210112323122110000000000000100000000000000000",
"0000000000000000000000123432000010000000012457bcec9320000110223210000000000001100000000000000000",
"0000000000000000000001234443211000000000013455adffb421100001233200000000000000000000000000000000",
"0000000000000000000001124443211100010111023467bdefa610122133133200021000000000000000000000000000",
"0000000000000000000000123344211011222222104668cbee9521222233233211121100010000000000000000000000",
"000000000000000000000134333321112233333334677abbdda533443333322111111111111110000000000000000000",
"000000000000000000000243332342222333333346789aacdea644434333322121101001111110000000000000000000",
"0000000000000000000002433443333234333233489999bcde9644433344332232222112210110000000000000000000",
"00000000000000000000024344433343334222477ab999ccdca745544554443322332223421100000000000000000000",
"0000000000000000000012345532233444444558bc8999addcc844466666554343333333442100000000000000000000",
"000000000000000000000134543223444555558b9ca8999dfec85447a998865444444433441110000000000000000000",
"000000000000000000000034543234445565789ddc9679bdefd85658abaaa76554444555721110000000000000000000",
"00000000000000000000002344334466456899cdec84349effd60247bccba86565547655411110000000000000000000",
"0000000000000000000000122233455567989acdeb82004affd20028bcddb87665566544210000000000000000000000",
"0000000000000000000000001223445589ac9bccea710006ff700029ccddb87776555533200000000000000000000000",
"000000000000000000000001122334659abcacdcda500002dc300038ccddb88886544421000000000000000000000000",
"00000000000000000000000101123467bacddcdccc83000197100159bccc988888654321000000000000000000000000",
"000000000000000000000011001123558a9bdcccbcc920017740047a9abb988887642211000000000000000000000000",
"00000000000000000000000000001003588accdbbcbba5569a84588999aaba8986520000000000000000000000000000",
"00000000000000000000000000010010369bcdcbbcccbccb9778989999aaa88985410000000000000000000000000000",
"00000000000000000000000000000122256bbbdcbccbbdfe978899a999bba99983000000000000000000000000000000",
"0000000000000000000000000000012214598bdcbbcccdeeec99aa9999aabb8642000000000000000000000000000000",
"0000000000000000000000000000001102449abdcbcddddddda99a999999998422000000000000000000000000000000",
"00000000000000000000000000000110022378adcccddddddba9aa9aaa889b8311000000000000000000000000000000",
"00000000000000000000000000000111100248accdeddddddfec99aa9989883110110000000000000000000000000000",
"000000000000000000000000000000111000358a9bccddeddcdba99aa988641000110000000000000000000000000000",
"000000000000000000000000000001111002446779acbcccdddbcb9aa854211000100000000000000000000000000000",
"00000000000000000000000000000111110123456799abcbdeeba9998730000111100000000000000000000000000000",
"000000000000000000000000000000011100003345667accfffb66544410000111100000000000000000000000000000",
"000000000000000000000000000000011110000002234579cec834321100001111100000000000000000000000000000",
"000000000000000000000000000000011110000000000034795522220000012221100000000000000000000000000000",
"000000000000000000000000000000011110110000000000342320100000013411000000000000000000000000000000",
"000000000000000000000000000000011222100000000000000000000000124411000000000000000000000000000000",
"000000000000000000000000000000012433210000000000000000000000125411100000000000000000000000000000",
"000000000000000000000000000000012344321110000000000000000001135311100000000000000000000000000000",
"000000000000000000000000000000011345432111100000000100000013335201000000000000000000000000000000",
"000000000000000000000000000000011245432201111011100100000013444201000000000000000000000000000000",
"000000000000000000000000000001111223333210111112111010010122453200000000000000000000000000000000",
"000000000000000000000000000001110122465211001122021011001213432100000000000000000000000000000000",
"000000000000000000000000000000000012365333200011012322212233441100000000000000000000000000000000",
"000000000000000000000000000000000002467744321120033433333445641110000000000000000000000000000000",
"000000000000000000000000000000000002468654444324445443444467630110000000000000000000000000000000",
"000000000000000000000000000000000000049655555446668644444466510000000000000000000000000000000000",
"000000000000000000000000000000000000049866666444445754444576400010000000000000000000000000000000",
"000000000000000000000000000000000000048666776555544643444786200110000000000000000000000000000000",
"000000000000000000000000000000000000127666799766554344455883100000000000000000000000000000000000",
"000000000000000000000000000000000000016766788655554444455862100000000000000000000000000000000000",
"000000000000000000000000000000000000013678887555565444444742100000000000000000000000000000000000",
"000000000000000000000000000000000000111357787665666554554421100000000000000000000000000000000000",
"000000000000000000000000000000000000000135665555566554452121000000000000000000000000000000000000",
"000000000000000000000000000000000000000003543344444444321110000000000000000000000000000000000000",
"000000000000000000000000000000000000000000123333432222211100000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000012221101000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000"
},
{ // 4: wide grin
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000123333343333333344444443334443333333333333333333433320000000000000000000000",
"00000000000000000000259cefffffffffffffffffffffffffffffffffffffffffffffec952000000000000000000000",
"00000000000000000000147abccddccccddddeeeeeeeeeeeeeeeeeeeeddddddddddddcba841000000000000000000000",
"000000000000000000002479bcccccccccccddddddddddddddeeeddddddcccccccccccb9741000000000000000000000",
"000000000000000000002468abbbbbbbccccccdddddcccddddddddddcccccccccbcbbba9740000000000000000000000",
"0000000000000000000034579aaaabbbbbbbcccccccccdcccddddccccccccbbbbbbbaa98642000000000000000000000",
"00000000000000000002334799aaabcbcccccccccccccccccccddccccccccbbbbbbbaa97633100000000000000000000",
"0000000000000000000333479abaabcccccccccddcdcccccccccccccccccccccccbbba97633200000000000000000000",
"0000000000000000001332578abbbccccddddddddddddccccdccddcdddddccccccccbb98732200000000000000000000",
"000000000000000000143258abccdddddeeeeeeeedddeddddddddddeeeeeddeedddddcb9742200000000000000000000",
"00000000000000000013327abccddcddeeeefffffffeeededdddeeefeffeeeddddccccba951100000000000000000000",
"00000000000000000013249bbbbbbbbccbbccceffffffeeeeefeefffeddcccbabbbbbbbb983100000000000000000000",
"00000000000000000012269abcbaba988989aaacdeeefffffffeefeddba9aa9999abbbbbba6000000001100000000000",
"00000000002000000001279bbbbaaa9aabb99aaacdddddeeeedddedcca999999999aabbbbb9100000003100000000000",
"000000000023000000015aaaaa9987777778778aacccccdddedddccba9888778777889aaaa9300000032010000000000",
"000000000024300000006a9998744667897544579bcccddddddcccb986544677765456889a9300000162221000000000",
"000000000114620000016a998745755101388754579bcdcdddcccb965346986346774578999400000432331000000000",
"000000000124775000016aaa88666b40000499b63669bbcdedcbb96438a9400003756799aa9400001433332000000000",
"000000000134688000126aaaa976cc000103f99b6467aacdedcb9652ab9d200000c857aaaba500001573332100000000",
"000000000145598000247aba9779bc000004fc8895679abdddca663698df200000b9877abba630000594342000000000",
"000000000146577000358aaa86689b70000bfbb6687799acdcb865655bef800008b97579aaa741000895332000000000",
"000000000256667003479aaa97679ab9768b98767877999cdda76576668aa7568a986679aaa864000486342000000000",
"000000000256744015589abba9889aabccb976677767a98bdc97756886679bccba987799abb975200176432000000000",
"00000000035545004569abbba999999998766556757aa98bdd97965776667889999999aaabba75500047432000000000",
"00000000035566015569bbbbbaa9999987777777569bb97bdc87996577777788999aaaaabbba86530027531000000000",
"00000000035674024579bbbaaaaaaaa9999998767bbbb86beb989aa7688878899aaaaaabbbba86541168631000000000",
"00000000036682024579bbbbaaabbaaaaaaaa879cddcb86cda989abb97899899aaaaaabbbcba87532788630010000000",
"0000000003668002358abbbbbbbbbbbbbaaa99cdeddca87cdb889bbcca9999aaabbabbbbbccb97523a98730010000000",
"0000000003668643258abbbbbbbbbbbbbaabbdeeedcba87bda889abcddcbabbabbbbbbbbcccba7514ba8730010000000",
"0000000003678988258abbccccbbbbbbcccddeeedcba987cdb889abbceedcbbbbbbbbbcccccba8407998630010000000",
"000000000355897b449abcdddccccccccdddeeeddbba978cdb889abbcdeeddcccccccccdddcba8325778520010000000",
"0000000003556758939bbcddeddddddddeeeeeddcbba979cda889aabcdeeeedddddddddeddccb8215687420110000000",
"0000000002575675b47bbcdeeeeddeeeeefeeeedcba977adda8889abcddeeeeeeeeeeeeeedcca716a675500110000000",
"00000000024658c9a74abddeeeeeeeeeeeeeeedccba867beeb8769aacdddeeeeeeefeffeeddc952ba566300110000000",
"00000000015555bc9838acddeeeeeeeeeeeeeedccb9659beeb87579bcddddddddeeeeeeeedcb925a7566000110000000",
"000000000036668bb9359bcdeeedddddeeeedddcba856acded96567acddddcccdddeeeddddc960899761001110000000",
"000000000003789acc7379bcdddddddddddddddcb8777adeeda76769cddddcccddddddddcba823baa710001110000000",
"00000000000028bcdec448abccccccddddddddcca7986aeffec76878bddddcddddddcccbba851acc8000002110000000",
"000000000000005ceffa468abbbccccddddddccba79758effec76987bcddddddddccccbaa8737eb60000022110000000",
"00000000010000006bea36689abbbbbcdddddccb977652addc922668bcdddddddccccba9876124000000122100000000",
"000000000110000000000675689aaabcdddcccba9776646aa9524569abcddddddccca987775000000001322100000000",
"0000000001210000000004996578aabcddcccbba999767567646679abbcccdccccbb9767873000000013321100000000",
"00000000013320000000018bc8479abcccccbbbba9aa9887667899abccccccccccba747aa70000000244321100000000",
"00000000013343000000005add7489accccbbbbbbaabcccccccbbbbbbccccbbbccb947bc940000004554321100000000",
"000000000123455400000048cdb469abbbbbbaa9999aabcdccbaa9999aaaabbabba74acb630002466543221000000000",
"000000000123456764100036adc6489aaaa998888999aaaaaaa999988877889aaa965cc9420068776543211000000000",
"0000000001233456788761257ac8479a9987666677777765466677666655667899956cb6320157765543211000000000",
"00000000012234566787622568b946787753334555556667877766555543344678868b84410267765432211000000000",
"000000000012344566786315678955776420112233344444666554443321112467878a64500477665432210000000000",
"000000000012234566777415677875565310334444555765355345434533101245777845500477654432110000000000",
"00000000001123445677750477767645421446cd79dacff9aff99da6cc65521345787746500577654322110000000000",
"00000000001123345667761277757854427a87cfbcfbeffbdffbcfc9fd899a2355896557301676654322100000000000",
"00000000001122345567762178756965759bcbdffdfffffdeffdffdefddcc81767994576002676544321100000000000",
"000000000001123345677730688749867638cdcfedfffffeffffffeffddc923869b83685003676543321100000000000",
"0000000000011223456677404998379858349dcdccffffffffffffdffba8326579c64773004765543221000000000000",
"000000000000122344567750199965a9665448acbcdddeebefedeecccb8534559ab36770005765443211000000000000",
"00000000000011233456676007aa849a7542348deecdccebcdccdbddbd8322368b947850016765432211000000000000",
"000000000000112234566762059a957b8642225bdfcedefcefceebfccc4321379c568720026655432110000000000000",
"000000000000011233456663019aa84aa7521345afbeccfbdfaee9fa98330157ab478600046654322110000000000000",
"0000000000000112234566650079aa57b8640233597ba8d9cd7ca79644420168d8688300056654321100000000000000",
"0000000000000011233456751039aa75ba76302344445575775654344531047be5887000266543321100000000000000",
"00000000000000112234556620079a959c97620345567866678765554430268da5974000466443211000000000000000",
"00000000000000011233456640038aa76cb976312456798778999764421257ad76860000565433211000000000000000",
"000000000000000011234556500069a86aca97752233444445456543224579cb67730002664432110000000000000000",
"0000000000000000112234555202179867caa889863222112222222257678ab957500004654322110000000000000000",
"00000000000000000112344563024178769baa999aa988999887778998889ba755040015543321100000000000000000",
"00000000000000000112234555018306767abaaaaaabbccddcccbbba9999aa8550470035543221100000000000000000",
"000000000000000000112234551169305558aabbbaabbbccccccbbaa9999b95403860045432211000000000000000000",
"000000000000000000011233453168a404469abbbbbbbcccccccbbaa999a974029850144332110000000000000000000",
"0000000000000000000111233441589b602479bbbbbbbbbbccbbbaaaaaaa7501a9740243321100000000000000000000",
"0000000000000000000011223331479ac70157accccbbaaaaaaaaaabbaa8600998730233221100000000000000000000",
"0000000000000000000001122331368abb70258bcddbaabaaaaaabccca97107998630232211000000000000000000000",
"00000000000000000000001122312579aa950169ccddcbba9aaabddcba71059985520222110000000000000000000000",
"000000000000000000000001122114689a9620069bbdccbbaabbcccb9600378875420121100000000000000000000000",
"000000000000000000000000112113578996340038abbbbbccbbbb972003567765320111000000000000000000000000",
"000000000000000000000000011103467886345300134431111110000344467654310110000000000000000000000000",
"000000000000000000000000001002356776445675200002345555556554456643210000000000000000000000000000",
"0000000000000000000000000000013456763356789aabcddddddb755554455543210000000000000000000000000000",
"000000000000000000000000000001234566435778899abccdccc8566554445432100000000000000000000000000000",
"0000000000000000000000000000011345564347899999abcddca6677644344332100000000000000000000000000000"
},
{ // 5: painted eyes
"000000000000000000000000000000000000121011111111111111111111111000000000000000000000000000000000",
"000000000000000000000000000000000001231001111111111111111121111000000000000000000000000000000000",
"000000000000000000000000000000000012342001100111111110011132011000000000000000000000000000000000",
"000000000000000000000000000000000135553001111111111111110242111010000000000000000000000000000000",
"000000000000000000000000000000000356664000111111111111110253110000000000000000000000000000000000",
"000000000000000000000000000000012467776000111111111101010274110000100000000000000000000000000000",
"000000000000000000000000000000014689987100011111111111110275211011110000000000000000000000000000",
"0000000000000000000000000000001358aaa98400011111111111110177301011111000000000000000000000000000",
"000000000000000000000000000000258abcba9600001111111111110067411111111100000000000000000000000000",
"000000000000000000000000000001579acccba800001111111111111058421101111110000000000000000000000000",
"00000000000000000000000000000268aabddbba2000111111121110002a621100111110000000000000000000000000",
"00000000000000000000000100001489abccdcbb50000111111311000009832101211111100000000000000000000000",
"0000000000000000000000000000268aabccdcba70000111111321000005943310211111100000000000000000000000",
"0000000000000000000000100000289aabbccbdc92000011111332110003963420211111110000000000000000000000",
"000000000000000000000111000138aaacccdccca4000011112442200001883420321111110000000000000000000000",
"000000000000000000000101000148abbcdddddeb7000001111354100000594330231111110000000000000000000000",
"00000000000000000000111100026abccccdeedfc9200000000255210000295342042111111000000000000000000000",
"00000000000000000000111100139ccddddeeeeeec600000000257410000257443044111111000000000000000000000",
"0000000000000000000011100026bdccbcdefffffe910000000037721000112212024211111110000000000000000000",
"000000000000000000001110002210000001058effc51000000026962000001112100001111110000000000000000000",
"0000000000000000000111100000379aaaaa620028dc4200000017940000012225202311111110000000000000000000",
"0000000000000000000111100029ccccccdefffd600ac552000005103400033212302720111111000000000000000000",
"0000000000000000001111100059999987889acdff80a99c600000576940047421300641011111000000000000000000",
"0000000000000000011111000159aa998765678acefcbecfe60002eb5a50016541220451001111100000000000000000",
"000000000000000001111100018aabba998766579bbeffefffa105bc5950003654140073111111100000000000000000",
"000000000000000001111100029ccccbba99766668aceffffffb249a7462113698354055100111110000000000000000",
"00000000000000001111100002bddddccbaa97765559cefeffffb88863554478ab657027100111110000000000000000",
"00000000000000011111100003deeeddccba98876547acefffffea975466979baca79507300111111000000000000000",
"00000000000000001111000024deeedddbbbba8765459ceffffeda755577bbacccd99b04500011111000000000000000",
"00000000000000011111000048deddc9889abbb975447acffffdb866799abcbbbacb8c50510011111000000000000000",
"0000000000000001111100004aceca96558cbbbb854469dffffca7679abccdd98b9aa980220111111000000000000000",
"0000000000000001111100005acca930001bfdccb74349dfffeb85579adeec61028879a3011011111000000000000000",
"0000000000000001111000005aa983000003ceddc95226dffffa6558acdd820000045697001011111000000000000000",
"000000000000001111100001586991241002bffcdb6313bfffea5569bcde432231115479101011111000000000000000",
"0000000000000011110000036969300000002effcb73139fffd9437abdfa000000224567500011111100000000000000",
"000000000000001110000016abb51630021000bff983128fffd8338bef90000200532576620011111100000000000000",
"0000000000000111110000388b910a60000006a7fc83029fffd7138ef582000100b50268661000111100000000000000",
"00000000000001111100007989aa7590000007848c94129effc7128f9585000005a77677673000011100000000000000",
"0000000000000111110005aa96ba311000037cfffa85129efec8116dff91853334558965675100111100000000000000",
"0000000000000111100019abb826300151013cff9884039dfeba3037bff522564301533a766200111000000000000000",
"000000000000010010005abbbb50500000019b62278317adfdbb6036214a63541015208ba66300010110000000000000",
"000000000000010000007abbbac40100000794247852479dfdaaa53695101122001009bab86300010010000000000000",
"000000000000000000008abbcbcc8100013458a87644668dfd89b8668ab975310136acbba88410011000000000000000",
"000000000000011100018abbccccddb879acdb887667859efb79bb9889cddedbaccddccba88510011000000000000000",
"000000000000011100028aabbcccddeedddcca88899975aefa78acba99abcdddeeedddccb98610011000000000000000",
"0000000000000111000289abbcccddddddccbaaaaaa875affb78abcbaa9acdeffeedddccba7510001000000000000000",
"0000000000000111000289aabcccdeffeedcbbcccba865bffa78abcccccbcdfffeddddccba7510000110000000000000",
"000000000000011100027aaabccccefffeeeeddccca865bffa78abcbbbccceefffdccccbba7510001110000000000000",
"0000000000000010000179aaaccccdffffffffdccb9756bffa88abbbbbdeffeeeedccccbba6510001110000000000000",
"0000000000000010000168aaabbbccfffffffffcba8657bfeb88abbbbcdefffedcddbbcba95400010110000000000000",
"00000000000000110000689aabbbbceffffeeedcba8657dfdb879abbbcdefffeccddccbbb95400010110000000000000",
"000000000000001110005889aabbbbdfeffeeddca87668dedc9789bbcceedefdccccccbab94400001110000000000000",
"000000000000011110004889aabbbbcdffefedcba8667adfeca889abcbceeffdccccbbbaa84300000010000000000000",
"000000000000011110003789aaabbbbccdffdcba88778beffdb9999abccdeeeeccccbcba974200000010000000000000",
"000000000000011000001689aaaabbbcddeeddc98777adffffcaa99abcccdeeecbcbbba9863100011010000000000000",
"000000000000010000000588999aabbbcdeeddb98788aeffffcaa99abbcccdcccbbbbaa9853000011110000000000000",
"00000000000001111000047889899abbcdeecba977668cdddca9778abccccccbbbbaaaa8742000111110000000000000",
"00000000000001111100027788889aabbdedcba9875248baa971068bccccccbbbbaa9998631001111100000000000000",
"00000000000000011100016778889aabbccccbaaa7654588877798accddddccbaaa99887530001111100000000000000",
"000000000000000110000056778889aabcccbbbbba77777778aaaacdddddddcbbaa98887540000111100000000000000",
"0000000000000011110000467778899abbccbbbcccbaaa988cdccccdddddddccbaa98887530001111100000000000000",
"000000000000000111100037877889aabbcbbbbcccccccccbeedcccddddddccbbbaa9887620001111100000000000000",
"00000000000000111110002788889aabbbcbbbbcccccdddddffeddcddddddccbbbaa9887600000111100000000000000",
"000000000000000111100017889899aabbcccbcccccccdfffffddddddddddccccbaa9988500001110000000000000000",
"000000000000000111100005889989aaabbdcccdddca999bcb999bddeddddcccccba9988400011110000000000000000",
"000000000000000111110003889988baabcdccddddb99aa99aba9abcedddddcccaaa9988200001110000000000000000",
"0000000000000001111100018999965bbcddcddddbbabbbdedcccbbceeeeeddc78aa9997000111110000000000000000",
"000000000000000011110000699a9a627bccddddca743456875555579bccca826caa9a95000111100000000000000000",
"00000000000000001111000039aaaab600011343100000000000000000000007caa99a81000111110000000000000000",
"000000000000000001111000079aaaabb60000000000000000000000000004cdbbaaaa60000111110000000000000000",
"0000000000000000011110000599aaaacdda720000000000000000000006bedcbaaaa910001111000000000000000000",
"00000000000000000111110001899aabccddec72000000000000000002ceddccbaaaa500001010000000000000000000",
"000000000000000001101100005999aabcccccc853000000000000137cedddcba9aa9100000110000000000000000000",
"0000000000000000001111000008999aabccccbaa97410000001468acdddcccaaaaa6000000111000000000000000000",
"0000000000000000000011100003989aabbbbcbabaaaa9766788aba9acdcccbaaaa90000111111000000000000000000",
"0000000000000000000111010000699aaabbabbbbaaabbbbbbcba989bbbbbbaaaaa40000111110000000000000000000",
"00000000000000000000110000000799aabbaabbba9877778877679aabbaababa9600001111100000000000000000000",
"000000000000000000001110000001999aaaaaabcba876543345699abaabbbaba8000001111000000000000000000000",
"000000000000000000000111110000399aaaaaabccccccbaaaabccccbbabbbaa83000011111000000000000000000000",
"000000000000000000000011111000048a9aaaabcddeeeddefeedddccbbbba9830000011111000000000000000000000",
"00000000000000000000001111100000489a99abcdeeeeeeeffffdccbaaaa97422000111110000000000000000000000",
"0000000000000000000000011100000005899aabbdefeeddeeffedccbaa9984332100011110000000000000000000000",
"0000000000000000000000001011000001689aaabcefeeddddefedccbaa9743433200011100000000000000000000000",
"00000000000000000000000001111100122589aabcdeeddcdddedccbaa87445433310111000000000000000000000000",
"00000000000000000000000000111000122247aaabcddccbccdddccba964455433310000000000000000000000000000",
"0000000000000000000000000011001023233479aabccccbbcccccba9655555433320000000000000000000000000000",
"00000000000000000000000000010111232333479aabbcbbbbbbbaa85456655433420000000000000000000000000000",
"0000000000000000000000000000010023334444569aaaaaaaa998554566654434420000000000000000000000000000",
"000000000000000000000000000000001223455432345555555443356666654334420000000000000000000000000000",
"000000000000000000000000000000000123455543223333334444556666654334320000000000000000000000000000",
"000000000000000000000000000000000013356653345555555565566666653233210000000000000000000000000000",
"000000000000000000000000000000000002346654346666665566667765543232100000000000000000000000000000",
"000000000000000000000000000000000011255675446666666667777665542121100000000000000000000000000000",
"000000000000000000000000000000000001125676556666767778777665432111000000000000000000000000000000",
"000000000000000000000000000000000000212567666777777788887765321100000000000000000000000000000000",
"000000000000000000000000000000000000132356677777877788888653210000000000000000000000000000000000"
},
{ // 6: from the stairs
"000000000000000000000000000000000003678976500000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000038cbab9a975200000000000000000000000000000000000000000000000000",
"0000000000000000000000000000000026abdcbccddca976320000000000000000000000000000000000000000000000",
"000000000000000000000000000000048adccccbbbbbbbcca85211000000000000000000000000000000000000000000",
"00000000000000000000000000000028bbccccccccccddddedb975311000000000000000000000000000000000000000",
"00000000000000000000000000000269ccdcccccccccdddddddccba76520000000000000000000000000000000000000",
"000000000000000000000000000017abcdecccccccccddcddddefffdb751000000000000000000000000000000000000",
"00000000000000000000000000005bcccddcccccccccdddcdeeeeeeeda74110000000000000000000000000000000000",
"00000000000000000000000000037acccdccccccccccccccddddddddecb9630000000000000000000000000000000000",
"0000000000000000000000000137abcccccccddddddddcccdddddddddddc951000000000000000000000000000000000",
"0000000000000000000000000369bcbbbccccddddddddcccccccddcddcddb85210000000000000000000000000000000",
"0000000000000000000000002488abccccccddddddddddddcccccdcdddeeda8530000000000000000000000000000000",
"000000000000000000000000369abdcccccdddddddddddddddddddccdddddcc840000000000000000000000000000000",
"0000000000000000000000015799bccccccdddddddddddddddddddccdddddcda73100000000000000000000000000000",
"000000000000000000000002699abdccccddddedddddeeeeddddddddddddcbca96300000000000000000000000000000",
"00000000000000000000000479bbcdccccddddedddddeeeedddddddddddcccddda720000000000000000000000000000",
"00000000000000000000001589bbbbbccdddddeeeeeeeeeedddddcccdddddddddca74100000000000000000000000000",
"0000000000000000000000258abbcccccdddddedddddddeddddddddddddcdccccca85200000000000000000000000000",
"0000000000000000000000369abbcccccdddddedddddddddddddddddddccdcbcccb87510000000000000000000000000",
"000000000000000000000137abbbccbccdddddedddddddddddddddddddccccbbbcba9830000000000000000000000000",
"0000000000000000000003579abbcccccccddddddddddddddddddccccccccccbbbbba950000000000000000000000000",
"000000000000000000000357aabbccccccddddddddddddddcddcddccccccddcccbcca972000000000000000000000000",
"000000000000000000000358abbbcccccdddddddddddddddcddcdddcccccdcdcdcddba83000000000000000000000000",
"000000000000000000000358abbcddddddddddddddddddddccccddddcccdddddeeeecba5000000000000000000000000",
"000000000000000000000369abbcccccddedddddddddddddddccddddccdddcdeffffddb5000000000000000000000000",
"00000000000000000000037aaccddddefffffeeeeeedddddddddddddddfffffffeefdbb8300000000000000000000000",
"000000000000000000000369aceeffffffffffffeeeeddddddddefffffffffebbaacb997300000000000000000000000",
"000000000000000000000369bcddfffffffffffffeeeeeeeeeeeffffffeddbaabdddb897410000000000000000000000",
"00000000000000000000048abcdcdecdcbabccdfffefeeeeeeeeeefffd964589bdfffeda610000000000000000000000",
"00000000000000000000149cbdedba97565559cffeffffeeeefffeeca72000000028dffb630000000000000000000000",
"00000000000000000000128dedcc8210000018acffffeeeedeeffdda52000000000008db650000000000000000000000",
"0000000000000000000013aeedb300000000017adffeeddddddedbb9300022678760017b951000000000000000000000",
"0000000000000000000016ceda40004553200006abfeddddddddb99610269aaaabdb2059b62000000000000000000000",
"0000000000000000000039dda0039ba57bd7100156adedcdddcc9875138aba51027db468a72000000000000000000000",
"000000000000000000005deb403cd60007cca833335afedeeeca7654459b651110039b87ba4000000000000000000000",
"000000000000000000007ff703dc100200689a885327cffeedb9765557bd701662006987ba4100000000000000000000",
"000000000000000000008bb43bd8118b5247ac976646bffefda8666656ac600000026997bb5100000000000000000000",
"000000000000000000039b738d5200120026ab858976afeefd96666668be8200000068a79c6200000000000000000000",
"00000000000000000005bd859c50000000039ba89a868bdeec8436999bec830000029bb88c8400000000000000000000",
"00000000000000000005bba8897000000026bdb9ab879bdedb869bddbbdb82000038bca9bc9510000000000000000000",
"00000000000000000006ca9b887300000025bcbabca99adedb97bdddbacba85459bcb97adba610000000000000000000",
"00000000000000000006d98aaaca30000126cecaceba8adfeb88accba9abdffffdca99acbba620000000000000000000",
"00000000000000000006dbaa9beecb8789ddcccbcca99adeca87abccbbacbbccb9abcdffcdb720000000000000000000",
"00000000000000000007dccbb9ceeffffffecbbccb989bddb977abbbcddddddccdeefeddddb830000000000000000000",
"0000000000000000003adeddcdeecdfffeeedddccb989addb9779bbbcdfffffffffeddccccb730000000000000000000",
"0000000000000000005cedccbbefdddddedeefedca888acda9779bbbcceffffffffedcbcbcb730000000000000000000",
"0000000000000000006dedccbbdddedddffeeeedca889acca9779bbbcccccccccddddbbabbb730000000000000000000",
"0000000000000000006ceddcbbcdcccddeeeeeedba98accba9889abccbbbbabaacbbbbccbba740000000000000000000",
"0000000000000000005cdddcbbccdccdddeeeeedba88abcbba889abbbbcccccbbccccbcdcba740000000000000000000",
"0000000000000000005cdddcbbcccccdddeeeeedba88abccba9889abbccddccccccccbcdcba840000000000000000000",
"0000000000000000004addccbbcccccdddeeeeedba88abcddb9879aabcdedddddddddcdecba740000000000000000000",
"00000000000000000007ddddddccccddedcdefecb989abcccaa88889abdffeeeddddddddcba730000000000000000000",
"00000000000000000006ccccccccccddeedddbbbbaaabbcbbaa988879aceffeeeeedddcbaaa620000000000000000000",
"00000000000000000005bbbccccccccddddcb889abbabcccbaa98888789abdeffffeedccbba520000000000000000000",
"00000000000000000005bbbbbccccccdeeb98889aaaabcdcbaa88888878889befeeeeedcbb9510000000000000000000",
"000000000000000000049aabbbbccdeedca989a999abbcdcba9888888888899abddccddcbb9510000000000000000000",
"000000000000000000049bbbbbbcddcba99aaa988abbbcccb9878888789999988aaabcba987400000000000000000000",
"00000000000000000004abbbcccccb9779aaaaa98abbbccbba8889998999999988999b98877400000000000000000000",
"00000000000000000004999aabaaa9989abaaaa98abbcccbaa99aaaa9999999987888988767400000000000000000000",
"0000000000000000000387889998789bcbbbbba99abbcccaaaaaaaaaaa99999988999988877400000000000000000000",
"000000000000000000027888889999aa99bbbcbbbccccbcbbbbbabccbaaa999999999999a98500000000000000000000",
"000000000000000000017ba88999bcca99aaacbbccddcccbbbbbbcddcbbaa9a9aa98999a9aa600000000000000000000",
"000000000000000000006cdbdb9767668bcccdddeeedddcccccdddddedccbbaa999aaaaaaa9400000000000000000000",
"0000000000000000000029ccfdb8500005999bddeeffeddfffffffeeedba876520368aaaaa8300000000000000000000",
"0000000000000000000007cbdddcca50002223567acfffffffffffec986533000038aaabaa8100000000000000000000",
"0000000000000000000002adcddddfd8300223322438abfffffc954213522100048baaa9a95000000000000000000000",
"00000000000000000000006dddcccbba53100468da52106a75602588878200028cdcaaa9983000000000000000000000",
"000000000000000000000009ccccccbba83010103afbc86755467bfb72300356abcb99a9971000000000000000000000",
"000000000000000000000005ddcccbaacb7565300047ebffdfcf85b100036999aa9998a9970000000000000000000000",
"0000000000000000000000007eebcbabbb98766420000099570100000268999aa99899ab820000000000000000000000",
"00000000000000000000000008deccbbaaaa98655530000000000045889a9aba988889ab500000000000000000000000",
"000000000000000000000000007feccb99aaabba9887bc855325458889abbcbb988889a7100000000000000000000000",
"0000000000000000000000000019eecb9889abcccdbaddfdba988bccccbcbba987777993000000000000000000000000",
"0000000000000000000000000001beeca99999bcdefffecaaaacdfedddbaba9877778870000000000000000000000000",
"00000000000000000000000000005beeb9a999abcdeffffffffffeddbcbbba9887679710000000000000000000000000",
"000000000000000000000000000004cfb99999abccdeeeefffffeddcbbbba98876666300000000000000000000000000",
"0000000000000000000000000000006ccb99999abccccdeddddeedccbbbb987765542000000000000000000000000000",
"00000000000000000000000000000005bca8899abbcbbceddddddccbbbbb886655520000000000000000000000000000",
"000000000000000000000000000000006ba999aaaabcccdddddcccccbaaa875543200000000000000000000000000000",
"00000000000000000000000000000000159bb999aabcccdddddcccccba98765321000000000000000000000000000000",
"0000000000000000000000000000000000369989abbcccdddddcccccb976553100000000000000000000000000000000",
"0000000000000000000000000000000000003689bbcccdddddddccccb975431000000000000000000000000000000000",
"000000000000000000000000000000000000015689bccddddddddccb9755210000000000000000000000000000000000",
"000000000000000000000000000000000000002478aabccccccccbba7643100000000000000000000000000000000000",
"0000000000000000000000000000000000000002557889aaaaaaa9986531010000000000000000000000000000000000",
"000000000000000000000000000000000000000012556778888887765310000000000000000000000000000000000000",
"000000000000000000000000000000000000000000345666666666554200000100000000000000000000000000000000",
"000000000000000000000000000000000001100000002444443244421100010000000000000000000000000000000000",
"000000000000000000000000000000000001111000000235544332211100000000000000000000000000000000000000",
"000000000000000000000000000000000000111100002457666543311100000000000000000000000000000000000000",
"000000000000000000000000000000000000011110003456655532111000000000000000000000000000000000000000",
"000000000000000000000000000000000111111100012345554221000000000000000000000000000000000000000000",
"000000000000000000000000000000000111112110012345554221100011000000000000000000000000000000000000",
"000000000000000000000000000000000111222222112234443221100111100000000000000000000000000000000000",
"000000000000000000000000000000001122223222112123332221111111111100000000000000000000000000000000",
"000000000000000000000000000000000122222222222223322221111111111000000000000000000000000000000000"
},
{ // 7: grinning mask
"000000000000000000000000000001112222335444444455543454543315432112221000000000000000000000000000",
"000000000000000000000000000022233322324544444455553344443146433332211100000000000000000000000000",
"000000000000000000000000001123344444556765566666662344331487654443322110000000000000000000000000",
"000000000000000000000000011223445676666698888888885335414b98666544332211000000000000000000000000",
"00000000000000000000000011223355677767677888889989966633a966776754432321100000000000000000000000",
"00000000000000000000000111233456677756787888778999886516b777766666543322110000000000000000000000",
"000000000000000000000011223334556778767888989899988974499787777766554433221000000000000000000000",
"0000000000000000000000122344456567877667888789998879845a9877967776654444321100000000000000000000",
"0000000000000000000001123445667777777757787889988788865a8889898999887554432100000000000000000000",
"0000000000000000000011224445566777777767778888988888865a889988aba9888876433210000000000000000000",
"0000000000000000000012234434555667777767669a89988878756b89988aa756656667653220000000000000000000",
"0000000000000000000112422456777676666787768899878889865ba998a87678987765565321000000000000000000",
"0000000000000000000123135677767776667787767989988789955abaa9989a9acca997545432000000000000000000",
"0000000000000000001131355456556666777777898aa8999889756ba99a99cdddeeeca9765542000000000000000000",
"00000000000000000012225433444444456667876889b9988798858b889aacb87679abcb976552100000000000000000",
"00000000000000000022232334555566555677786698aa88889874ab8ba9985568775678ba7432100000000000000000",
"000000000000000001223234567677777767777875798989a88876bcaba76556899888767aa533100000000000000000",
"000000000000000001231356677788789876678786589989a98986ccaa86889accdba989889733210000000000000000",
"00000000000000000132255677776677788876677766aa9a977a89c989789acdcdeedba9898843210000000000000000",
"00000000000000000222455675433334445577766765899a988b89988879a8854458bddc989863210000000000000000",
"000000000000000002235565423455554554435567658a8a988979a989974222232236adca9873210000000000000000",
"000000000000000002245643467666767776644454656989988968889842234667766547cb8984220000000000000000",
"0000000000000000122554346666666676776655566457998797796873355558888888867a9895220000000000000000",
"00000000000000001235224656667766776666666665578767657776455677899877777867aa97211000000000000000",
"00000000000000002244136766777777766675677676598876667675588999bbbca98777778a98311000000000000000",
"000000000000000021422676767998788887877777986a9988778789aaabcefffedcca9a987999531000000000000000",
"000000000000000012325566778aa9aabbcccba9a9a87cb9988889aaaceffffffffffeccca99a8641000000000000000",
"0000000000000000232355678aacabbbbccccccddbcbadb9aaaa9ccceffffffffffffffecca996542000000000000000",
"000000000000000123246679bababddcccabbaabcddcbecdcbdbbcffffffffffffffffffdccb86543000000000000000",
"00000000000000012236679ba89ca88788899aa9bceffffecefdefffffcefffffeffeffffdcd87643000000000000000",
"0000000000000001224678a98785241000244779aabdeeeeffffffdecbefeca776bbcfffffcc96643000000000000000",
"0000000000000001235889a887430000000006658a9adcdedfeffddcccba700000019adffffca8543000000000000000",
"000000000000000222699b8874400056764200654678acccbdefeebad85300144630078bfffcb8633000000000000000",
"0000000000000002237bb9764200366699775006355669abbbffecbd74602568999c4089aefdc8853000000000000000",
"0000000000000002338a996451046457abcc9601414346788acecbd9180467876ac9b40babcdc8753100000000000000",
"00000000000000122488534330078792002dc94032223366579cacc180165920009ca704dcdcc9854300000000000000",
"00000000000000222575444200028b400003d870041322455679cc4450458500102f9000adccca764400000000000000",
"000000000000002335544331331006100300c851030223445558b9260058d201400700482bcaca764400000000000000",
"0000000000000023455343234454000000007400022233444447995000147000000058bd97b9ba855400000000000000",
"000000000000013335544335455564210000000000243455555688500000032257accccbba998b966510000000000000",
"0000000000000033455554676666799887642112313433656666785003578cddceddccaadebaab987610000000000000",
"00000000000000334654799987667789998644443344345565667774367799cdedeeca8accfcbb988710000000000000",
"00000000000001344567767789856567787533323454355666579877337789bcedddba9bcccdcaa98710000000000000",
"000000000000013346655677778b876676533334444346667657aa77634589abdedcb9bcbbabcaa99600000000000000",
"0000000000000133566566666569ab9999754246644456666657ab9554336aceefebabbbbaabccaa9400000000000000",
"00000000000000346655766665666688865434765566566666579ab84444568abb9999baaaabddbaa100100000000000",
"00000000000000336566667667777787666578745655566666579aba66544456777679aaaaaabdbb9000001000000000",
"00000000000000335666666788677887777677567665667665479ab9867666555666799999bbacbb6000001000000000",
"00000000000000234667778877888889867776667653566665458aa99877887765457799aabdccbb4000000000000000",
"00000000000000234666767778888889988886554213346665567aa73687899989899aaabcccdcba2000010000000000",
"000000000000001335666677889aaaaaaa9997631366546655679ab834899aaabccbbcccbceedcc80000001000000000",
"000000000000001234656777999aaaacbbbb9b715677655656779bb93568acccdeeeeecedeffddb60000001000000000",
"00000000000000022365567899abaaabbcccca5377ab6565468aabec7b88acdceffedeeefeeeeda40001001000000000",
"000000000001000132565688999abababbcdc5236af8357689bfeffffffa79bdeeeffffeeddcdc810011000000000000",
"000000000000100123465678a89baccbccc842327f800078bdffffe408fc47abefffefeeeedcdb400011100000000000",
"000000000001100123356568a9bbacacc84325648fd72008bdfffb0000fa7457aeffffefdedcc9000001110000000000",
"0000000000011101232466689abacb983244587558bc7536beffe3003ec776467afffeffdcdcb6000000000000000000",
"00000000000111112234666a99a9964345557788876675559dff9338ba898874468deeddeccca4000000000000000000",
"0000000000011111223365888a84123565778777876666589ceb74568aaaba885444adcceccb74000000000000000000",
"000000000001111112334787a62124456878887787656669acb97579abcbacca865337bceeca54000000000000000000",
"00000000000111111233387993234568989989887676546a988867899abcbaaaa988626dcdc753000010000000000000",
"00000000000111211233388a523356879889888778766578767657889aaacccbcb65a95ccdb652000000000000000000",
"00000000000112210232379825225887999778998999877445432579aadecccdee845a87dd9360000000000000000000",
"00000000000111110133269835342576876765465688777643347bbbccbb9ababb9a57b8cd6450000100000000000000",
"000000000000111101322498354500224322100022344457899bcdfd9543235564411898c94630000000000000000000",
"000000000000111100232389454660000000000002224556adeedeca5410000000006878c65540000000000000000000",
"00000000000001110022326a75568300000000000132135446766783672221000002976aa56420000000000000000000",
"00000000000001111012214a84567510000122214113013001400a80b46763000006c88a765500000000000000000000",
"0000000000000110000322288447874000034464861851287225532657989700003bea99664400101000000000000000",
"000000000000000000022226974688520002458697499269b65ab66d6ab9c700008ee998655100000000000000000000",
"00000000000000000001221488457963100000679769868bc88896899ddf700005cec8a6645100000000000000000000",
"00000000000000000000221377547784200000002249cacefdddcbceba4000002aeda796542010000000000000000000",
"000000000000000000001221587367862200021000001079b79ec667000000016ced7895530000000000000000000000",
"00000000000000000000022146854788521001431000000000000000004000049ddc5a74410000000000000000000000",
"0000000000000000010001212585478873210016464430000000000347100036bdc96a54300010000000000000000000",
"00000000000000000000001214883489862300152876b76959a7697a95000157ccd77944101000000000000000000000",
"00000000000000000000000223695479883220002857c67e8ac8897d4000047cdcb6a544000000001100000000000000",
"00000000000000000000000023487468986223002115a43c56b35935100027adcca79441000000022100000000000000",
"00000000000000000000000012368558887413300112232433444550000269bacb796310000001211000000000000000",
"0000000000000000000000000234773688762133100112123332220001168aabc9894200000022110000000000000000",
"000000000000000000000000002358468987521332111001011000012267ababa8962000001211100000000000000000",
"0000000000000000000000000003366579876422322222221112223446aaba9a88830000013311000000000000000000",
"0000000000000000000000000001348468876555434433333445666568ab98ba79600001333210000000000000000000",
"000000000000000000000000000034674887776676566655677777789aba88b777200032321110000000000000000000",
"000000000000000000000000000013475787777776777788887899aa9cb88b9675000332221110000000000000000000",
"00000000000000000000000000000234657765457788778889aabbbabb989b7560023222221100000000000000000000",
"0000000000000000000000000000004355687666776778899becbab9a67aa94620132222211000000000000000000000",
"00000000000000000000000000000023455876778866778776798a977789a66400122222111000000000000000000000",
"00000000000000000000000000000003456767776766678887787887889b754011221221100000000000000000000000",
"0000000000000000000000000000000034567766666666788777778997a9540022222111100000000000000000000000",
"0000000000000000000000000000000003357777666456756777778889a6410122121100000000000000000000000000",
"000000000000000000000000000000000144677766655777797678889b74100111111100000000000000000000000000",
"0000000000000000000000000000000000145677745667666787797a9961012212111000000000000000000000000000",
"00000000000000000000000000000000000045666566677565887a998600222111110000000000000000000000000000",
"000000000000000000000000000000000000036666777775678889a96102221111100000000000000000000000000000",
"0000000000000000000000000000000000000046677776677898ab861022111111000000000000000000000000000000"
},
{ // 8: pencil sketch
"000000000000000000000000012335679abddecdeededeeddcdccfededccca9865532110000000000000000000000000",
"000000000000000000000000122345789acdeddffededcdeddcbdfeeeedbcb9886543211000000000000000000000000",
"00000000000000000000000112345679bccdcdeeeeefddedddeddeeedeedcca987654321100000000000000000000000",
"00000000000000000000001123456789acddddefcdfddcedccdeddedddeecbba98765422110000000000000000000000",
"00000000000000000000011234568999bdededcdbcccccbbbccdbbccdeddddcba8776543210000000000000000000000",
"000000000000000000001123456899abddddecbbbbcccccbacecbccbdbbcccbcbb987654321100000000000000000000",
"0000000000000000000112345689aabdecdedbccccdddcccbbedbdeeecccccbaabba7765432110000000000000000000",
"000000000000000000112345688abbcddcdeeccddcddddba9cdcbddddddbca9abbab9866543210000000000000000000",
"00000000000000000012345679999becbdddedbca89daa867a99aabccdbccbbabcaaa987654221000000000000000000",
"00000000000000000112355799abaacccccaaddc9789789776969a9cbbccccbcbbababa8754321100000000000000000",
"000000000000000011234569aaabcb8cdbb99dcdb9ba9ca89989cdaaaacddaabbbcccbb9854432110000000000000000",
"000000000000000012345689aaacddcbbcbaacddba9abbb9a99ccc9bbaabbacabbcbcbbb975443110000000000000000",
"00000000000000011235579aaabddcbdcc8a99cdbbccccab9b9bbbabcdbb9aacba9cbbbb986543211000000000000000",
"00000000000000012345689aabcdecccecbb9bbbbbbbcda9aaddad9bbbccbaaabc9ccbba988754321000000000000000",
"000000000000001234567abbbbcdfedbacb9bcdbacbbbbbbbcdaa9699acbaab89b9bbabb9a9765321100000000000000",
"000000000000011234679acbbbceddaca9aabc9b9abda89889b9a879abcaabbaccbbab9baa9865432100000000000000",
"000000000000012345789acbcbbecabb78abbb99aabcba97aa9a8899aaaca7acbbddbabacba965532110000000000000",
"00000000000001235689abcccbbbbaccaacacc9899cbabb999ab8aa9bbcbaa8bbbeccbcbccb986543210000000000000",
"0000000000001234578accbcdcca8bbbacbabb75789bca9aaa98a88bcbcb89abddddcbdccbaa97654211000000000000",
"0000000000001235679bcdcbcdcaabcbbccca985778aaacacbba79bbcdbbbaccdcddcccddcbba8754321000000000000",
"000000000000124578abcddddedbcbbbcedca89897ab9caababc9aababdaaa9bddddddddecbba9865421100000000000",
"000000000001134689bcddcdffdedccccdddcbb79aa68a9aacaadca9abcabcbaedcdbdeddcccba976432100000000000",
"00000000000113468abdeeeeffefeeefdcdcccb79b8787a8a979dccbcccdddccddcccffedcdccb987532110000000000",
"00000000000123579acdeeeffffeffffeeecddcddaddc88aea9bc9bcddffdefdccdcceeeededcba97643210000000000",
"00000000000224569bcdeeefffdb9cffeffbdeeecaeddcbbc99aacccceeefffefdccceedeeddcba98653210000000000",
"0000000001113456acdeeffefda75669abdbbadfecccccbc9899abccceeefffffecceedddddddcba8754210000000000",
"0000000001113456abcefeeda987aa7988a776abbcbdba99978bcbacefefffdcffeeedddddedddcb9764210000000000",
"00000000011135679bdefecbabcddfdedca6338cabbba86889adfdeffffefc98bddfdedffdeeddcb9864310000000000",
"00000000011235789beecca8cfefffefffb8812acabca878689bcefffffdbbb7a978ddeeffdcdddca865311000000000",
"0000000001224679abecba9dfffffffffffddb35abcb98aa98abbefffdccddcffb978cecceebdddca865311000000000",
"00000000012156899befedffffffffffffffffe34acaab8bdbadeefeabefffffffffbcedcdeeeedca865311100000000",
"00000000013167999beffffffffffffddffffffd5bda9979abeffff68ffffffffffffffedddedeecb866321100000000",
"0000000000327899bcfffffffff932000007dfffefdd98779cefffe3dffe94677bffffffdedeeeedc976421100000000",
"000000010033699bddfffffffe300000000005befffcab877bdeffe9f9852240010bfffffeeeeeedc976421100000000",
"00000001102159bcdeffffffd1006500000003b7effcba9a85aeff947841100179008ffffffeeeedca87521010000000",
"00000001101148bceefffffe3004f700000006f16ffecaac99ceff029d00000000911bffffffeeeecb98521010000000",
"00000001102059bdeeffffff300cfa0000000ed02ffeedaabeeffd06a800000000ff03dffddfffeedba8620010000000",
"00000001211058bdefedddbd84e7750000000731dffedcbcbefffd09000000000093439ea9effffedba8620000000000",
"00000001222158cdefffba8c9effb8850000478adfffecb9bdfffe0ae6200000005ff017cbbefffedca8620000000000",
"0000000122314acdeffe977effffffffecaceb84dfffeeecbcefff00ffffdbacfffff30197bffffedca9620000000000",
"0000000123203acdefffffda9cdeffffffffff37fffffffffffffff05fffffffffffff946dfffffedca9610000000000",
"0000001124303bcdeffffffd76679babbdeff7bfffffffffeffffffa0666cffffffffffffffffffedcb9600000000000",
"0000001134203bcdefffffff81002378aa856effffffffffffeeffffa4543578aceffffffffffffedca9600010000000",
"0000001134203bcdefffffffb4200000457cfffffffffedeefeffffff876466bbceffffffffffffedca8500111000000",
"0000001132101bcdeffffffffeedc8569fffffffffffeedeeedfffffffeb989dbdeefffffffffffedba9711211000000",
"0000001232100aceefffffffffffffffffffffffffffeeffeeeffffffffffdcbceedfffffffffffedb99712211000000",
"00000012331009ceeffffffffffffffffffffffefffddefffffffffffffffffffffffffffffffffeeca9702211000000",
"00000012331009cdefffffffffffffffffffffeeeffeeeeffffffffffffffffffffffffffffffffeeba9602221000000",
"00000012331009cdeffffffffffffffffffffecdffffffeeeffffdddfffffffffffffffffffffffedb99603321000000",
"00000011342008cddefffffffffffffffffd76abefffefffffffeffddfeffffffffffffffffffffedb89523311000000",
"00000011343006cddefffffffffffffffe93047efefdccefffff106cdedefffffffffffffffffffed989524311000000",
"00000011344006bddeffffffffffffffb4103bfffddddddeffffd6001befffffffffffffffffffeddb89324210000000",
"00000011243018cddeffffffffffffc83036ffffeccdeeddefffeff9049deeffffffffffffffffedda99223110000000",
"00000011245579bccdeffffffffffa8304a9ffffdcdedddedeffffffa547deeffddfeeffffffffdec999332210000000",
"00000001245789cdcddecfffffffb5100a9affffdceecdeeeefeefffc79948affddffeefffffffded998133210000000",
"00000001235779bcccdddfdbcd9764005c9fffffeeffeeffefffffffe4af744cfddffeeffffffecec9a6442110000000",
"00000001235669bdddabeda985436656cc6fffffffffffffffffffffd4fff726b9affeeffeeeecbec898633210000000",
"00000001234669aceedb96565002788cda7cfc107ffffffffffe9efebcffff82459feeeffedbbabeca97643210000000",
"00000001234679aceeea345610059bdcbaffeca200bfffffff20002bbfffffe8456bcdbdeeca9bdcb987643210000000",
"00000001134679acdef946510004cffa9fffffffc00cffffe0007ccedfffffda888517788cebbdedba96643110000000",
"00000001124579aadefd973000b9fffefffffffedd90bff9138efefffffffffeadcb9005759dffedca76542110000000",
"0000000012357898cefdb8103eebfffffffffffffde601739fffffffffffffdcdbeda610555fffedb866532100000000",
"0000000012356897aeeeba0006edffffffffffffffffe93efffffffffffffeccdedea773269ffedda856532100000000",
"0000000012346898bdefc9701007ffffffffffffffffffefffffffffffffffeffddeff10338ffdbca746432100000000",
"00000000113457979befea6027004fffffffffffffffffffffffffffffffffeefeef900029befedba555431100000000",
"00000000012357897adffc6406f6005ffffffffffffffffffffffffffffffffff9000920478efeda9465321000000000",
"000000000123568a66beff8552cfc0004dffffffffffeffffffffffffffffff7000afc23616feeb78565321000000000",
"0000000001234679777bffd8757fff000003bfffffffddbefffefffffbb8410005efda5740efedb76564321000000000",
"0000000001124579978afffd647bfff40000000100227768978a466a130200009cfd9a9406ffed984554211000000000",
"0000000000123568a76adfffdabacfffb003506c7f90b3084350810f3e06003bacb9aa300efeec983653210000000000",
"00000000001234679a677cdefdc8ceffff2000dd9febfd9ffffbfc8f08000ffcea88b601bffdba964643210000000000",
"00000000001124578aa988bcefecbccffff100004f99fccffffaf576000affffb67cb98adfeb79a53542110000000000",
"000000000001234689b799beffffccceffff40000005f9cfbd40000009fffffe78bddcddefe95a853432100000000000",
"000000000001134579a68bbefffffefffffffa130000000000002009ffffffdb9dfdbbcdeeb8ba454431100000000000",
"000000000000123568955acfffffddfffffffff40310800630706cfffffffecdefffbbeffd76b7334321000000000000",
"0000000000001234579524beffffffffffffdffffd850008009ffffffdffceffffffefffe98ba4224321000000000000",
"00000000000011235684417deffeffffffffeafffffffdcfffffffffcefedffffffeeffea59b81233211000000000000",
"000000000000012345742439cffeefffeedffdcffffffffffffffffdefeffffffffdeffb76aa10233210000000000000",
"0000000000000112356334038ffffffffeedeffefffffffffffffddfffeffffffffeefc7486302422110000000000000",
"0000000000000012345114214efffffeffeeedfeeefffffffffcaaeffefffffffffffe54563025322100000000000000",
"00000000000000112342255329effffffffffffec88aa88a9776adffffffffffffeff933661244111100000000000000",
"00000000000000012243235335beffffffefeee941000000007adeeeffffffffffdfc514831242111000000000000000",
"000000000000000012322244115effffffecdeea967543423668befffffffffffeef9637612420110000000000000000",
"0000000000000000112212352009effffffeeeeedb998baaa988cfffffffffffeee94169333310000000000000000000",
"0000000000000000012112242002beffffffffeefebbeefffefffffffffffffe9ec534a4341100000000000000000000",
"00000000000000000011121330005bdfffffffffdefcfffffffffffffffffffaac654852421100000000000000000000",
"00000000000000000011011233000239ffffffffffffffffffffffffffffffcbd7546613211100000000000000000000",
"000000000000000000000111333000017efffffffffffffffffffffffffffdac84876132211000000000000000000000",
"0000000000000000000001112332100105eeefffffffffffffffffffffffcac968971242210000000000000000000000",
"00000000000000000000000112332200006eecbffffffffffffffffffffbab7557840332100000000000000000000000",
"000000000000000000000001112335301305cb789ceffffffffffffffdbbc74346412321000000000000000000000000",
"0000000000000000000000001112334213202bc82359cefffffffffdc69a645443223211000000000000000000000000",
"000000000000000000000000111234553122237bea525469dfffa7633685555741122100000000000000000000000000",
"00000000000000000000000001112345543441003beeb94003300468a974348611111100000000000000000000000000",
"00000000000000000000000000001232442444021039cde99889aca97334497222100000000000000000000000000000",
"00000000000000000000000000001123543666710110146788bcc2001677882122100000000000000000000000000000"
},
{ // 9: blue grin
"000000000000000000000000000000000000111111111111222212111111110000000000000000000000000000000000",
"000000000000000000000000000000000001111112222222332222222221211100000000000000000000000000000000",
"000000000000000000000000000000000111122222233233332233333322222110000000000000000000000000000000",
"000000000000000000000000000000001112223233333333333333444432222211000000000000000000000000000000",
"000000000000000000000000000000111122233333444444444444444443322211100000000000000000000000000000",
"000000000000000000000000000001112222344344444444444444444444433222100000000000000000000000000000",
"000000000000000000000000000001122233334444455555454444554544443322210000000000000000000000000000",
"000000000000000000000000000111222333344444555555555555555554444332220000000000000000000000000000",
"000000000000000000000000001112222333444445555555565555555555444443221000000000000000000000000000",
"000000000000000000000000011112233334444455555555565555555555544443332100000000000000000000000000",
"000000000000000000000000011122334444444555556655565555555555545544433200000000000000000000000000",
"000000000000000000000000111223344444455555566666666666556555555554443310000000000000000000000000",
"000000000000000000000000112233444445555556666666666666666655555554454330000000000000000000000000",
"000000000000000000000001112344444555556666666666666666666655555555454442000000000000000000000000",
"000000000000000000000001112444444555566666666666666666666665555555555443000000000000000000000000",
"000000000000000000000012222455445555666666777766677667766666666555555545100000000000000000000000",
"000000000000000000000021233455455566666677777777777778777666666666555555200000000000000000000000",
"000000000000000000000122333455556666777777777777777778877776666676555666400000000000000000000000",
"000000000000000000000122343466566677777787777777777788888888777777666666500000000000000000000000",
"000000000000000000001222454566667777777788877777777788888898877777776667600000000000000000000000",
"000000000000000000001233454567777888878888888887778888889999999988877767610000000000000000000000",
"0000000000000000000012334444467888789889888888888888889999a9999877666667710000000000000000000000",
"0000000000000000000022321110012344359a99998888888889999a9874222212121125820000000000000000000000",
"000000000000000000002220000000000000169a89989888889999aa5200000000000000420000000000000000000000",
"0000000000000000000022000000000000000039aaa9999999999aa50000000000000000000000000000000000000000",
"00000000000000000000100000000000000000028baaa99999aaaa600000000000000000000000000000000000000000",
"000000000000000000000000000000000000000038bba999a9aba6000000000122222223300000000000000000000000",
"000000000000000000000001223332110000000003acba9aaabb70000002577777655556620000000000000000000000",
"0000000000000000000000344455565555432100028bbaaaaac920002789753221223665630000000000000000000000",
"00000000000000000000014332221213568864100259aabbbbb710049a95100000000145530000000000000000000000",
"000000000000000000000232100000000148a9500026abbbcb941259a940000000000002420000000000000000000000",
"0000000000000000000001210000000000016cb50002acbbcb71259b8300000000000000210000000000000000000000",
"00000000000000000000001000000000000005cb30007dccca3037a94000257ab7300000100000000000000000000000",
"000000000000000000000100000387556930005d80005ddcc81059a50028c9558dfb3000000000000000000000000000",
"000000000000000000001100006c81014df20008c1005ddcc7016a80017e910003bec200000000000000000000000000",
"00000000000000000000410003a9000003fe2004c3005ddcb6017b5004cc1000014dc600000000000000000000000000",
"00000000000000000001620003950000007fb002a4005ddcb6018b4027d70000002cd401000000000000000000000000",
"00000000000000000000840000640000006fe60063005ddcb6017b5236c60000002ca103100000000000000000000000",
"00000000000000000000750021230000006f930340006ddcb70057651055000000494016200000000000000000000000",
"000000000000000000006820042200000047447820006ddcc90063695234200001533457200000000000000000000000",
"000000000000000000006b500564100047b9beb503007eecca10734779bbc74775558977100000000000000000000000",
"000000000000000000003b700697678adffeed6016008feccb307536458ceededcbcb758300000000000000000000000",
"000000000000000000002a9406bdcdfffedda40058009fedcb40765775447cedddca746b500000000000000000000000",
"0000000000000000000018a6248cdeeddcb7201498009fedcb5287689a8534656543368b900000000000000000000000",
"00000000000000000000079853479a99a973357897109fedca54a958bcca97544445789aa10000000000000000000000",
"00000000000000000000059987666755667879aaa7208ffeda55ba78bcbbba99999999aab30000000000000000000000",
"0000000000000000000005999aa9998778abbbba97209ffeda55bc88abbbbbba9aa9999ab50000000000000000000000",
"0000000000000000000004879a9aa9999abcdcba8710affeda549b99bbcbbbbaaaa99999b60000000000000000000000",
"000000000000000000000487a9999999abbcdc999502bffeca637aaabbbbbbbaaaaaa999a60000000000000000000000",
"000000000000000000000477a99a9aabbbcdec998105cffeca635acbbbbbccbbaaaaaa99a60000000000000000000000",
"000000000000000000000377aaaaaaabccdeeda84028ceeeca7437bcddcccccbaaaaaa99a60000000000000000000000",
"000000000000000000000377aabbbbbbcdeffc53006bddeddb852279cffddddcbbba9a99a60000000000000000000000",
"000000000000000000000277aabbbccccdeff50100adedeecba840057ffedddcbbbbaa99b50000000000000000000000",
"000000000000000000000089aabcbcdddeffc00203cefdeddcba710329fddeddcbbba999b30000000000000000000000",
"00000000000000000000007ababccddddffe900307ffeeedddcb951425edcdeddccbba9a900000000000000000000000",
"00000000000000000000004bbbccddddeedd801209ffdfedddcba74446edbceedcccba9a700000000000000000000000",
"000000000000000000000008abcddddeeccd30410bffdeedddcbb95569fdbbceecccba99300000000000000000000000",
"0000000000000000000000048acccdeedadb00732cfedefeedcbca757cfdc9adfdcbb989100000000000000000000000",
"00000000000000000000000267cccdeda9d900455cfedfffffccca77adddcb77dfcba878000000000000000000000000",
"00000000000000000000000294acbcb769d900225cffffffffeca99acccccca21bfa9787000000000000000000000000",
"000000000000000000000000c56ba9537bbb002126aeffffffda9accbccccbc700df96a6000000000000000000000000",
"000000000000000000000000ca4bb824abac60122248cfffdcbbbcccbbbcbbb9309f86a3000000000000000000000000",
"0000000000000000000100009f6cb836ababa51112236bdecbccccccbbbbcb8556bd67a0000000000000000000000000",
"0000000000000000000100004f9cc85529ecbb9412369cceeeedccdccccda5455beb5970000000000000000000000000",
"0000000000000000000100000fcac987005accdb778cfffffffdbbcb9ab400996cf96b40000000000000000000000000",
"00000000000000000000000009f9db9a600046576668cfffec854233396006f86ee78900000000000000000000000000",
"00000000000000000000000002facc9aa00006000002469a73100029ac600cd79ec7a600000000000000000000000000",
"00000000000000000000000000ddbdaaa50006f53400001210139ccff7007ea7bd87a200000001000000000000000000",
"000000000000000000000000006fbec9b90000ffffa897648aacffdff002cd87cb698000000001100000000000000000",
"000000000000000000000000000cdec8ac40003dfffffffeffdeff829008db79c87a3000000001100000000000000000",
"0000000000000000000000000006edd98c910001ffeffeffffedcd20005cc88ba6970000000000100000000000000000",
"0000000000000000000000000000cdea5ac70000357ffffffff8010003aca79c97900000000000000000000000000000",
"00000000000000000000000000005deb47da5000101aee95cc93010038ab97ab88200000000000000000000000000000",
"00000000000000000000000000000afe55ca7200023235303543310489aa98a972000000000000000000000000000000",
"000000000000000000000000000001cf94bb87410123334324321159a99999a830000000000000000000000000000000",
"0000000000000000000000000000003ff47b887664112222222247aa9999899500000000000000000000000000000000",
"00000000000000000000000000000005fa3b98889a7544345568abba9998886000000000000000000000000000000000",
"000000000000000000000000000000007f68b899abaaa99ababbbbb99998861000000000000000000000000000000000",
"000000000000000000000000000000000598b99a9abbbbccccbbbba99987620000000000000000000000000000000000",
"000000000000000000000000000000000017ba9aaabbbbbbbbabaaa99976300000000000000000000000000000000000",
"000000000000000000000000000000000001ac9abaabbaaabbaaaaa99864000000000000000000000000000000000000",
"0000000000000000000000000000000000004cbabbaaabaaaaaaaaa99753001000000000000000000000000000000000",
"00000000000000000000000000000000000006cbabaaaaaaaaaa9aaa8532011000000000000000000000000000000000",
"000000000000000000000000000000000000017ccbbaaaaaaaaa9aa97432021000000000000000000000000000000000",
"0000000000000000000000000000000000000017bcbbbbaaabaaaa975541020000000000000000000000000000000000",
"000000000000000000000000000000000000021379abbbbbbbba98755540130000000000000000000000000000000000",
"0000000000000000000000000000000000001323567899aaaaa866555420230000000000000000000000000000000000",
"000000000000000000000000000000000000222344566667777655555311230000000000000000000000000000000000",
"000000000000000000000000000000000000113432234445555555544201320000000000000000000000000000000000",
"000000000000000000000000000000000000113433222334433454333201310000000000000000000000000000000000",
"000000000000000000000000000000000000211344433222233344444202310010000000000000000000000000000000",
"000000000000000000000000000000000000321345544444334444454102210010000000000000000000000000000000",
"000000000000000000000000000000000000221234444444444444443112200010000000000000000000000000000000",
"000000000000000000000000000000000000222123444434443444432122200010000000000000000000000000000000",
"000000000000000000000000000000000000222223444434444444331122100000000000000000000000000000000000",
"000000000000000000000000000000000000233222444444444444321211100000000000000000000000000000000000"
},
{ // 10: 3D smile
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"0000000000001234568acdeefffffffffeeeddeeeddddccccbbbb9888888777766655555432221100210000000000000",
"0000000000001235468abcddeeeeeeeeeeeeeeeeeeedddccccbbbccbbbbaaaa999887777766543221321000000000000",
"00000000000112454689bccdddddddddcddddddcccccbbbbbaaaaaaa9999998887776666665443221421100000000000",
"00000000000123454689abccddcccccccccccccbbbbbbaaaaaaa99999998888877666666555443221432100000000000",
"00000000001123555689abccccccccbbbcbbbbbbbaaaaaa9999999999888887776666666555443221432110000000000",
"00000000001234655789abcccccccbbbbbbbbbaaaaaaa999999888888888888877666655555443220443210000000000",
"0000000000123566578aabcccb998878999a999999999999988888887788888777665555555443221453210000000000",
"0000000001124576578abbcc743333234556677899999998888887777766665544433333455443221454211000000000",
"0000000001234676579abcb6787653211222334689898998887777777543322222223333235433221464321000000000",
"0000000001234686579abc79eccba9865332222357888888877776765332222235666665533433221464321000000000",
"0000000001235786689ab89dcbaaa9998765544456788888877666654333234566777766653333321475321000000000",
"0000000011245797689aa8bba99998877666655566678888876655544444445556666666555333331575421100000000",
"0000000012346797799a9999888887766555544455667888876654444333344455566655554433331576432100000000",
"00000000123568a779a99887777644333444434444567888876543333323334444455555544334331586532100000000",
"00000000123578a879a98665541111100111233344457889865432222222112211222344444334431687532100000000",
"00000000124579a88aa98532001000000000001233457899875322111000020000000012333334432797542100000000",
"00000000134664b98aa9630000000ce010000000234679aa974211000002003300000000012333442897343110000000",
"000000002343754a9bb96410005c1b900113001013568abba7421000002002ba00212200002444442b90033210000000",
"0000000023404836abbbaa6006ec18000426600344689accb85200000302f66300333830003444444800023200000000",
"0000000023501777abccbb7003bc37401437420178889acdb8520001400bf65200744641003444445000023210000000",
"0000000023510368abccbb9710075376546400128a989bcdb85200033015ba4645646410034444445002023210000000",
"0000000123520338bcccccbb9620000000000258bba9abcdb85310146531021023211012234444435002023210000000",
"0000000124531107bbcccccba9875432223579aabbaaabdcb852102479a9742111123343333444445322034210000000",
"0000000124542106bccdddccba8876666789aaabbbaaacdca8531134789aba9876655443444433345412054210000000",
"0000000134663105bbcdddccbba998889aaaaaabbbaaacdca852123568999aa987665444444433335301064310000000",
"0000000134674106bbcddddccbbbaaaaabaaaaabbbbaacdca752124568899999a9987655544333335100064310000000",
"0000000134675118abcdddddccbbaaaaaaaaaaabbbaaacdca75212456789998999887766543322235000064310000000",
"0000000134686238abccdddddcbbbbaaaaaaaaabbbaabccca74213456788999999888766643322235000264310000000",
"00000001346873379bbcddddccbbbbaaaa99aaabbbaabcdca74212456788999988888776654322124000464310000000",
"00000001346884279bbcddddcccbbbaaa999aabbbbaabddc974212356778999998888866643221124000664310000000",
"00000001346896259abccdddcccbbbaa9999abbbbbaabddc974212355678999998888866643211124000864310000000",
"000000013467974389bbcddcccbbbbaa9999aaabaabbcddc974212345678999988888766543210024000764310000000",
"000000013467977469abbccccbbbbbba999999999abcdeeda74222112468999998888766543210022003764310000000",
"0000000134679877689abbbbbbbbbbaa998888768bbcefeda75321000378999998887765432100020007764310000000",
"0000000124579a597789aaabbbbaaaa998877656bdddeffda85322310379999988877655431000010029754210000000",
"0000000124579a68768899aaaaaaaaa988765559deeefffda85333320489999988777654321000010079754210000000",
"0000000124579aa675778899aaaaaa998765447addeeefeda863333204999999887765432100000133a9754210000000",
"0000000123578ac6656678999a999998765436a9abccdddca853221004989998877665432100000128a8753200000000",
"0000000023568ab8555667899999988765314ac6024699aa863100000488888887765432100000013ba8653200000000",
"0000000023468abb135566789988887643019bc900111367530002100567767777655432100000005ba8643200000000",
"00000001234689bc75455678988876531006bccc9555431310013200454444456555443200000003cb98643200000000",
"00000001134679bcdd35567898775420003abbbbbba876000001345554433212444443310000003dcb97643100000000",
"00000000124579acde54556887653100029ababbbbbba8200015776543322100123333210000009dca97542100000000",
"00000000123578acde645568865300003aa9988999999853235676543221110000123320000000cdca87532100000000",
"00000000123568abde83555775300004cb98789999887655555554432111111000023320000000edba86532100000000",
"000000001234679bcdb455565420002cbaaaa99876666667766544332112221101223320000001dcb986432100000000",
"000000001134579acdd45555431000743677764443333344433222221111100000455310000006dcb975431100000000",
"000000000123568acde5555543210087420000000000000000000000000001343168630000000bdca875321000000000",
"0000000001234689bde8466654431089a74174235233210110011000000036772299630000000edba864321000000000",
"0000000001234579bcda46665444428989625fede5db6fd67a8364051223454006a8510000002dcb9754321000000000",
"0000000001123568acdd45666555658b877625ffe8feaff7ae96c4275333430028a7400000009dca9754211000000000",
"00000000001234689bce64666666678ba6677349ecdccec8ba78937733332100498530000000ecba8643210000000000",
"00000000001234579bcda3566666789aa846786358cbacb8aa87734534321001686420000002dcb97543210000000000",
"00000000001123568abde4466766789aa953779875434764665334555431000256531000000adba86532110000000000",
"000000000001234679bcd8356677789aaa83368999876421134566654320002354421000000dcb986432100000000000",
"000000000001124578acdd345677789aaa96136788899887666666543200012343321000009dca975421100000000000",
"0000000000001234689bcd825677889aaa9860256677776655544432100012233322000000dcb9864321000000000000",
"0000000000001234579acde34567889aaaa98501455666655443332100012233332100000bdca9754321000000000000",
"00000000000011235689bcd9156789aaaaaa9860013455544332221001122333222000003dcb98653211000000000000",
"00000000000001234579acde436789aabbbbaaa731001233222110112222333322100000edca97543210000000000000",
"000000000000011235689bcdd25789abbbbbbcbba753111111112223333333332210000bdcb986532110000000000000",
"000000000000001234578abcdb489acddddeeeeeddbbaa9987655555433334332100007dcba875432100000000000000",
"000000000000000012345678a802345666679baaaaaaaaa98765544444333333210000edca9764321100000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000"
},
{ // 11: doll cheeks
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000002400000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000014640000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000145773000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000013566775200000000000000000000000000000000000000",
"000000000000000000000000000000000000000000000024567876777520000000000000000000000000000000000000",
"00000000000000000000000000000000000000000002457899a866788742000000000000000000000000000000000000",
"0000000000000000000000000000000000000000145689aaaba857988764200000000000000000000000000000000000",
"0000000000000000000000000000000000000025799abbaabba779a98876420000000000000000000000000000000000",
"000000000000000000000000000000000000369abbabbbbbbba889998888541000000000000000000000000000000000",
"00000000000000000000000000000000002589abbbbbabbbbbaaabba9999863110000000000000000000000000000000",
"000000000000000000000000000000012579abcdddccdccbbbbbcccbaa99885320000000000000000000000000000000",
"00000000000000000000000000000155799abbcdeedddccbbbcccccbaaa8998632100000000000000000000000000000",
"00000000000000000000000000002688abaabccdeeeeddccccccdcccbaa9998754300000000000000000000000000000",
"00000000000000000000000000047889abaabccddeeeeeddddcddccbbaaa999975420000000000000000000000000000",
"0000000000000000000000000046888abaabbcccdeeeeeddddddccccbbba999986542000000000000000000000000000",
"0000000000000000000000001687789aaaaabcccdeeeeedddddddddccbbbba9987544000000000000000000000000000",
"00000000000000000000000169989aaa9aabbcccdeeeeeeeeeddddddcbbcbaa987654200000000000000000000000000",
"00000000000000000000000689a9aaaaaabbbccddeeeeeeeeeedddddcbbbba9988755400000000000000000000000000",
"00000000000000000000004789aaaaabaabbccddeeeeeeeeeddddddddcbbba9988766410000000000000000000000000",
"00000000000000000000017899aaaaaabccdcddeeeeeeeeeeeeedddddcbbbb9988887520000000000000000000000000",
"000000000000000000000279aaaaababcccdddeffffffffffeeedddddccbbba989988630000000000000000000000000",
"000000000000000000000589abbbccddddddeeffffffffffffefeddeedcccbba99988851000000000000000000000000",
"00000000000000000000068abcddbbbcceeeeefffffffffffffffededdcccbbba9999972000000000000000000000000",
"00000000000000000000179bddb62001037cfffffffffffffffffedddcddcdccb989aa84000000000000000000000000",
"00000000000000000000388bc830010000004bffeeeeffffffeeeddcdeeca87530035896200000000000000000000000",
"0000000000000000000049aa779bdfca7100006cdcddeeeeeeedddbbb850000000000135400000000000000000000000",
"000000000000000000004999bdefffefffa200039cccdeeeeedcdb983000000004787511320000000000000000000000",
"00000000000000000000689cdddbccbbcddc84005bbbcdeedddcb98400000148deeddc84321000000000000000000000",
"000000000000000000007aabaa9855665566786148aabddddddc98631012468acbbabbca632100000000000000000000",
"000000000000000000018aba9974563000014676778abcdedcca86444333344345689abb842100000000000000000000",
"0000000000000000000289a9742541000001547767889bdeddb964232234752000246788852100000000000000000000",
"000000000000000000049998743008600000567776679adddca63212247ba10000131456632200000000000000000000",
"00000000000000000006aa998500bf20c401846a975689dedb8311233678100002012345432111000000000000000000",
"00000000000000000007abaa8301ff101001e73ab97669dfd96103576379055007600365433221000000000000000000",
"00000000000000000019abbbb3117e500003f946cc9768dfd84115bb23ec068005a20056443332000000000000000000",
"0000000000000000004abbbbc524211000037686cfb968cfd8213af44bfe000006800036565332000000000000000000",
"00000000000000000059bbbbca3130000026658bdfc967cfc7116dd768aa300028500245775431000000000000000000",
"00000000000000000079bbabbc841000003436afffd957cfc6239eff968a400000210276886431000000000000000000",
"00000000000000000089aaabbdcb853124579bdffec857dfc5239dffe857100000210478987530000000000000000000",
"0000000000000000007a99aabccdddba9bcdeffffda746dfb5227ceffda7400000114788986530000000000000000000",
"000000000000000002899aaabbcdeeeedffeeeeeeca657dfb5226affffdca76555568998975520000000000000000000",
"00000000000000000288aa9aabcdddeedeeeeeeeedb747cfd61269dfefedcbbaaaaaa999875420000000000000000000",
"00000000000000000289aa99abbcdddddddeeeeeddb757dfb51169cffffeeddccbbba999875420000000000000000000",
"00000000000000000389a999aabcdddcccddeeeeddb767df942259cffffeeddcccccba99865320000000000000000000",
"00000000000000000489aaa9aaabcccccddeeeedcdc867cfa42258befffedccccccbaa99765310000000000000000000",
"000000000000000004899aa99aabccdddeeeeeeeccb768ce941247aefffedccccccbaa98765310000000000000000000",
"000000000000000003799a9999aacdeeefffeeedbca669cc8421479dfefeedddccba9988765300000000000000000000",
"000000000000000003799999999adfffffffeeecbb9769aa8421368ceffffedcbba98988765200000000000000000000",
"000000000000000003799999999aeffffffedeecbb9889997431267befffffdcbaa98887654200000000000000000000",
"000000000000000001699999889bdffffffdcdcbba8799897442156aefffffecba998876654200000000000000000000",
"000000000000000002589999889bcffffecbbcbbba9789a876531568efffffdcba998776654200000000000000000000",
"000000000000000001579899989abccdcb99abbcba889bfd96631465bffffdcba9988777653100000000000000000000",
"000000000000000000568889888999a9a9778bcdda889cffd76435757dcccbaaa9988787542000000000000000000000",
"0000000000000000004577777778888876447aceda889bfff875578749aaaaa998877777531000000000000000000000",
"0000000000000000004456667677778864335776775568deb7665899349a999888777776421000000000000000000000",
"000000000000000000444555666677764433664376433577542336771078888877766554210000000000000000000000",
"0000000000000000004555445556665544458a99ba852232200001320066777766655433200000000000000000000000",
"000000000000000000275543444454433357accccbb96200000034422565666655554321110000000000000000000000",
"00000000000000000007765433344433447abcccdcbba610013677888765655445433210110000000000000000000000",
"00000000000000000006877654443233479bbcccddccb96689abbbba9876544333332111110000000000000000000000",
"00000000000000000003988876654445779bbcddcdddb989ccccbb999997533221111122330000000000000000000000",
"00000000000000000000799998777644348bbcdddeedba9bdcbbbba99997521123222334430000000000000000000000",
"000000000000000000004a9aa999a9753448bbddefffdbabddcbbaaa9985312456544445410000000000000000000000",
"00000000000000000000069aa9abbbaacb81135667aefedffecdcbaa9620248aa9765555300000000000000000000000",
"00000000000000000000018a99abaaabcdf600001146affb97788766300589acba866653000000000000000000000000",
"00000000000000000000004999aaaaaacdec3000013026622322100000699abcba866662000000000000000000000000",
"0000000000000000000000059989999acdce9212100000000000000007889bcba8755530000000000000000000000000",
"000000000000000000000000798999aabcccd724654300000000000158679aba87644400000000000000000000000000",
"0000000000000000000000002898999aabcbbc52579976545544310476569a9876554200000000000000000000000000",
"00000000000000000000000002899999aabbacb52479aabba97410366656998865442000000000000000000000000000",
"0000000000000000000000000038999999aba9ca64356666542114666656887764420000000000000000000000000000",
"000000000000000000000000000289999abaa98997432212112356666556776654200000000000000000000000000000",
"0000000000000000000000000000389989bbaa9897666334444446776556666541000000000000000000000000000000",
"0000000000000000000000000000016988bccbbaa9888666555667886445555200000000000000000000000000000000",
"0000000000000000000000000000001687adccdcccbba99999aa99997433442000000000000000000000000000000000",
"00000000000000000000000000000000568ccdeeeeeffedeedbaaa986323320000000000000000000000000000000000",
"00000000000000000000000000000000036acdeefffffffffdbbba974221000000000000000000000000000000000000",
"000000000000000000000000000000000017bbcdeeffefffedbaba852000000000000000000000000000000000000000",
"0000000000000000000000000000000000007bbcdeedcbddccbba8730000000000000000000000000000000000000000",
"00000000000000000000000000000000000007abccdcbabcbbba87510000000000000000000000000000000000000000",
"0000000000000000000000000000000000000038aaba99aaaaa963000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000056777789998510000000000000000000000000000000000000000000",
"000000000000000000000000000000000000000000112333320000000001011000000000000000000000000000000000",
"000000000000000000000000000000000000000000000000000000000011011000000000000000000000000000000000",
"000000000000000000000000000000000000000001211100000000000111121000000000000000000000000000000000",
"000000000000000000000000000000000000000001232111111000011111220000000000000000000000000000000000",
"000000000000000000000000000000000000000000232211111111111122320000000000000000000000000000000000",
"000000000000000000000000000000000000000000133222222222122222310000000000000000000000000000000000",
"000000000000000000000000000000000000000000133333432222222222210000000000000000000000000000000000",
"000000000000000000000000000000000000000000134444443333333223200000000000000000000000000000000000",
"000000000000000000000000000000000000000000134434444344333333100000000000000000000000000000000000",
"000000000000000000000000000000000000000000023333444444434443100000000000000000000000000000000000",
"000000000000000000000000000000000000000000023444444444444443000000000000000000000000000000000000"
},
{ // 12: staring eyes
"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
"000000000000000000000000000000000011223344555666666655565555443211110000000000000000000000000000",
"000000000000000000000000000111112234556777788899887776666665554322110000000000000000000000000000",
"000000000000000000000000000011122334456666788888887777766665555443211000000000000000000000000000",
"000000000000000000000000000111223444556677777888887777766666555544331000000000000000000000000000",
"000000000000000000000000000112234445566777788888887767766666666554432100000000000000000000000000",
"000000000000000000000000001123344455677777788888887767666666666555443210000000000000000000000000",
"000000000000000000000000001233444456677787888888888777666666666555554321000000000000000000000000",
"000000000000000000000001112334444556677787778888888777766666666665555432110000000000000000000000",
"000000000000000000000001112334455566677787777888877777777776666666655432111000000000000000000000",
"000000000000000000000001123344455555677788877778877777767777666666665543211100000000000000000000",
"000000000000000000000011233444456665678778877777887777666776666666665544321110000000000000000000",
"000000000000000000000012233444566655688787788788877777666766666555565544321111000000000000000000",
"000000000000000000000012333445566656678787888888877777666766655555556554321111100000000000000000",
"000000000000000000000023333455566656677777888888887766666666555555556665321111110000000000000000",
"000000000000000000011123344455565656677777888888777766766665555555556665421111110000000000000000",
"000000000000000000111123344455555666777777778877777666776555555555555665421111111000000000000000",
"000000000000000001112233444455555667777777777777666666665555555555555555431111111100000000000000",
"000000000000000001122333444455556778777666667666666666655555555555555555431111221110000000000000",
"000000000000000011123333444444566888766656666666666666554455555555555555431111221110000000000000",
"000000000000000011233333444444567887876666666666666666544555666655555555431111222111000000000000",
"000000000000000112343333444445679888877677666666666665555666666555566655431111222211100000000000",
"000000000000001123444333444445799888888887656666666665556666555555566775431111222211100000000000",
"000000000000001223444334444445898887877776656556665555566665444455666786431011222211100000000000",
"0000000000000012334444344555469a9987665666666555555555555544444455556698432101222221100000000000",
"000000000000001244444434555556799876544444555555555444444434344445555589532101122221100000000000",
"000000000000011244444444555555555554322334555555555444333333333344445569632100112221100000000000",
"000000000000100144444444555555443222222234455555554443332222222222334458743100112221100000000000",
"000000000001110144444445555454322222222233455555554443321111111111123347854200012222210000000000",
"000000000001221044444455654433221111222223344555554443321100000000111236766300111222210000000000",
"000000000001113244444556765311111100011122334444454333210000000000000036777400331112210000000000",
"000000000101113444444567753011001100001112233444454332210000000000000026799503112112320000000000",
"0000000010012124444444678401117cefa4010000123445544332100000267871000026799621002222320000000000",
"00000000011110244444446993010afe8bffa10100023445544332000007fffefe300026799621013433420000000000",
"00000000021100245444446992103fc0005ff8101001245555433100008ffe000ce0002579a712034555420000000000",
"00000000133100145444445862207f40000efb401100245565432000039ff20004d00035789700267765420000000000",
"00000000134000255544444542306f40000ff9400200245665432000026ff00004d00024689600598765420000000000",
"00000000135100275544444421211db0004fea300100246666532000006cf3000a90124679a400697765430000000000",
"000000002352002655443333211423bb78fe961000012467675320000037dd439c10566779a300687665430000000000",
"00000000235400145444433321124226875410012001346777532000000036787200356889b300777664430000000000",
"00000000225500136544443322211220000000120002246777642000000000000000246889a203876654430000000000",
"000000012457101466444443344311000000022001122467776421012110000000013457989006776554430000000000",
"000000012457501466444444444432101001320112222467766522101222100000123458999069666554430000000000",
"0000000123476103665444444554333444432112222224677665322111222221122344589971f9666554430000000000",
"0000000012477211675444444565445444433333322224566665433332222222334444588854f7655554430000000000",
"0000000123478220586544444565555665555543322224566665444445544444455544467748f6655455430000000000",
"0000000123468322498554444566656777765533322223565565444445555655555544455639f6654566430000000000",
"0000000123579623589655444566667787755443222223465555444335566666555444344528f5555576430000000000",
"0000000123579b5258a86554456667778765444332222356665554334455665554444333351bf5554565330000000000",
"00000001234679b658a98654445667777765544322222355454554223445555544443332333fe4544444330000000000",
"00000001134678bb779a9754445666766754433222222234555554212345554444433332457fd4554454330000000000",
"00000000124578a8578aa875445566666654421122222236666654321234444444333323547fc2434553220000000000",
"0000000001133574477ab9754445566655543112333222578766654541233444433333339dfff9999965430000000000",
"00000000111333536779bb9754445565555310233453236888766666740233344333333566bfd4556844320000000000",
"00000000012244463888ab98654445555542003345533367666545644401233333333356429fa1334422220000000000",
"000000001123455547979bb986444454443101342223334445543321121122333332345764af93444333220000000000",
"000000001123355464a79bba86443444432232110000122223322000012112333322357654af93544333220000000000",
"000000001122545646988abaa7543344433433100000001111100000023322222222477565bf94554333220000000000",
"000000001123456555a989bbb8543334434334322111000000001100244332222223586655bf84654333220000000000",
"000000001124365573cb89abb9543333344455433222220000122223454443222224777656bf74554332220000000000",
"000000001123546657ce889aa9654433443455544333441011244444554443221126887657bf75554332220000000000",
"000000001123455565cf989998754433434455544334542222234455554443321248876658cf75543322210000000000",
"000000001123355674cfc88999765434444445543333443222244466554443321268767658cf65543322110000000000",
"000000001122446656cfc9888886544444444443333345543355323565443432148887665abf55543322110000000000",
"000000001112345565cfaa988876654444444443322222223432222135433332269887665abf65543322110000000000",
"000000000112344675cfb7a88777765544333332222333222224323312433332489986665aaf55443221110000000000",
"000000000112335557cee5b9987766665433222222222222433222222113333368a977666aae55433221110000000000",
"000000000112235566cef58c987766665222223222222211222211111101123579b877666b8b55433221110000000000",
"000000000111234565ced34bb9776656300011111000000000000000000001379ba777767b9c55433211100000000000",
"000000000011234557ced236ca87766631100000000000000000000000001148bc9888777b9b55433211100000000000",
"000000000011234566cd82328b9877664442222221111100001112243223226acb8888877cbe86543211000000000000",
"000000000001123455b7433239a987665445322233344311223344454344248bda988876afeedba87411000000000000",
"00000000000112344684443323a987765445432233455543466654433344259aba998876dfedcb986420000000000000",
"000000000000123455445443215a8776543422322222344456543223334337937b998876deddca975420000000000000",
"00000000000011234444554322159776543332222211122223222233233348405ba98876dedcb9865310000000000000",
"00000000000011233334554333115776543332222222222222333322333354003bb99876ccbba8754310000000000000",
"00000000000011233334554443210476544332222222222333332222333440002aca9877dcba87653210000000000000",
"000000000000012333344544432210466544322222221121122222223345100029da9978edca87543200000000000000",
"000000000000011222344444332211046554333222221111111222223452011228caaaacdcb985432110000000000000",
"000000000000001222233333322221004654332222222101111222233520011228fedcbdcba875422100000000000000",
"00000000000000111122333322222110045433333434444444433333540100011efffeedca9764321100000000000000",
"00000000000000011112233322222211004544344556665555444334400000012bffeedcb98654211000000000000000",
"000000000000000001122223322222210004433444555544544443440010000126deedcba87543210000000000000000",
"000000000000000000111122222222211000343344445444443333400011011114999999976432110000000000000000",
"000000000000000000011112222222221000024434444443343344000001111123687766543221100000000000000000",
"000000000000000000001111122222122100000244444444444430000001000122476654432210000000000000000000",
"000000000000000000000111111222111110000002344445432100000011001221266543321100000000000000000000",
"000000000000000000000001111111111111000000001221000001000000001211135432211000000000000000000000",
"000000000000000000000000001111110001100000000000000011110000011100114422111000000000000000000000",
"000000000000000000000000000011111000111000000000000011110001111100003321100000000000000000000000",
"000000000000000000000000000001111100001100000000000111110001111000001211000000000000000000000000",
"000000000000000000000000000000001110000001000000000111110011110000000111000000000000000000000000",
"000000000000000000000000000000000001000000110000001111111111011100000110000000000000000000000000",
"000000000000000000000000000000000001000000011111100011111111000111100000000000000000000000000000",
"000000000000000000000000000000000000100000000001000000111100000000000000000000000000000000000000",
"000000000000000000000000000000000000010000000000000000000000000000000000000000000000000000000000"
}
`;
// ===== END FACE DATA =====