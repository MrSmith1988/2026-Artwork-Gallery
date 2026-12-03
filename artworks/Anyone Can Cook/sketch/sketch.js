/* =====================================================================
   ANYONE CAN COOK  ->  TADA, LOOK AT THAT      (p5.js version)

   IMAGES: the sketch needs four pictures. Either
     (a) paste the four base64 arrays from the Processing file into the
         "EMBEDDED IMAGES" section at the very bottom of THIS file, or
     (b) add these files next to the sketch:
         cyberpunk.jpg  face.jpg  starry.jpg  easteregg.jpg

   HOW IT PLAYS
   - Drag the cursor (or a finger) clockwise once around the pot. The ring
     around the rim fills as you go. One full turn and the pot starts stirring.
   - The liquid marbles and ripples for 5 s, then Gordon surfaces in it.
   - 5 s later it has mixed into the finished plate and settles flat.

   Keys:  W = hold to stir   A = hold to slow the stir
          D = hold to speed it up   R = fresh pot   S = save a photo
          N = nuke it (and find out where you really are)
          Up Up Down Down Left Right Left Right B A  = ???
   Touch: drag clockwise around the pot; on-screen buttons replace W / A / D / R / S.

   The sketch fills the whole window and adapts when it is resized.
   ===================================================================== */

// ------------------------- tuning ------------------------------------
const N = 240;              // liquid resolution (N x N)
const STAGE_SECONDS = 5;    // 5 s of stirring per image
const NPIECE = 34;          // garnish drifting in the liquid
const NSTEAM = 26;          // steam wisps
const NDROP = 96;           // splashes + confetti
const NDUST = 90;           // dust motes in the air
const STIR_TURNS = 0.92;    // fraction of a clockwise turn to start
const POT_FRACTION = 0.40;  // pot radius / min(width, height)
const SWAY_AMP = 0.50;      // whole-pot sway (rad)
const SWAY_FREQ = 0.30;
const SHEAR_AMP = 0.85;     // differential swirl (rad)
const SHEAR_FREQ = 0.55;
const RIPPLE_BASE = 1.8;    // liquid ripples (px)
const RIPPLE_SWIRL = 4.2;
const HIN = 900;            // crisp texture used when the pot settles

// ------------------------- assets ------------------------------------
let ready = false;
let loadError = false;
let cyberImg = null, faceImg = null, starryImg = null, eggImg = null;
let texA, texB, texC;       // stage textures, N x N packed 0xRRGGBB
let inPot;                  // 1 inside the pot circle
let buf;                    // what gets drawn each frame
let liquidCanvas, liquidCtx, liquidData;
let hiStarry, hiFace;       // crisp canvases used when the pot settles
let th;                     // dissolve threshold field

// ------------------------- garnish -----------------------------------
const ir = new Float32Array(NPIECE);   // radius inside the pot, 0 = middle
const ia = new Float32Array(NPIECE);   // angle
const isz = new Float32Array(NPIECE);  // size
const isp = new Float32Array(NPIECE);  // spin
const ityp = new Int32Array(NPIECE);   // 0 herb, 1 chilli, 2 peppercorn, 3 garlic

// ------------------------- steam -------------------------------------
const stx = new Float32Array(NSTEAM), sty = new Float32Array(NSTEAM);
const stv = new Float32Array(NSTEAM), stl = new Float32Array(NSTEAM), sts = new Float32Array(NSTEAM);

// ------------------------- splashes / confetti ------------------------
const dx0 = new Float32Array(NDROP), dy0 = new Float32Array(NDROP);
const dvx = new Float32Array(NDROP), dvy = new Float32Array(NDROP);
const dlf = new Float32Array(NDROP), dsz = new Float32Array(NDROP);
const dty = new Int32Array(NDROP);     // 0 broth, 1 herb, 2 chilli

// ------------------------- ambient -----------------------------------
const ux0 = new Float32Array(NDUST), uy0 = new Float32Array(NDUST), uph = new Float32Array(NDUST);

let shake = 0, shakeX = 0, shakeY = 0;
let callout = "";
let calloutT = 99;
let stirs = 0;              // full turns of liquid, shown in the HUD
let spinAcc = 0;

let toast = "";             // little confirmation line (S = photo saved)
let toastT = 99;
let photoCount = 0;

// ------------------------- the nuke / the set -------------------------
const NCHUNK = 150;
const ckx = new Float32Array(NCHUNK), cky = new Float32Array(NCHUNK);
const ckvx = new Float32Array(NCHUNK), ckvy = new Float32Array(NCHUNK);
const ckr = new Float32Array(NCHUNK), ckrot = new Float32Array(NCHUNK), ckspin = new Float32Array(NCHUNK);
let nukeOn = false, nukeBurst = false;
let nukeT = 0;

// ------------------------- pot geometry ------------------------------
let potCX = 0, potCY = 0, potR = 100;

// ------------------------- state -------------------------------------
let stage = 0;              // 0 idle, 1 -> face, 2 -> plate, 3 settled
let stageT = 0;
let fromTex, toTex;
let sameTex = false;
let swirl = 0;              // stirring strength
let stirEnergy = 0;         // extra energy from the cursor
let t = 0, dt = 0.016;
let lastMillis = 0;

// stir tracking
let stirAngle = 0, lastA = 0, prevMX = 0, prevMY = 0;
let hasA = false;
let stirDir = 1;
let stirIdle = 0;

// held keys / buttons
let keyW = false, keyA = false, keyD = false;
let btnW = false, btnA = false, btnD = false;
let holdW = false, holdA = false, holdD = false;
let stirSpeed = 1;          // A slows the liquid, D winds it up

// pointer (mouse, or the first finger that is not on a button)
let ptrX = 0, ptrY = 0, ptrActive = false;
let usingTouch = false;
let isTouchDevice = false;

// bubbles
const NP = 44;
const bx = new Float32Array(NP), by = new Float32Array(NP);
const bsz = new Float32Array(NP), bph = new Float32Array(NP);

let flash = 0;

// konami code
const KONAMI = [38, 38, 40, 40, 37, 39, 37, 39, 66, 65]; // up up down down left right left right B A
let konamiPos = 0;
let konamiOn = false;

// =====================================================================

function setup() {
  pixelDensity(Math.min(2, window.devicePixelRatio || 1));
  const cnv = createCanvas(windowWidth, windowHeight);
  cnv.style("touch-action", "none"); // no page scrolling / zooming while stirring
  textFont("Arial");

  isTouchDevice = ("ontouchstart" in window) || (navigator.maxTouchPoints > 0);
  if (!isTouchDevice) noCursor();

  buildMask();
  loadAssets();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

// ---- pictures: embedded base64 if present, otherwise image files ----
function embeddedSrc(arr, fileName) {
  if (arr && arr.length > 0) {
    return "data:image/jpeg;base64," + arr.map((s) => s.trim()).join("");
  }
  return fileName;
}

function loadImg(src) {
  return new Promise((resolve) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = src;
  });
}

async function loadAssets() {
  const res = await Promise.all([
    loadImg(embeddedSrc(CYBER_JPG, "cyberpunk.jpg")),
    loadImg(embeddedSrc(FACE_JPG, "face.jpg")),
    loadImg(embeddedSrc(DISH_JPG, "starry.jpg")),
    loadImg(embeddedSrc(EGG_JPG, "easteregg.jpg"))
  ]);
  cyberImg = res[0];
  faceImg = res[1];
  starryImg = res[2];
  eggImg = res[3]; // optional: only the easter egg needs it

  if (!cyberImg || !faceImg || !starryImg) {
    loadError = true;
    return;
  }

  texA = potTexture(cyberImg);
  texB = potTexture(faceImg);
  texC = potTexture(starryImg);
  buildThreshold();

  buf = new Int32Array(N * N);
  buf.set(texA);
  fromTex = texA;
  toTex = texA;
  sameTex = true;

  liquidCanvas = document.createElement("canvas");
  liquidCanvas.width = N;
  liquidCanvas.height = N;
  liquidCtx = liquidCanvas.getContext("2d");
  liquidData = liquidCtx.createImageData(N, N);

  hiStarry = cropToCanvas(starryImg, HIN, true);
  hiFace = cropToCanvas(faceImg, HIN, true);

  initParticles();

  lastMillis = millis();
  ready = true;
}

function draw() {
  const now = millis();
  dt = Math.min(0.05, (now - lastMillis) / 1000);
  lastMillis = now;
  t += dt;

  if (!ready) {
    drawLoading();
    return;
  }

  if (konamiOn) { // the whole screen belongs to the sandwich now
    drawEgg();
    return;
  }

  potR = Math.min(width, height) * POT_FRACTION;
  potCX = width * 0.5;
  potCY = height * 0.52;

  updatePointer();

  if (nukeOn) { // the world stops pretending for a while
    updateNuke();
    renderScene();
    drawNuke();
    return;
  }

  updateInput();
  updateStages();
  mixLiquid();
  updateParticles();
  renderScene();
}

function drawLoading() {
  background(12, 12, 15);
  noStroke();
  fill(255, 236, 205, 200);
  textAlign(CENTER, CENTER);
  textSize(Math.max(12, Math.min(width, height) * 0.03));
  if (loadError) {
    text("Could not load the pictures.\n\nPaste the four base64 arrays into the EMBEDDED IMAGES\nsection at the bottom of the sketch file, or add\ncyberpunk.jpg, face.jpg, starry.jpg and easteregg.jpg\nnext to the sketch.",
         width / 2, height / 2);
  } else {
    text("heating the pot...", width / 2, height / 2);
  }
}

// =====================================================================
//  EASTER EGG: up up down down left right left right B A
// =====================================================================

function drawEgg() {
  background(0);
  if (!eggImg) return;
  // fit the whole picture on screen (no cropping); black letterbox fills the rest
  const iw = eggImg.naturalWidth, ih = eggImg.naturalHeight;
  const s = Math.min(width / iw, height / ih);
  drawingContext.drawImage(eggImg, (width - iw * s) / 2, (height - ih * s) / 2, iw * s, ih * s);
}

// =====================================================================
//  TOUCH BUTTONS (stand-ins for W / A / D / R / S on touch screens)
// =====================================================================

const BTN_LABELS = ["SLOW", "STIR", "FAST", "NEW POT", "SAVE"]; // A, W, D, R, S

function showButtons() {
  return isTouchDevice || usingTouch;
}

function buttonRects() {
  const m = Math.min(width, height);
  const bh = constrain(m * 0.085, 34, 52);
  const gap = 8;
  const rects = [];
  if (height > width) {                       // portrait: a row under the pot
    const bw = Math.min(84, (width - 24 - gap * 4) / 5);
    const total = bw * 5 + gap * 4;
    const x0 = (width - total) / 2;
    const y0 = height - 102 - bh;
    for (let i = 0; i < 5; i++) rects.push({ x: x0 + i * (bw + gap), y: y0, w: bw, h: bh });
  } else {                                    // landscape: a stack on the right
    const bw = 88;
    const x0 = width - bw - 12;
    const y0 = height * 0.20;
    for (let i = 0; i < 5; i++) rects.push({ x: x0, y: y0 + i * (bh + gap), w: bw, h: bh });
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
    const down = (i === 0 && holdA) || (i === 1 && holdW) || (i === 2 && holdD);
    fill(255, 236, 205, down ? 70 : 22);
    stroke(255, 236, 205, down ? 200 : 70);
    strokeWeight(1.2);
    rect(r.x, r.y, r.w, r.h, 8);
    noStroke();
    fill(255, 240, 205, down ? 255 : 190);
    textSize(Math.max(9, r.h * 0.27));
    text(BTN_LABELS[i], r.x + r.w / 2, r.y + r.h / 2);
  }
}

// =====================================================================
//  POINTER + INPUT: clockwise stir
// =====================================================================

function updatePointer() {
  btnW = false;
  btnA = false;
  btnD = false;
  ptrActive = false;

  if (touches.length > 0) {
    for (let i = 0; i < touches.length; i++) {
      const tc = touches[i];
      const b = btnAt(tc.x, tc.y);
      if (b === 0) btnA = true;
      else if (b === 1) btnW = true;
      else if (b === 2) btnD = true;
      else if (b < 0 && !ptrActive) {
        ptrX = tc.x;
        ptrY = tc.y;
        ptrActive = true;
      }
    }
  } else if (!usingTouch) {
    ptrX = mouseX;
    ptrY = mouseY;
    ptrActive = true;
  }

  holdW = keyW || btnW;
  holdA = keyA || btnA;
  holdD = keyD || btnD;
}

function updateInput() {
  let movedNow = false;
  if (ptrActive) {
    const mdx = ptrX - prevMX;
    const mdy = ptrY - prevMY;
    movedNow = Math.sqrt(mdx * mdx + mdy * mdy) > 0.6;
    prevMX = ptrX;
    prevMY = ptrY;
  }

  const dx = ptrX - potCX;
  const dy = ptrY - potCY;
  const d = Math.sqrt(dx * dx + dy * dy);
  const inside = ptrActive && d < potR * 1.05;

  if (stage === 0) {
    stirIdle = movedNow ? 0 : stirIdle + dt;

    if (inside) {
      const a = Math.atan2(dy, dx);
      if (hasA) {
        let da = a - lastA;
        while (da > Math.PI) da -= TWO_PI;
        while (da < -Math.PI) da += TWO_PI;
        if (Math.abs(da) < 0.5) { // ignore pointer jumps
          stirAngle += da;
          if (Math.abs(da) > 0.003) stirDir = da > 0 ? 1 : -1;
        }
      }
      lastA = a;
      hasA = true;
    } else {
      hasA = false;
    }

    if (holdW) { // holding W / STIR winds the ring up
      stirAngle += TWO_PI * STIR_TURNS / 1.2 * dt;
      stirIdle = 0;
      stirDir = 1;
    }

    if (stirIdle > 0.8) stirAngle *= 0.985; // a forgotten half-turn drains
    if (Math.abs(stirAngle) < 0.02) stirAngle = 0;

    if (stirAngle >= TWO_PI * STIR_TURNS) startStir();
  } else {
    hasA = false;
    stirEnergy = lerp(stirEnergy, movedNow && inside ? 1 : 0, 0.09);
  }
}

function startStir() {
  stage = 1;
  stageT = 0;
  fromTex = texA;
  toTex = texB;
  sameTex = false;
  swirl = 0;
  flash = 0.8;
  stirAngle = 0;
  shake = 1;
  callout = "H E A T   I T   U P";
  calloutT = 0;
  for (let i = 0; i < NP; i++) respawnBubble(i, true);
}

// =====================================================================
//  STAGES
// =====================================================================

function updateStages() {
  if (stage >= 1 && stage <= 3) {
    stageT += dt;

    if (stage < 3 && stageT >= STAGE_SECONDS) {
      stageT -= STAGE_SECONDS;
      if (stage === 1) {
        stage = 2; // Gordon has surfaced, keep mixing
        fromTex = texB;
        toTex = texC;
        sameTex = false;
        flash = 0.45;
        shake = 0.8;
        callout = "W H A T   A R E   Y O U ?";
        calloutT = 0;
      } else {
        stage = 3; // the plate arrives, stirring stops
        fromTex = texC;
        toTex = texC;
        sameTex = true;
        flash = 0.7;
        shake = 1.1;
        callout = "D I N N E R   I S   S E R V E D";
        calloutT = 0;
        for (let i = 0; i < 30; i++) { // herb + chilli confetti pop
          spawnDrop(potCX + random(-potR, potR) * 0.45,
                    potCY + random(-potR * 0.25, potR * 0.25),
                    random(200, 340), 1 + (i % 2));
        }
      }
    }
  }

  const speedTarget = holdA ? 0.35 : (holdD ? 1.9 : 1);
  stirSpeed = lerp(stirSpeed, speedTarget, 0.05);

  const want = (stage === 1 || stage === 2) ? (1 + 0.35 * stirEnergy) * stirSpeed : 0;
  swirl = lerp(swirl, want, stage === 3 ? 0.05 : 0.035);
  if (swirl < 0.002) swirl = 0;

  spinAcc += swirl * dt * 0.62; // one "stir" per full turn or so
  stirs = Math.floor(spinAcc);
}

// =====================================================================
//  THE LIQUID
// =====================================================================
//  Analytic stirred-liquid warp:
//    - differential rotation (middle of the pot turns faster than the rim)
//    - a slow whole-pot sway so it never winds the image into a spiral
//    - travelling ripples for the paint-on-water surface
//    - a noise dissolve between the current and the next stage image

function mixLiquid() {
  if (stage === 0) return;

  const settle = (stage === 3) ? Math.max(0, 1 - stageT / 2.6) : 1;
  const blendP = (stage === 3) ? 1 : constrain(stageT / STAGE_SECONDS, 0, 1);
  const rippleFall = 1 - 0.5 * blendP * blendP; // legible at each reveal

  const WA = (RIPPLE_BASE + RIPPLE_SWIRL * swirl) * settle * rippleFall;
  const rig = SWAY_AMP * Math.sin(t * SWAY_FREQ) * settle;
  const shr = SHEAR_AMP * Math.sin(t * SHEAR_FREQ) * swirl * settle;

  const cx = N * 0.5, cy = N * 0.5, R = N * 0.5;
  let i = 0;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++, i++) {
      if (inPot[i] === 0) continue; // outside the pot is never shown

      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const rn = Math.min(1, Math.sqrt(dx * dx + dy * dy) / R);

      // faster in the middle than at the rim, exactly like a stirred pot
      const inner = 1 - rn * rn * (3 - 2 * rn);
      const theta = rig + shr * (inner - 0.5) * 2;
      const ca = Math.cos(theta), sa = Math.sin(theta);
      const ux = dx * ca - dy * sa;
      const uy = dx * sa + dy * ca;

      const w1 = WA * Math.sin(uy * 0.105 + t * 0.85 + rn * 2.0);
      const w2 = WA * Math.cos(ux * 0.093 - t * 0.70 + rn * 1.4);
      const w3 = 0.6 * WA * Math.sin((ux + uy) * 0.052 + t * 0.45);

      const qx = cx + ux + w1 + w3 - 0.5;
      const qy = cy + uy + w2 + w3 - 0.5;

      const cA = sampleRGB(fromTex, qx, qy);
      const cB = sameTex ? cA : sampleRGB(toTex, qx, qy);

      let b = blendP * 1.15 - th[i] * 0.15;
      if (b < 0) b = 0; else if (b > 1) b = 1;
      if (b <= 0) {
        buf[i] = cA;
      } else if (b >= 1) {
        buf[i] = cB;
      } else {
        const r = (((cA >> 16) & 255) + (((cB >> 16) & 255) - ((cA >> 16) & 255)) * b + 0.5) | 0;
        const g = (((cA >> 8) & 255) + (((cB >> 8) & 255) - ((cA >> 8) & 255)) * b + 0.5) | 0;
        const bl = ((cA & 255) + ((cB & 255) - (cA & 255)) * b + 0.5) | 0;
        buf[i] = (r << 16) | (g << 8) | bl;
      }
    }
  }

  updateBubbles();
}

function sampleRGB(src, fx, fy) {
  let x0 = fx | 0, y0 = fy | 0;
  if (x0 < 0) { x0 = 0; fx = 0; } else if (x0 > N - 2) { x0 = N - 2; fx = N - 2; }
  if (y0 < 0) { y0 = 0; fy = 0; } else if (y0 > N - 2) { y0 = N - 2; fy = N - 2; }
  const tx = fx - x0, ty = fy - y0;
  const w00 = (1 - tx) * (1 - ty);
  const w10 = tx * (1 - ty);
  const w01 = (1 - tx) * ty;
  const w11 = tx * ty;
  const i00 = y0 * N + x0;
  const c00 = src[i00], c10 = src[i00 + 1], c01 = src[i00 + N], c11 = src[i00 + N + 1];
  const r = (((c00 >> 16) & 255) * w00 + ((c10 >> 16) & 255) * w10
           + ((c01 >> 16) & 255) * w01 + ((c11 >> 16) & 255) * w11 + 0.5) | 0;
  const g = (((c00 >> 8) & 255) * w00 + ((c10 >> 8) & 255) * w10
           + ((c01 >> 8) & 255) * w01 + ((c11 >> 8) & 255) * w11 + 0.5) | 0;
  const b = ((c00 & 255) * w00 + (c10 & 255) * w10
           + (c01 & 255) * w01 + (c11 & 255) * w11 + 0.5) | 0;
  return (r << 16) | (g << 8) | b;
}

// =====================================================================
//  TEXTURES
// =====================================================================

function buildMask() {
  inPot = new Uint8Array(N * N);
  const R = N * 0.5;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const dx = x + 0.5 - R, dy = y + 0.5 - R;
      inPot[y * N + x] = (dx * dx + dy * dy <= R * R - 2) ? 1 : 0;
    }
  }
}

function buildThreshold() {
  th = new Float32Array(N * N);
  for (let i = 0; i < th.length; i++) th[i] = Math.random();
  const tmp = new Float32Array(N * N);
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        let s = 0;
        let n = 0;
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const xx = constrain(x + dx, 0, N - 1);
            const yy = constrain(y + dy, 0, N - 1);
            s += th[yy * N + xx];
            n++;
          }
        }
        tmp[y * N + x] = s / n;
      }
    }
    th.set(tmp);
  }
}

// centre-cropped square copy of img, n x n (optionally clipped to a circle)
function cropToCanvas(img, n, circle) {
  const c = document.createElement("canvas");
  c.width = n;
  c.height = n;
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const side = Math.min(iw, ih);
  const ox = (iw - side) / 2;
  const oy = (ih - side) / 2;
  if (circle) {
    g.beginPath();
    g.arc(n / 2, n / 2, n / 2 - 0.5, 0, Math.PI * 2);
    g.clip();
  }
  g.drawImage(img, ox, oy, side, side, 0, 0, n, n);
  return c;
}

// square texture the liquid samples from (content fills the pot)
function potTexture(img) {
  const c = cropToCanvas(img, N, false);
  const d = c.getContext("2d").getImageData(0, 0, N, N).data;
  const out = new Int32Array(N * N);
  for (let i = 0; i < N * N; i++) {
    out[i] = (d[i * 4] << 16) | (d[i * 4 + 1] << 8) | d[i * 4 + 2];
  }
  return out;
}

// How sharp the crisp face overlay is: it pulls up out of the swirling
// liquid near the end of stage 1, holds through the handover, then fades
// back into the mix at the start of stage 2.
function faceReveal() {
  if (stage === 1) return constrain((stageT - (STAGE_SECONDS - 1.5)) / 0.7, 0, 1);
  if (stage === 2) return 1 - constrain((stageT - 0.42) / 0.8, 0, 1);
  return 0;
}

function uploadTexture() {
  const d = liquidData.data;
  for (let i = 0, o = 0; i < N * N; i++, o += 4) {
    if (inPot[i] === 0) {
      d[o + 3] = 0;
    } else {
      const c = buf[i];
      d[o] = (c >> 16) & 255;
      d[o + 1] = (c >> 8) & 255;
      d[o + 2] = c & 255;
      d[o + 3] = 255;
    }
  }
  liquidCtx.putImageData(liquidData, 0, 0);
}

// draws a prepared canvas over the pot with the given opacity
function drawOverPot(cnv, alpha) {
  const ctx = drawingContext;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(cnv, potCX - potR, potCY - potR, potR * 2, potR * 2);
  ctx.restore();
}

// =====================================================================
//  SCENE
// =====================================================================

function renderScene() {
  background(12, 12, 15);

  noStroke();
  for (let i = 5; i >= 1; i--) {
    fill(36, 32, 38, 16);
    const p = potR * (2.6 + i * 0.18);
    ellipse(potCX, potCY, p, p);
  }

  // ambient dust and the heat blooming off the pot
  drawDust();
  drawGlow();

  push();
  translate(shakeX, shakeY);

  // handles
  noStroke();
  fill(33, 31, 37);
  ellipse(potCX - potR * 1.04, potCY, potR * 0.44, potR * 0.22);
  ellipse(potCX + potR * 1.04, potCY, potR * 0.44, potR * 0.22);
  fill(18, 17, 21);
  ellipse(potCX - potR * 1.04, potCY, potR * 0.26, potR * 0.11);
  ellipse(potCX + potR * 1.04, potCY, potR * 0.26, potR * 0.11);

  // shadow
  fill(0, 130);
  ellipse(potCX, potCY + potR * 0.07, potR * 2.2, potR * 2.2);

  // liquid
  uploadTexture();
  drawOverPot(liquidCanvas, 1);

  // the stirred image surfaces sharp before it mixes on
  const fr = faceReveal();
  if (fr > 0.01) drawOverPot(hiFace, fr);

  // the liquid levels out into the crisp final plate as the stirring stops
  if (stage === 3 && stageT > 0.7) {
    const a = constrain((stageT - 0.7) / 1.7, 0, 1);
    drawOverPot(hiStarry, a);
  }

  // depth: darken towards the rim
  noFill();
  for (let i = 0; i < 9; i++) {
    stroke(4, 5, 10, 18);
    strokeWeight(potR * 0.045);
    const rr = potR * (2 - i * 0.042);
    ellipse(potCX, potCY, rr, rr);
  }

  drawIngredients();
  drawBubbles();
  drawGlints();
  drawShine();

  // rim
  noFill();
  stroke(58, 55, 62);
  strokeWeight(potR * 0.075);
  ellipse(potCX, potCY, potR * 2.03, potR * 2.03);
  stroke(120, 116, 128, 140);
  strokeWeight(potR * 0.013);
  ellipse(potCX, potCY, potR * 2.07, potR * 2.07);
  stroke(10, 10, 13, 210);
  strokeWeight(potR * 0.022);
  ellipse(potCX, potCY, potR * 1.965, potR * 1.965);

  drawIdleTicks();
  drawSplashes();
  drawSteam();
  drawSpoon();
  drawPointer();

  pop();

  drawCallout();
  drawHud();

  if (flash > 0.002) {
    noStroke();
    fill(255, 240, 205, 90 * flash * flash);
    rect(0, 0, width, height);
    flash *= 0.93;
  }

  drawTouchButtons();
}

function drawGlints() {
  const a = Math.min(1, swirl * 1.3);
  if (a <= 0.01) return;

  blendMode(ADD);
  noStroke();
  for (let i = 0; i < 3; i++) {
    const ang = t * 0.6 * stirDir + i * TWO_PI / 3;
    const gx = potCX + Math.cos(ang) * potR * 0.52;
    const gy = potCY + Math.sin(ang) * potR * 0.52;
    fill(255, 250, 235, 15 * a);
    ellipse(gx, gy, potR * 0.42, potR * 0.42);
  }
  fill(255, 255, 245, 9 * a);
  ellipse(potCX - potR * 0.30, potCY - potR * 0.36, potR * 1.0, potR * 0.55);
  blendMode(BLEND);
}

function updateBubbles() {
  const R = N * 0.5;
  for (let i = 0; i < NP; i++) {
    const dx = bx[i] - R, dy = by[i] - R;
    const rn = Math.sqrt(dx * dx + dy * dy) / R;
    const ang = Math.atan2(dy, dx);
    const sp = 1.4 * swirl * Math.sin(Math.PI * Math.min(rn, 1));
    bx[i] += -Math.sin(ang) * sp * stirDir;
    by[i] += Math.cos(ang) * sp * stirDir;
    bph[i] += 0.08;
    if (rn > 0.93) respawnBubble(i, false);
  }
}

function respawnBubble(i, anywhere) {
  const a = random(TWO_PI);
  const r = random(0.12, anywhere ? 0.85 : 0.6) * N * 0.5;
  bx[i] = N * 0.5 + Math.cos(a) * r;
  by[i] = N * 0.5 + Math.sin(a) * r;
  bsz[i] = random(1.2, 3.4);
  bph[i] = random(TWO_PI);
}

function drawBubbles() {
  const a = Math.min(1, swirl * 1.2);
  if (a <= 0.02) return;
  blendMode(ADD);
  noStroke();
  const sc = (potR * 2) / N;
  for (let i = 0; i < NP; i++) {
    const sx = potCX - potR + bx[i] * sc;
    const sy = potCY - potR + by[i] * sc;
    const tw = 0.55 + 0.45 * Math.sin(bph[i]);
    fill(255, 248, 230, 55 * a * tw);
    ellipse(sx, sy, bsz[i] * 2.2, bsz[i] * 2.2);
  }
  blendMode(BLEND);
}

function drawSpoon() {
  if (swirl < 0.12 || !ptrActive) return;
  const dx = ptrX - potCX, dy = ptrY - potCY;
  if (Math.sqrt(dx * dx + dy * dy) > potR * 1.2) return;

  push();
  translate(ptrX, ptrY);
  rotate(Math.atan2(dy, dx));

  noStroke();
  fill(0, 80);
  rect(8, -6, potR * 0.62, 14, 7);
  ellipse(8, 2, potR * 0.2, potR * 0.17);

  fill(48, 35, 26);
  rect(0, -7, potR * 0.62, 14, 7);
  fill(74, 55, 40);
  rect(0, -6, potR * 0.6, 5, 3);

  fill(76, 57, 42);
  ellipse(0, 0, potR * 0.21, potR * 0.17);
  fill(132, 106, 82);
  ellipse(-potR * 0.02, -potR * 0.018, potR * 0.12, potR * 0.075);
  pop();
}

function drawPointer() {
  if (swirl > 0.12 || !ptrActive) return;
  noFill();
  stroke(255, 245, 230, 150);
  strokeWeight(1.2);
  const r = 7 + 1.5 * Math.sin(t * 2.2);
  ellipse(ptrX, ptrY, r * 2, r * 2);
  stroke(255, 245, 230, 70);
  ellipse(ptrX, ptrY, r * 3.2, r * 3.2);
}

// =====================================================================
//  GARNISH, STEAM, SPLASHES, AMBIENCE
// =====================================================================

function initParticles() {
  for (let i = 0; i < NPIECE; i++) respawnPiece(i);

  for (let i = 0; i < NSTEAM; i++) {
    stl[i] = random(0, 2.4);
    sts[i] = random(0.6, 1.8);
    stv[i] = random(0.10, 0.26);
    stx[i] = random(-0.45, 0.45);
    sty[i] = random(0.02, 1.1);
  }

  for (let i = 0; i < NDROP; i++) {
    dlf[i] = 0;
    dty[i] = 0;
    dsz[i] = 0;
    dx0[i] = 0;
    dy0[i] = 0;
  }

  for (let i = 0; i < NDUST; i++) {
    ux0[i] = random(1);
    uy0[i] = random(1);
    uph[i] = random(TWO_PI);
  }
}

function respawnPiece(i) {
  ir[i] = random(0.08, 0.80);
  ia[i] = random(TWO_PI);
  isz[i] = random(0.6, 1.5);
  isp[i] = random(TWO_PI);
  ityp[i] = Math.floor(random(4));
}

function spawnDrop(x, y, kick, type) {
  for (let i = 0; i < NDROP; i++) {
    if (dlf[i] > 0) continue;
    const a = random(TWO_PI);
    const sp = random(40, 190);
    dx0[i] = x;
    dy0[i] = y;
    dvx[i] = Math.cos(a) * sp;
    dvy[i] = -Math.abs(Math.sin(a)) * sp - kick;
    dlf[i] = type === 0 ? 0.7 : 1.8;
    dsz[i] = type === 0 ? random(2, 5) : random(3, 7);
    dty[i] = type;
    return;
  }
}

function updateParticles() {
  // ---- garnish rides the swirl: flung out when fast, drifts in when calm
  for (let i = 0; i < NPIECE; i++) {
    const outward = swirl * (0.90 - 0.70 * ir[i]);
    const pull = (1 - Math.min(1, swirl)) * -0.16;
    ir[i] = constrain(ir[i] + (outward + pull) * dt, 0.05, 0.90);
    ia[i] += swirl * (1.7 - 1.1 * ir[i]) * dt * stirDir;
    isp[i] += swirl * dt * (2.5 + 3 * (1 - ir[i]));
    if (ir[i] >= 0.895) respawnPiece(i);
  }

  // ---- steam, livelier the harder you stir
  const heat = Math.min(1, swirl * 1.1) + 0.3 * Math.min(1, flash * 1.6);
  for (let i = 0; i < NSTEAM; i++) {
    stl[i] -= dt * (0.7 + 0.6 * heat);
    sty[i] += stv[i] * dt * (0.4 + 1.1 * heat);
    stx[i] += Math.sin(t * 1.1 + i * 1.7) * 0.18 * dt;
    if (stl[i] <= 0 || sty[i] > 1.5) {
      stl[i] = random(1.6, 2.8);
      sty[i] = random(0.02, 0.16);
      stx[i] = random(-0.45, 0.45);
      sts[i] = random(0.6, 1.8);
      stv[i] = random(0.10, 0.26);
    }
  }

  // ---- broth flicking off the spoon where the pointer is stirring
  if (ptrActive) {
    const rate = 120 * swirl * (0.35 + stirEnergy);
    const bursts = Math.floor(Math.min(3, rate * dt + random(0.7)));
    for (let b = 0; b < bursts; b++) {
      if (random(1) < 0.75) {
        spawnDrop(ptrX + random(-potR * 0.06, potR * 0.06),
                  ptrY + random(-potR * 0.06, potR * 0.06), 60, 0);
      }
    }
  }

  // ---- a curtain of droplets over the rim at full tilt
  if (swirl > 0.55) {
    for (let b = 0; b < 2; b++) {
      if (random(1) < swirl * dt * 26) {
        const a = random(TWO_PI);
        spawnDrop(potCX + Math.cos(a) * potR * 0.94,
                  potCY + Math.sin(a) * potR * 0.94, 20, 0);
      }
    }
  }

  for (let i = 0; i < NDROP; i++) {
    if (dlf[i] <= 0) continue;
    dlf[i] -= dt;
    dvy[i] += 1400 * dt;
    dx0[i] += dvx[i] * dt;
    dy0[i] += dvy[i] * dt;
  }

  shake *= 0.86;
  shakeX = random(-1, 1) * shake * 9;
  shakeY = random(-1, 1) * shake * 9;
  calloutT += dt;
  toastT += dt;
}

// ---- dust in the air -------------------------------------------------
function drawDust() {
  noStroke();
  for (let i = 0; i < NDUST; i++) {
    const a = 14 + 24 * (0.5 + 0.5 * Math.sin(t * 0.9 + uph[i]));
    fill(255, 240, 220, a);
    ellipse(ux0[i] * width, uy0[i] * height, 2.2, 2.2);
  }
}

// ---- heat glowing out from under the pot ------------------------------
function drawGlow() {
  const heat = Math.min(1, swirl * 0.9) + 0.35 * Math.min(1, flash);
  if (heat < 0.01) return;
  blendMode(ADD);
  noStroke();
  for (let i = 0; i < 6; i++) {
    fill(255, 120 + i * 12, 45, 5 * heat);
    const rr = potR * (2.1 + i * 0.34) * (1 + 0.02 * Math.sin(t * 1.4 + i));
    ellipse(potCX, potCY + potR * 0.10, rr, rr);
  }
  blendMode(BLEND);
}

// ---- garnish inside the liquid ---------------------------------------
function drawIngredients() {
  for (let i = 0; i < NPIECE; i++) {
    const rr = ir[i] * potR;
    const ang = ia[i];
    const s = isz[i] * potR * 0.012;

    push();
    translate(potCX + Math.cos(ang) * rr, potCY + Math.sin(ang) * rr);
    rotate(ang + isp[i]);
    noStroke();

    if (ityp[i] === 0) { // herb leaf
      fill(112, 186, 92, 225);
      ellipse(0, 0, s * 2.6, s * 1.0);
      fill(190, 235, 150, 110);
      ellipse(-s * 0.3, -s * 0.12, s * 1.3, s * 0.34);
    } else if (ityp[i] === 1) { // chilli flake
      fill(220, 68, 44, 235);
      triangle(-s, -s * 0.55, s * 1.1, 0, -s * 0.4, s * 0.75);
    } else if (ityp[i] === 2) { // peppercorn
      fill(38, 32, 30, 240);
      ellipse(0, 0, s * 1.4, s * 1.15);
      fill(130, 120, 110, 90);
      ellipse(-s * 0.25, -s * 0.22, s * 0.55, s * 0.42);
    } else { // garlic chip
      fill(250, 236, 200, 235);
      rect(-s, -s * 0.55, s * 2.1, s * 1.1, s * 0.35);
    }

    pop();
  }
}

// ---- splashes and confetti -------------------------------------------
function drawSplashes() {
  noStroke();
  for (let i = 0; i < NDROP; i++) {
    if (dlf[i] <= 0) continue;
    const a = constrain(dlf[i] / (dty[i] === 0 ? 0.7 : 1.8), 0, 1);
    if (dty[i] === 0) {
      fill(255, 208, 132, 200 * a);
    } else if (dty[i] === 1) {
      fill(126, 198, 96, 225 * a);
    } else {
      fill(226, 84, 56, 225 * a);
    }
    ellipse(dx0[i], dy0[i], dsz[i], dsz[i]);
  }
}

// ---- steam ----------------------------------------------------------
function drawSteam() {
  blendMode(ADD);
  noFill();
  for (let i = 0; i < NSTEAM; i++) {
    const a = constrain(stl[i] / 2.4, 0, 1);
    if (a <= 0.01) continue;
    const x = potCX + stx[i] * potR;
    const y = potCY - sty[i] * potR;
    stroke(255, 244, 228, 24 * a);
    strokeWeight(potR * 0.028 * sts[i]);
    beginShape();
    for (let k = 0; k <= 4; k++) {
      const yy = y - k * potR * 0.11;
      const xx = x + Math.sin(t * 1.2 + i * 1.7 + k * 0.7) * potR * 0.035 * k;
      curveVertex(xx, yy);
    }
    endShape();
  }
  blendMode(BLEND);
}

// ---- tick marks around the rim while the pot is still -----------------
function drawIdleTicks() {
  if (stage !== 0) return;
  stroke(255, 236, 200, 55);
  strokeWeight(1);
  for (let i = 0; i < 12; i++) {
    const a = -HALF_PI + i * TWO_PI / 12;
    const r0 = potR * 1.09;
    const r1 = potR * (i % 3 === 0 ? 1.15 : 1.12);
    line(potCX + Math.cos(a) * r0, potCY + Math.sin(a) * r0,
         potCX + Math.cos(a) * r1, potCY + Math.sin(a) * r1);
  }
}

// ---- a sweep of light over the plate once it settles ------------------
function drawShine() {
  if (stage !== 3) return;
  const p = constrain((stageT - 0.4) / 1.8, 0, 1);
  if (p <= 0 || p >= 1) return;
  noFill();
  strokeWeight(potR * 0.20);
  stroke(255, 252, 240, 66 * Math.sin(p * Math.PI));
  const a0 = HALF_PI + p * Math.PI;
  arc(potCX, potCY, potR * 1.9, potR * 1.9, a0, a0 + 0.55, OPEN);
}

// ---- the shouty chef line that lands with each reveal -----------------
function drawCallout() {
  if (calloutT > 2.4 || callout.length === 0) return;
  const inn = constrain(calloutT / 0.16, 0, 1);
  const out = constrain((2.4 - calloutT) / 0.55, 0, 1);
  const a = Math.min(inn, out);

  push();
  translate(width * 0.5, potCY - potR * 1.24);
  scale(1 + 0.24 * (1 - inn) * (1 - inn));
  rotate(-0.035 + 0.02 * Math.sin(calloutT * 6));
  noStroke();
  textAlign(CENTER, CENTER);
  textSize(Math.max(16, Math.min(width, height * 1.6) * 0.021));
  fill(0, 0, 0, 120 * a);
  text(callout, 3, 3);
  fill(255, 236, 200, 235 * a);
  text(callout, 0, 0);
  pop();
}

// =====================================================================
//  N: THE BOMB, THE BANG, AND THE WALL AT THE EDGE OF THE WORLD
//    0.00 - 0.78  something whistles down towards the pot
//    0.78 - 3.60  white light, fireball, shockwave, a lot of debris
//    3.60 - 10.8  the smoke lifts and the sky turns out to be painted
//                 plywood: seams, rigging, a lamp, a door, a timecode
// =====================================================================

function startNuke() {
  nukeOn = true;
  nukeBurst = false;
  nukeT = 0;
  shake = 0;
  callout = "";
  calloutT = 99;
  for (let i = 0; i < NCHUNK; i++) ckSpawn(i, false);
}

function ckSpawn(i, burst) {
  const a = random(TWO_PI);
  const r = burst ? random(0, potR * 0.55) : 0;
  ckx[i] = potCX + Math.cos(a) * r;
  cky[i] = potCY + Math.sin(a) * r;
  const sp = burst ? random(140, 950) : 0;
  ckvx[i] = Math.cos(a) * sp;
  ckvy[i] = Math.sin(a) * sp - random(120, 520);
  ckr[i] = random(3, 17);
  ckrot[i] = random(TWO_PI);
  ckspin[i] = random(-8, 8);
}

function updateNuke() {
  nukeT += dt;

  if (!nukeBurst && nukeT >= 0.78) {
    nukeBurst = true;
    shake = 2.6;
    for (let i = 0; i < NCHUNK; i++) ckSpawn(i, true);
  }

  if (nukeBurst) {
    for (let i = 0; i < NCHUNK; i++) {
      ckvy[i] += 1500 * dt;
      ckvx[i] *= 0.994;
      ckx[i] += ckvx[i] * dt;
      cky[i] += ckvy[i] * dt;
      ckrot[i] += ckspin[i] * dt;
    }
  }

  shake *= 0.90;
  shakeX = random(-1, 1) * shake * 10;
  shakeY = random(-1, 1) * shake * 10;

  if (nukeT > 10.8) { // ...and the simulation quietly reloads
    nukeOn = false;
    nukeBurst = false;
    shake = 0;
    toast = "world restored   \u00b7   nothing happened";
    toastT = 0;
  }
}

function drawNuke() {
  const T = nukeT;

  // ---------- the bomb ----------
  if (T < 0.86) {
    const p = constrain(T / 0.78, 0, 1);
    const bombY = lerp(-height * 0.40, potCY - potR * 0.18, p * p);
    const bombX = potCX + Math.sin(T * 3) * 7;

    push();
    translate(bombX, bombY);
    rotate(0.10 + Math.sin(T * 2) * 0.02);
    noStroke();
    fill(30, 28, 33);
    ellipse(0, 0, 26, 72);
    fill(56, 52, 60);
    rect(-13, -8, 26, 7);
    rect(-13, 18, 26, 5);
    fill(46, 42, 48);
    triangle(-13, 30, 13, 30, 0, 50);
    fill(255, 176, 70, 200);
    ellipse(0, 26, 8, 8);
    pop();

    noFill();
    stroke(255, 92, 70, 150);
    strokeWeight(1.4);
    ellipse(potCX, potCY, potR * 0.85, potR * 0.85);
    line(potCX - 26, potCY, potCX + 26, potCY);
    line(potCX, potCY - 26, potCX, potCY + 26);
  }

  // ---------- the bang ----------
  if (T >= 0.78 && T < 4.2) {
    const e = T - 0.78;
    const fade = constrain(1.6 - e * 0.32, 0, 1);

    push();
    translate(shakeX * 0.5, shakeY * 0.5);

    // fireball
    blendMode(ADD);
    noStroke();
    const rad = Math.min(potR * 4.6, 60 + e * 2000);
    for (let i = 0; i < 7; i++) {
      const rr = rad * (1 - i * 0.115);
      fill(255, 110 + i * 20, 40, 26 * fade);
      ellipse(potCX + Math.sin(t * 2 + i) * rad * 0.04,
              potCY - rad * 0.28 + Math.cos(t * 1.7 + i) * rad * 0.02, rr, rr);
    }
    blendMode(BLEND);

    // mushroom stem + rolling cap
    noStroke();
    fill(70, 62, 56, 210 * fade);
    rect(potCX - rad * 0.13, potCY - rad * 0.9, rad * 0.26, rad * 1.1);
    for (let i = 0; i < 5; i++) {
      const rr = rad * (0.9 - i * 0.13);
      fill(58 + i * 10, 52 + i * 8, 48 + i * 8, 170 * fade);
      ellipse(potCX + Math.sin(t * 0.9 + i * 1.3) * rad * 0.06,
              potCY - rad * (0.95 + i * 0.05), rr, rr * 0.72);
    }

    // shockwave
    noFill();
    stroke(255, 246, 224, 190 * Math.max(0, 1 - e * 0.42));
    strokeWeight(3);
    const sr = 40 + e * 1500;
    ellipse(potCX, potCY + potR * 0.12, sr, sr * 0.72);
    stroke(255, 220, 160, 90 * Math.max(0, 1 - e * 0.5));
    strokeWeight(8);
    ellipse(potCX, potCY + potR * 0.12, sr * 1.25, sr * 0.9);

    // debris: pot shards, liquid, the lot
    noStroke();
    for (let i = 0; i < NCHUNK; i++) {
      if (i % 3 === 0) fill(46, 44, 50, 230 * fade);
      else if (i % 3 === 1) fill(255, 196, 120, 220 * fade);
      else fill(120, 150, 170, 200 * fade);
      push();
      translate(ckx[i], cky[i]);
      rotate(ckrot[i]);
      rect(-ckr[i] * 0.5, -ckr[i] * 0.35, ckr[i], ckr[i] * 0.7);
      pop();
    }

    pop();

    // the white light, right on impact
    const white = e < 0.34 ? 1 : Math.max(0, 1 - (e - 0.34) / 1.15);
    noStroke();
    fill(255, 250, 240, 242 * white);
    rect(0, 0, width, height);
  }

  // ---------- the wall at the edge of the world ----------
  if (T >= 4.2) drawSet(T - 4.2);
}

function drawSet(r) {
  // the wall is behind us all of a sudden
  const skyH = height * 0.70;
  noStroke();
  for (let i = 0; i < 26; i++) {
    const k = i / 25;
    fill(Math.floor(16 + 70 * k), Math.floor(24 + 96 * k), Math.floor(44 + 104 * k));
    rect(-2, skyH * i / 26, width + 4, skyH / 26 + 1);
  }

  // panel seams: the sky is painted in sections
  stroke(0, 0, 0, 110);
  strokeWeight(1);
  for (let i = 1; i <= 5; i++) line(width * i / 6, 0, width * i / 6, skyH);
  for (let i = 1; i <= 3; i++) line(0, skyH * i / 4, width, skyH * i / 4);

  // a couple of seams that are slightly off, and drips of paint
  stroke(0, 0, 0, 60);
  line(width * 0.17, 0, width * 0.19, skyH);
  noStroke();
  fill(255, 255, 255, 12);
  for (let i = 0; i < 40; i++) {
    const x = (i * 137.4) % width;
    const y = skyH * (0.15 + 0.7 * ((i * 61.7) % 100) / 100);
    ellipse(x, y, 2, 2);
  }

  // stencilled studio marks
  push();
  translate(width * 0.72, skyH * 0.40);
  rotate(-0.06);
  textAlign(CENTER, CENTER);
  textSize(Math.max(12, width * 0.013));
  fill(255, 255, 255, 26);
  text("S K Y   \u00b7   P A N E L   4", 0, 0);
  pop();

  // rigging along the top
  noStroke();
  fill(20, 20, 24);
  rect(0, 0, width, height * 0.055);
  stroke(58, 58, 66);
  strokeWeight(2);
  for (let i = 0; i < 14; i++) {
    const x0 = width * i / 13;
    line(x0, 4, x0 + width / 13, height * 0.05);
    line(x0, height * 0.05, x0 + width / 13, 4);
  }
  line(0, height * 0.055, width, height * 0.055);

  // the hanging lamp that lights this little world
  stroke(40, 40, 46);
  strokeWeight(3);
  line(width * 0.16, 0, width * 0.16, height * 0.16);
  noStroke();
  fill(46, 46, 52);
  rect(width * 0.16 - 26, height * 0.16, 52, 16, 5);
  blendMode(ADD);
  fill(255, 244, 210, 16);
  triangle(width * 0.16 - 24, height * 0.17,
           width * 0.16 + 24, height * 0.17,
           width * 0.16 + width * 0.16, height * 0.95);
  blendMode(BLEND);

  // floor boards and the painted horizon
  noStroke();
  fill(28, 26, 26);
  rect(0, skyH, width, height - skyH);
  stroke(0, 0, 0, 130);
  strokeWeight(1);
  for (let i = 0; i < 22; i++) {
    const x = width * (i / 21);
    line(x, skyH, width * 0.5 + (x - width * 0.5) * 2.6, height);
  }
  for (let i = 1; i < 6; i++) {
    const y = skyH + (height - skyH) * (i / 6) * (i / 6);
    line(0, y, width, y);
  }

  // the pot, now obviously a prop, on a visible mark
  noFill();
  stroke(255, 255, 255, 40);
  strokeWeight(2);
  ellipse(potCX, potCY, potR * 2.05, potR * 2.05);
  for (let i = 0; i < 8; i++) {
    const a = i * TWO_PI / 8;
    line(potCX + Math.cos(a) * potR * 0.2, potCY + Math.sin(a) * potR * 0.2,
         potCX + Math.cos(a) * potR * 0.95, potCY + Math.sin(a) * potR * 0.95);
  }
  fill(255, 255, 255, 22);
  noStroke();
  textAlign(CENTER, CENTER);
  textSize(Math.max(11, width * 0.011));
  text("P R O P   1 2   \u00b7   H E R O   P O T", potCX, potCY + potR * 1.28);

  // the door out
  const dw = width * 0.10, dh = height * 0.44;
  const dx = width * 0.80, dy = height * 0.52;
  blendMode(ADD);
  noStroke();
  for (let i = 6; i >= 1; i--) {
    fill(255, 240, 205, 12);
    ellipse(dx, dy, width * (0.02 + i * 0.02), height * (0.05 + i * 0.045));
  }
  blendMode(BLEND);
  noStroke();
  fill(255, 248, 226, 235);
  rect(dx - dw * 0.5, dy - dh * 0.5, dw, dh);
  fill(240, 228, 196, 255);
  rect(dx - dw * 0.5, dy - dh * 0.5, dw * 0.18, dh);

  // captions, typed out
  const lines = [
    "t h e   s k y   i s   a   w a l l",
    "w e   h a v e   b e e n   w a t c h i n g",
    "s e t   4   \u00b7   t a k e   2 , 3 9 1   \u00b7   y o u   a r e   h e r e"
  ];
  const when = [0.5, 2.6, 5.0];
  textAlign(CENTER, BASELINE);
  for (let i = 0; i < 3; i++) {
    if (r < when[i]) continue;
    const shown = constrain((r - when[i]) * 26, 0, lines[i].length);
    const s = lines[i].substring(0, Math.floor(shown));
    textSize(Math.max(12, width * (i === 2 ? 0.011 : 0.013)));
    fill(255, 240, 205, i === 2 ? 140 : 205);
    text(s, width * 0.5, height * (0.30 + i * 0.075));
  }

  // film look: scanlines, vignette, a blinking REC light and a timecode
  noStroke();
  for (let y = 0; y < height; y += 4) {
    fill(0, 0, 0, 16);
    rect(0, y, width, 1);
  }
  for (let i = 0; i < 26; i++) {
    fill(255, 255, 255, 5);
    const x = (i * 211 + t * 60) % width;
    const y = (i * 97 + t * 21) % height;
    ellipse(x, y, 2, 2);
  }

  if (Math.sin(t * 5) > 0) {
    fill(236, 76, 66, 215);
    ellipse(width * 0.055, height * 0.115, 9, 9);
  }
  fill(255, 255, 255, 150);
  textAlign(LEFT, CENTER);
  textSize(Math.max(10, width * 0.010));
  text("R E C   " + nf(Math.floor(r) + 1, 2) + ":" + nf(Math.floor(r * 30) % 30, 2),
       width * 0.075, height * 0.115);

  // how much of the world is left
  const done = constrain(r / 6.4, 0, 1);
  fill(255, 255, 255, 120);
  textAlign(RIGHT, CENTER);
  text("s i m u l a t i o n   \u00b7   " + Math.floor(done * 100) + "%",
       width * 0.945, height * 0.115);
}

// =====================================================================
//  HUD
// =====================================================================

function drawHud() {
  const touchMode = showButtons();
  const base = constrain(Math.min(width, height * 1.6) * 0.0085, 9, 20);

  // ---------- title, top left ----------
  noStroke();
  textAlign(LEFT, BASELINE);
  textSize(base * 1.05);
  fill(255, 236, 205, 145);
  text("A N Y O N E   C A N   C O O K", width * 0.045, height * 0.075);
  stroke(255, 236, 205, 32);
  strokeWeight(1);
  line(width * 0.045, height * 0.089, width * 0.045 + 128, height * 0.089);
  noStroke();

  // ---------- recipe, top right ----------
  const sname = stage === 0 ? "GET READY"
              : stage === 1 ? "STIR IN GORDON"
              : stage === 2 ? "PLATE IT UP"
              : "SERVE";
  textAlign(RIGHT, BASELINE);
  textSize(base * 1.05);
  fill(255, 236, 205, 120);
  text("R E C I P E   \u00b7   " + sname, width * 0.955, height * 0.075);
  stroke(255, 236, 205, 32);
  strokeWeight(1);
  line(width * 0.955 - 128, height * 0.089, width * 0.955, height * 0.089);
  noStroke();

  // ---------- bottom gauges ----------
  const gy = height * 0.905;
  const gw = Math.min(126, width * 0.115);
  const gx = width * 0.045;
  const heat = constrain(map(stirSpeed, 0.35, 1.9, 0, 1), 0, 1);

  textAlign(LEFT, BASELINE);
  textSize(base * 0.9);
  fill(255, 240, 205, 115);
  text("H E A T", gx, gy - 10);
  for (let i = 0; i < 6; i++) {
    const cell = gw / 6;
    const on = heat * 6 - i;
    noStroke();
    fill(255, 255, 255, 24);
    rect(gx + i * cell, gy, cell - 5, 4);
    if (on > 0) {
      const k = constrain(on, 0, 1);
      fill(lerp(120, 255, k), lerp(200, 120, k), lerp(255, 70, k), 235 * Math.min(1, on));
      rect(gx + i * cell, gy, (cell - 5) * Math.min(1, on), 4);
    }
  }

  const mood = holdA ? "s i m m e r i n g"
             : holdD ? "b l a z i n g"
             : (swirl > 0.35 ? "p e r f e c t   h e a t"
                             : "c o l d   p a n");
  textAlign(LEFT, BASELINE);
  fill(255, 214, 160, 120);
  textSize(base * 0.82);
  text(mood, gx, gy + 20);

  // ---------- stirs ----------
  textAlign(RIGHT, BASELINE);
  fill(255, 240, 205, 115);
  textSize(base * 0.9);
  text("S T I R S", width * 0.955, gy - 10);
  textSize(base * 1.35);
  fill(255, 240, 205, 205);
  text(nf(stirs, 2), width * 0.955, gy + 6);

  // ---------- centre: ring / progress / finale ----------
  if (stage === 0) {
    const frac = constrain(stirAngle / (TWO_PI * STIR_TURNS), 0, 1);
    noFill();
    stroke(255, 236, 200, 40);
    strokeWeight(1.5);
    ellipse(potCX, potCY, potR * 2 + 48, potR * 2 + 48);

    if (frac > 0.001) {
      stroke(255, 210, 140, 220);
      strokeWeight(3);
      arc(potCX, potCY, potR * 2 + 48, potR * 2 + 48,
          -HALF_PI, -HALF_PI + TWO_PI * STIR_TURNS * frac, OPEN);
    }

    noStroke();
    textAlign(CENTER, BASELINE);
    fill(255, 236, 205, 190 + 50 * Math.sin(t * 2.4));
    textSize(base * 1.15);
    text(touchMode
           ? "d r a g   c l o c k w i s e   \u00b7   o n e   f u l l   t u r n"
           : "s t i r   c l o c k w i s e   \u00b7   o n e   f u l l   t u r n",
         width / 2, height - 82);
    fill(190, 195, 205, 100);
    textSize(base);
    text(touchMode
           ? "or hold STIR   \u00b7   SLOW / FAST change the heat"
           : "or hold W   \u00b7   A slows   \u00b7   D speeds up   \u00b7   R = new pot",
         width / 2, height - 58);
  } else if (stage < 3) {
    const stageLeft = Math.max(0, STAGE_SECONDS - Math.min(stageT, STAGE_SECONDS));
    const totalP = (stage - 1) * STAGE_SECONDS + Math.min(stageT, STAGE_SECONDS);
    const frac = constrain(totalP / (2 * STAGE_SECONDS), 0, 1);
    const w = Math.min(420, width * (width < height ? 0.7 : 0.42));
    const x0 = width / 2 - w / 2;
    const y0 = height - 64;

    noStroke();
    fill(255, 255, 255, 22);
    rect(x0, y0, w, 2);
    fill(255, 214, 140, 210);
    rect(x0, y0, w * frac, 2);

    fill(255, 255, 255, 55); // halfway tick
    rect(x0 + w / 2, y0 - 4, 1, 10);

    textAlign(LEFT, BASELINE);
    textSize(base);
    fill(225, 225, 235, 150);
    text("S T I R R I N G   \u00b7   " + (stage === 1 ? "GORDON SURFACING" : "PLATING UP"),
         x0, y0 - 12);
    textAlign(RIGHT, BASELINE);
    fill(225, 225, 235, 120);
    text(nf(stageLeft, 0, 1) + " s", x0 + w, y0 - 12);
  } else {
    const a = constrain((stageT - 0.5) / 1.2, 0, 1) * 255;
    textAlign(CENTER, BASELINE);
    fill(255, 240, 205, a);
    textSize(base * 1.45);
    text("T A D A   \u2014   L O O K   A T   T H A T", width / 2, height - 96);
    fill(255, 240, 205, a * 0.62);
    textSize(base);
    text("dinner is served   \u00b7   " + nf(stirs, 2) + " stirs   \u00b7   " +
         (touchMode ? "tap NEW POT" : "press R"),
         width / 2, height - 72);
  }

  // ---------- toast ----------
  if (toastT < 1.8 && toast.length > 0) {
    const ta = Math.min(constrain(toastT / 0.12, 0, 1),
                        constrain((1.8 - toastT) / 0.5, 0, 1));
    textAlign(CENTER, BASELINE);
    textSize(base);
    fill(255, 240, 205, 200 * ta);
    text(toast, width / 2, height - 126);
  }
}

// =====================================================================
//  ACTIONS + INPUT EVENTS
// =====================================================================

function resetPot() {
  stage = 0;
  stageT = 0;
  buf.set(texA);
  fromTex = texA;
  toTex = texA;
  sameTex = true;
  swirl = 0;
  stirEnergy = 0;
  stirAngle = 0;
  hasA = false;
  flash = 0;
  shake = 0;
  spinAcc = 0;
  stirs = 0;
  callout = "";
  calloutT = 99;
  toast = "";
  toastT = 99;
  initParticles();
}

function cancelNuke() {
  nukeOn = false;
  nukeBurst = false;
  shake = 0;
}

function savePhoto() {
  saveCanvas("anyone-can-cook-" + nf(photoCount++, 4), "png"); // freeze-frame
  toast = "photo saved";
  toastT = 0;
}

function handleKey() {
  if (!ready) return;

  if (konamiOn) { // any key puts the soup back
    konamiOn = false;
    konamiPos = 0;
    return;
  }

  const k = (key || "").toLowerCase();

  if (nukeOn) { // mid-explosion, only N and R listen
    if (k === "n") startNuke();
    if (k === "r") cancelNuke();
    return;
  }

  const kc = keyCode;
  if (kc === KONAMI[konamiPos]) {
    konamiPos++;
    if (konamiPos === KONAMI.length) {
      konamiOn = true;
      konamiPos = 0;
    }
  } else {
    konamiPos = (kc === KONAMI[0]) ? 1 : 0;
  }

  if (k === "w") keyW = true;
  if (k === "a") keyA = true;
  if (k === "d") keyD = true;
  if (k === "s") savePhoto();
  if (k === "n") startNuke(); // ...and the world ends
  if (k === "r") resetPot();
}

function keyPressed() {
  handleKey();
  if (keyCode >= 37 && keyCode <= 40) return false; // arrows must not scroll the page
}

function keyReleased() {
  const k = (key || "").toLowerCase();
  if (k === "w") keyW = false;
  if (k === "a") keyA = false;
  if (k === "d") keyD = false;
}

// Mouse. (No "return false" here, so the page can still take keyboard focus.)
// Defining these also stops p5 from calling the touch functions for mouse clicks.
function mousePressed() {
  window.focus();
  if (konamiOn) {
    konamiOn = false;
    konamiPos = 0;
  }
}

function mouseMoved() {
  // a real mouse takes over again (e.g. on touch-screen laptops)
  if (usingTouch && touches.length === 0) usingTouch = false;
}

// Touch. Only real touches count.
function touchStarted(e) {
  if (e && e.type && e.type.indexOf("touch") !== 0) return;
  usingTouch = true;

  if (konamiOn) {
    konamiOn = false;
    konamiPos = 0;
    return false;
  }

  const tc = touches[touches.length - 1];
  if (tc && ready) {
    const b = btnAt(tc.x, tc.y);
    if (b === 3) {            // NEW POT = R
      if (nukeOn) cancelNuke(); else resetPot();
    } else if (b === 4) {     // SAVE = S
      savePhoto();
    }
  }
  return false; // stops page scrolling and the browser's delayed "fake" mouse events
}

function touchMoved() {
  return false;
}

function touchEnded() {
  return false;
}

// ===== EMBEDDED IMAGES =====
// Paste the four arrays from the Processing sketch here.
// In each one change   final String[] NAME = {   to   const NAME = [
// and the closing   };   to   ];     (the quoted base64 lines stay exactly as they are).
// Leave an array empty ( [] ) to load the matching image file instead.
//   CYBER_JPG -> cyberpunk.jpg    FACE_JPG -> face.jpg
//   DISH_JPG  -> starry.jpg       EGG_JPG  -> easteregg.jpg
const CYBER_JPG = ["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"];
const FACE_JPG = ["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"];
const DISH_JPG = ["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"];
const EGG_JPG = ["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",
    "KYUGFRrQyMSXzR3ZdsdpuHjzmFAf/Z"];
// ===== END EMBEDDED IMAGES =====