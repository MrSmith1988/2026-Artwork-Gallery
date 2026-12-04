/**
 * TOGETHER - a person and a cat, growing old   (p5.js version)
 *
 * A whole life in about a minute. Three cats pass through one chair.
 * The last one does not leave before the end - the end is the last one
 * leaving, and time slows down as it comes.
 *
 * INTERACTIVE
 *   move the mouse   they watch the cursor
 *   hold on the cat  pet them - hearts, closed eyes, purring
 *                    (every time you stop to do it is counted)
 *   click the bowl   call them over, if they are not asleep on you
 *   scroll           slow time down or speed it up
 *   space  pause     arrows  scrub a year     r  again     s  save PNG
 *
 * TOUCH: touch and hold on the cat to pet, tap the bowl, and use the
 * on-screen buttons (SLOWER / PAUSE / FASTER / -1 YR / +1 YR / AGAIN).
 * On a phone, landscape gives the biggest picture.
 *
 * Everything is drawn on a fixed 1100x700 stage which is scaled to fit the window.
 */

const W = 1100;
const H = 700;

// Stage placement (updated every frame)
let stageScale = 1, stageX = 0, stageY = 0;

// ---------- story ----------
const LIFE_SPAN = 60;
const START_AGE = 22;
let yearsPerSecond = 1.3;

const CAT_IN = [0.0, 18.5, 39.5];
const CAT_OUT = [17.0, 37.5, 56.5];
const CAT_NAME = ["Pim", "Juno", "Oso"];

let story = 0;
let paused = false, showCaption = true;

// ---------- interaction ----------
let catX = -999, catY = -999, catS = 1;
let catIdx = -1, catPose = 0;
let catHere = false, petting = false;
let petCount = 0;
let petTime = 0, purr = 0, lure = 0, hint = 1;

// pointer in stage coordinates (mouse, or the first finger not on a button)
let ptrX = -999, ptrY = -999, ptrActive = false, ptrDown = false;
let usingTouch = false;
let isTouchDevice = false;
let lastInput = -100000;

// frame timing
let dt = 1 / 60;   // seconds
let kf = 1;        // dt * 60: scales per-frame motion so it is the same at any refresh rate

// ---------- the ledger ----------
// How near you were, measured in years of their lives. Never shown until the end.
const REACH = 160;    // "within reach" - generous, but it has to be on purpose
const END_SPAN = 5.5; // story-years the closing card lasts
let dStory = 0;       // years elapsed this frame
let catYears = [0, 0, 0];
let nearYears = [0, 0, 0];
let petPerCat = [0, 0, 0];
let hearts = [];      // [x, y, vy, life, size]

// ---------- layout ----------
const FLOOR_Y = 520, CHAIR_X = 430, SEAT_Y = 470;
const WIN_L = 650, WIN_R = 910, WIN_T = 95, WIN_B = 315;
const BOWL_X = 235, BOWL_Y = FLOOR_Y + 66;

// ---------- palette ----------
const COAT = ["#F2A75E", "#B9B9C6", "#4F4A58"];
const COAT2 = ["#FFD2A1", "#DCDCE6", "#FBF4EC"];
const COLLAR = ["#7FC7D9", "#F2A0C0", "#F6CF6B"];

// cached p5 colours from hex strings (p5 colours can only be made once p5 is running)
const _kc = {};
function K(h) {
  let c = _kc[h];
  if (!c) {
    c = color(h);
    _kc[h] = c;
  }
  return c;
}

// fill / stroke with a p5 colour AND an alpha (p5's fill(color, alpha) ignores the alpha)
function fillC(c, a) {
  if (a === undefined) fill(c);
  else fill(red(c), green(c), blue(c), a);
}
function strokeC(c, a) {
  if (a === undefined) stroke(c);
  else stroke(red(c), green(c), blue(c), a);
}

const NP = 46;
let px = [], py = [], pvy = [], pph = [];
let vign;

function setup() {
  const cnv = createCanvas(windowWidth, windowHeight);
  cnv.style("touch-action", "none"); // no page scrolling / zooming while petting the cat
  textFont("Arial");
  textSize(13);
  isTouchDevice = ("ontouchstart" in window) || (navigator.maxTouchPoints > 0);

  vign = makeVignette();
  for (let i = 0; i < NP; i++) {
    px[i] = random(WIN_L, WIN_R);
    py[i] = random(WIN_T, WIN_B);
    pvy[i] = random(0.25, 0.8);
    pph[i] = random(TWO_PI);
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

function draw() {
  dt = Math.min(0.05, deltaTime / 1000);
  kf = dt * 60;

  background(0);
  stageScale = min(width / W, height / H);
  stageX = (width - W * stageScale) / 2;
  stageY = (height - H * stageScale) / 2;

  updatePointer();

  push();
  translate(stageX, stageY);
  scale(stageScale);
  // Clip to the stage (the clip is undone by pop())
  drawingContext.beginPath();
  drawingContext.rect(0, 0, W, H);
  drawingContext.clip();

  drawScene();

  pop();

  drawTouchButtons();
}

function drawScene() {
  const sp = yearsPerSecond * (story > CAT_OUT[2] - 2.5 ? 0.3 : 1);
  dStory = paused ? 0 : sp * dt;
  story += dStory;
  if (story > LIFE_SPAN + END_SPAN) restart();

  const season = story - floor(story);
  const age = START_AGE + story;
  lure = max(0, lure - dt);
  hint = max(0, hint - 0.14 * dt);

  room(season);
  drawWindow(season, story);
  weather(season);
  lightBeam(season);
  photos(story);
  plant(story);
  bowl(story);
  sideTable();
  chairBack();
  person(age);
  cat(story);
  chairFront();
  partingHearts(story);
  floatingHearts();

  drawingContext.drawImage(vign, 0, 0);

  cursorRing();
  ending();
  caption(age);
  hintLine();
}

function restart() {
  story = 0;
  petCount = 0;
  petTime = 0;
  hearts = [];
  hint = 1;
  for (let i = 0; i < 3; i++) {
    catYears[i] = 0;
    nearYears[i] = 0;
    petPerCat[i] = 0;
  }
}

// ================================================================ pointer

function toStageX(x) { return (x - stageX) / stageScale; }
function toStageY(y) { return (y - stageY) / stageScale; }

// Is the person actually here? (window focused, or they have used the pointer lately -
// this also covers sketches embedded in an iframe that has not been clicked yet)
function isHere() {
  return focused || (millis() - lastInput) < 4000;
}

function updatePointer() {
  ptrActive = false;
  ptrDown = false;
  if (touches.length > 0) {
    for (let i = 0; i < touches.length; i++) {
      if (btnAt(touches[i].x, touches[i].y) >= 0) continue; // that finger is on a button
      ptrX = toStageX(touches[i].x);
      ptrY = toStageY(touches[i].y);
      ptrActive = true;
      ptrDown = true;
      lastInput = millis();
      break;
    }
  } else if (!usingTouch) {
    ptrX = toStageX(mouseX);
    ptrY = toStageY(mouseY);
    ptrActive = true;
    ptrDown = mouseIsPressed;
  }
}

// ================================================================ room

// Vertical gradient rectangle using the canvas gradient API
function gradRect(x, y, w, h, c0, c1) {
  const ctx = drawingContext;
  ctx.save();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "rgb(" + c0.join(",") + ")");
  g.addColorStop(1, "rgb(" + c1.join(",") + ")");
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

function room(season) {
  noStroke();
  gradRect(0, 0, W, FLOOR_Y, [253, 242, 230], [242, 220, 200]); // wall
  const floorC = K("#D9AE80");
  fill(floorC);
  rect(0, FLOOR_Y, W, H - FLOOR_Y);
  fill(red(floorC) * 0.88, green(floorC) * 0.88, blue(floorC) * 0.88);
  rect(0, FLOOR_Y, W, 7, 3);
  fill(K("#F4B9B1"));
  ellipse(CHAIR_X + 60, FLOOR_Y + 98, 640, 158);
  fill(255, 255, 255, 50);
  ellipse(CHAIR_X + 60, FLOOR_Y + 98, 500, 110);
  fill(K("#F4B9B1"));
  ellipse(CHAIR_X + 60, FLOOR_Y + 98, 360, 78);

  noStroke();
  fillC(seasonLight(season), 26);
  rect(0, 0, W, H);

  const dusk = ss(CAT_OUT[2] - 2.2, CAT_OUT[2] + 1.5, story);
  if (dusk > 0) {
    noStroke();
    fill(60, 48, 62, 70 * dusk);
    rect(0, 0, W, H);
  }
}

function seasonLight(s) {
  const c = ["#9BD3A0", "#FFE0A8", "#F2A96A", "#AFD0EA"];
  const i = floor(s * 4) % 4;
  const j = (i + 1) % 4;
  return lerpColor(K(c[i]), K(c[j]), (s * 4) % 1);
}

function drawWindow(season, t) {
  const sky = ["#D6F0E4", "#BCE5F7", "#FBD7A4", "#DCE9F2"];
  const i = floor(season * 4) % 4;
  const j = (i + 1) % 4;
  const s = lerpColor(K(sky[i]), K(sky[j]), (season * 4) % 1);
  noStroke();
  fill(s);
  rect(WIN_L, WIN_T, WIN_R - WIN_L, WIN_B - WIN_T, 8);
  fill(255, 255, 255, 130);
  ellipse(WIN_L + 70 + sin(millis() * 0.00007) * 24, WIN_T + 52, 74, 36);
  ellipse(WIN_L + 96 + sin(millis() * 0.00007) * 24, WIN_T + 46, 58, 34);
  fill(lerpColor(s, K("#8FBE84"), 0.8));
  ellipse(WIN_L + 58, WIN_B + 38, 330, 150);
  ellipse(WIN_R - 26, WIN_B + 48, 310, 140);
  tree(WIN_L + 178, WIN_B - 4, t, season);
  if (season > 0.72) {
    const sn = ss(0.72, 0.86, season) * (1 - ss(0.97, 1, season));
    fill(255, 180 * sn);
    ellipse(WIN_L + 58, WIN_B + 32, 330, 150);
    ellipse(WIN_R - 26, WIN_B + 42, 310, 140);
  }
}

function windowFrame() {
  noFill();
  stroke(K("#FFFBF4"));
  strokeWeight(15);
  rect(WIN_L, WIN_T, WIN_R - WIN_L, WIN_B - WIN_T, 8);
  strokeWeight(8);
  line((WIN_L + WIN_R) / 2, WIN_T, (WIN_L + WIN_R) / 2, WIN_B);
  line(WIN_L, (WIN_T + WIN_B) / 2, WIN_R, (WIN_T + WIN_B) / 2);
  noStroke();
  fill(K("#E9D7C2"));
  rect(WIN_L - 16, WIN_B + 4, WIN_R - WIN_L + 32, 14, 7);
}

function tree(x, base, t, season) {
  const g = 0.4 + 0.6 * ss(0, LIFE_SPAN * 0.8, t);
  const h = 150 * g;
  noStroke();
  fill(K("#9C7A5E"));
  rect(x - 6 * g, base - h, 12 * g, h, 5);
  const leaf = (season < 0.55) ? lerpColor(K("#93CE86"), K("#6FB266"), ss(0, 0.55, season))
                               : lerpColor(K("#E8A95C"), K("#B9825A"), ss(0.55, 0.8, season));
  const bare = ss(0.78, 0.9, season) * (1 - ss(0.98, 1, season));
  const sway = sin(millis() * 0.0008) * 3 * g;
  fillC(leaf, 255 * (1 - bare));
  ellipse(x + sway, base - h - 20 * g, 124 * g, 100 * g);
  ellipse(x - 32 * g + sway, base - h + 10 * g, 84 * g, 70 * g);
  ellipse(x + 34 * g + sway, base - h + 8 * g, 90 * g, 74 * g);
  if (season > 0.02 && season < 0.2) {
    fillC(K("#FFC9DC"), 220 * ss(0.02, 0.08, season) * (1 - ss(0.14, 0.2, season)));
    ellipse(x + sway, base - h - 20 * g, 128 * g, 104 * g);
  }
}

function weather(season) {
  const kind = floor(season * 4) % 4;
  const c = (kind === 0) ? K("#FFC2D6") : (kind === 1) ? K("#FFE49B") : (kind === 2) ? K("#E79B52") : K("#FFFFFF");
  const dir = (kind === 1) ? -1 : 1;
  noStroke();
  for (let i = 0; i < NP; i++) {
    py[i] += pvy[i] * dir * kf;
    px[i] += sin(millis() * 0.001 + pph[i]) * 0.55 * kf;
    if (py[i] > WIN_B) { py[i] = WIN_T; px[i] = random(WIN_L, WIN_R); }
    if (py[i] < WIN_T) { py[i] = WIN_B; px[i] = random(WIN_L, WIN_R); }
    if (px[i] < WIN_L) px[i] = WIN_R;
    if (px[i] > WIN_R) px[i] = WIN_L;
    if (px[i] < WIN_L + 3 || px[i] > WIN_R - 3) continue;
    fillC(c, 200);
    const sz = (kind === 2) ? 6 : 4;
    ellipse(px[i], py[i], sz, sz * 0.8);
  }
  windowFrame();
}

function lightBeam(season) {
  const lean = sin(season * TWO_PI) * 60;
  noStroke();
  fillC(seasonLight(season), 30);
  quad(WIN_L + 14, WIN_T + 14, WIN_R - 14, WIN_T + 14,
       WIN_R - 90 + lean, FLOOR_Y + 120, WIN_L - 170 + lean, FLOOR_Y + 120);
  for (let i = 0; i < 24; i++) {
    const p = (i * 97.3) % 1, q = (i * 53.7) % 1;
    const dy = (q + millis() * 0.00001 * (1 + p)) % 1;
    fill(255, 250, 228, 70 + 60 * sin(millis() * 0.002 + i));
    ellipse(lerp(WIN_L - 60 + lean, WIN_R - 40 + lean, p) + sin(millis() * 0.0004 + i) * 14,
            lerp(WIN_T + 20, FLOOR_Y + 100, dy), 3.5, 3.5);
  }
}

// ================================================================ things that remember

function photos(t) {
  const fx = [150, 236, 193], fy = [152, 152, 244];
  for (let i = 0; i < 3; i++) {
    const a = ss(CAT_OUT[i] + 0.5, CAT_OUT[i] + 1.8, t);
    if (a <= 0.01) continue;
    push();
    translate(fx[i], fy[i]);
    rotate(radians((i - 1) * 2.0));
    noStroke();
    fill(0, 22 * a);
    rect(-28, -22, 64, 52, 8);
    fillC(K("#FFFBF4"), 255 * a);
    rect(-32, -26, 64, 52, 8);
    fillC(lerpColor(K("#F6E7D4"), K(COAT[i]), 0.35), 255 * a);
    rect(-26, -20, 52, 36, 5);
    fillC(K(COAT[i]), 255 * a);
    ellipse(0, 4, 24, 17);
    ellipse(-10, -4, 17, 16);
    triangle(-17, -8, -14, -17, -8, -9);
    triangle(-8, -9, -4, -17, -1, -8);
    fillC(K(COAT2[i]), 255 * a);
    ellipse(-10, 0, 10, 7);
    heart(19, -16, 8, K("#F28BA8"), a);
    pop();
  }
}

function bowl(t) {
  let someone = false;
  for (let i = 0; i < 3; i++) if (t > CAT_IN[i] - 0.4 && t < CAT_OUT[i]) someone = true;
  noStroke();
  fill(0, 0, 0, 30);
  ellipse(BOWL_X, BOWL_Y + 10, 56, 12);
  const hover = someone && ptrActive && dist(ptrX, ptrY, BOWL_X, BOWL_Y) < 44;
  fill(someone ? (hover ? K("#9FDCEC") : K("#7FC7D9")) : K("#C9BDB0"));
  arc(BOWL_X, BOWL_Y, 54, 40, 0, PI, CHORD);
  fill(someone ? K("#9FD8E6") : K("#D9CEC2"));
  ellipse(BOWL_X, BOWL_Y, 54, 16);
  if (someone) {
    fill(K("#E8A964"));
    ellipse(BOWL_X, BOWL_Y + 1, 38, 10);
  }
  if (lure > 0) {
    for (let i = 0; i < 5; i++) {
      const a2 = TWO_PI * i / 5 + millis() * 0.004;
      fill(255, 240, 180, 200 * lure);
      ellipse(BOWL_X + cos(a2) * 34, BOWL_Y - 10 + sin(a2) * 12, 5, 5);
    }
  }
}

function plant(t) {
  const g = 0.45 + 0.55 * ss(0, 30, t);
  const x = 1000;
  const b = FLOOR_Y + 74;
  noStroke();
  fill(K("#E09A86"));
  quad(x - 32 * g, b - 48 * g, x + 32 * g, b - 48 * g, x + 24 * g, b, x - 24 * g, b);
  fill(255, 255, 255, 60);
  rect(x - 30 * g, b - 44 * g, 60 * g, 8 * g, 4);
  fill(K("#74AE70"));
  for (let i = 0; i < 7; i++) {
    push();
    translate(x, b - 46 * g);
    rotate(map(i, 0, 6, -1.2, 1.2) + sin(millis() * 0.0007 + i) * 0.05);
    ellipse(0, -54 * g, 28 * g, 112 * g);
    pop();
  }
}

function sideTable() {
  const tx = 640;
  const ty = FLOOR_Y + 2;
  noStroke();
  fill(K("#C08A5E"));
  rect(tx - 46, ty - 96, 92, 12, 6);
  rect(tx - 6, ty - 86, 12, 88, 5);
  ellipse(tx, ty + 4, 84, 18);
  fill(K("#FFFBF4"));
  rect(tx - 17, ty - 128, 34, 34, 9);
  noFill();
  stroke(K("#FFFBF4"));
  strokeWeight(6);
  arc(tx + 19, ty - 113, 18, 18, -1.1, 1.1, OPEN);
  stroke(255, 255, 255, 110);
  strokeWeight(3);
  for (let i = 0; i < 3; i++) {
    const o = millis() * 0.0016 + i * 1.1;
    beginShape();
    for (let k = 0; k < 1.01; k += 0.2) {
      vertex(tx - 9 + i * 9 + sin(o + k * 4) * 4, ty - 132 - k * 28);
    }
    endShape();
  }
  noStroke();
}

// ================================================================ chair

function chairBack() {
  noStroke();
  fill(K("#8CB4A0"));
  rect(CHAIR_X - 108, 290, 216, 200, 46);
  fill(K("#A9CDB8"));
  rect(CHAIR_X - 98, 298, 196, 190, 40);
  fill(255, 255, 255, 36);
  rect(CHAIR_X - 80, 312, 160, 26, 13);
}

function chairFront() {
  noStroke();
  fill(K("#8CB4A0"));
  rect(CHAIR_X - 98, FLOOR_Y + 32, 22, 36, 9);
  rect(CHAIR_X + 76, FLOOR_Y + 32, 22, 36, 9);
  fill(K("#A9CDB8"));
  rect(CHAIR_X - 136, 420, 50, 140, 25);
  rect(CHAIR_X + 86, 420, 50, 140, 25);
  fill(K("#8CB4A0"));
  rect(CHAIR_X - 120, 506, 240, 52, 24);
  fill(255, 255, 255, 30);
  rect(CHAIR_X - 130, 414, 38, 16, 8);
  rect(CHAIR_X + 92, 414, 38, 16, 8);
}

// ================================================================ person

function person(age) {
  const stoop = ss(52, 86, age);
  const sh = lerp(1, 0.94, stoop);
  const lean = 9 * stoop;
  const hipY = SEAT_Y + 14;
  const shY = hipY - 96 * sh;
  const hx = CHAIR_X + lean * 0.5;
  const hy = shY - 50 * sh;

  noStroke();
  fill(K("#6E8AA6"));
  rect(CHAIR_X - 48, hipY - 6, 42, 88, 20);
  rect(CHAIR_X + 6, hipY - 6, 42, 88, 20);
  fill(K("#E07E7E"));
  ellipse(CHAIR_X - 27, FLOOR_Y + 70, 50, 28);
  ellipse(CHAIR_X + 27, FLOOR_Y + 70, 50, 28);

  const top = lerpColor(K("#F2A08A"), K("#BFB3A6"), ss(40, 78, age));
  fill(top);
  rect(CHAIR_X - 54 + lean, shY - 6, 108, 104, 40);
  push();
  translate(CHAIR_X - 50 + lean, shY + 8);
  rotate(0.34);
  rect(-15, 0, 30, 86, 15);
  pop();
  push();
  translate(CHAIR_X + 50 + lean, shY + 8);
  rotate(-0.34);
  rect(-15, 0, 30, 86, 15);
  pop();
  fill(K("#FFD9BC"));
  ellipse(CHAIR_X - 72 + lean, shY + 92, 26, 26);

  fill(K("#F0B994"));
  rect(hx - 12, hy + 26, 24, 26, 10);
  fill(K("#FFD9BC"));
  ellipse(hx, hy, 84, 86);

  const hair = lerpColor(K("#5B4030"), K("#FBF7F2"), ss(38, 74, age));
  const vol = lerp(1, 0.8, ss(45, 80, age));
  fill(hair);
  arc(hx, hy - 4 * vol, 88 * vol, 82 * vol, PI, TWO_PI);
  rect(hx - 44 * vol, hy - 8, 88 * vol, 12, 4);

  const lx = constrain((ptrX - hx) / 300, -1, 1) * 3;
  const ly = constrain((ptrY - hy) / 300, -1, 1) * 2;
  const blink = (millis() % 4100) < 150;
  fill(40, 34, 32);
  if (blink) {
    rect(hx - 20, hy - 1, 14, 3, 2);
    rect(hx + 6, hy - 1, 14, 3, 2);
  } else {
    ellipse(hx - 13 + lx, hy - 1 + ly, 10, 12);
    ellipse(hx + 13 + lx, hy - 1 + ly, 10, 12);
    fill(255);
    ellipse(hx - 15 + lx, hy - 4 + ly, 4, 4);
    ellipse(hx + 11 + lx, hy - 4 + ly, 4, 4);
  }
  fillC(K("#F79E9E"), 120);
  ellipse(hx - 27, hy + 11, 17, 11);
  ellipse(hx + 27, hy + 11, 17, 11);
  noFill();
  stroke(K("#C98B6E"));
  strokeWeight(3);
  const joy = petting ? 20 : 14;
  arc(hx, hy + 12, 22, joy, 0.25, PI - 0.25, OPEN);
  noStroke();

  const gl = ss(44, 50, age);
  if (gl > 0.01) {
    noFill();
    stroke(90, 70, 60, 210 * gl);
    strokeWeight(3);
    ellipse(hx - 14, hy - 1, 30, 26);
    ellipse(hx + 14, hy - 1, 30, 26);
    line(hx - 1, hy - 2, hx + 1, hy - 2);
    noStroke();
  }
  const bl = ss(66, 72, age);
  if (bl > 0.01) {
    fillC(K("#C98BA8"), 255 * bl);
    rect(CHAIR_X - 74, hipY + 18, 148, 64, 24);
    fill(255, 255, 255, 46 * bl);
    rect(CHAIR_X - 74, hipY + 30, 148, 9, 4);
  }
  const st = ss(70, 76, age);
  if (st > 0.01) {
    strokeC(K("#A5784F"), 255 * st);
    strokeWeight(8);
    line(CHAIR_X + 154, 426, CHAIR_X + 172, FLOOR_Y + 74);
    noStroke();
  }
}

// ================================================================ cat

function cat(t) {
  catHere = false;
  for (let i = 0; i < 3; i++) {
    const tin = CAT_IN[i];
    const tout = CAT_OUT[i];
    if (t < tin - 0.5 || t > tout + 1.0) continue;
    const a = ss(tin, tin + 0.5, t) * (1 - ss(tout - 0.7, tout + 0.5, t));
    if (a <= 0.01) continue;

    const life = constrain((t - tin) / (tout - tin), 0, 1);
    const w0 = 1 - ss(0.10, 0.26, life);
    const w1 = ss(0.10, 0.26, life) * (1 - ss(0.52, 0.68, life));
    const w2 = ss(0.52, 0.68, life);

    let x = w0 * 300 + w1 * (CHAIR_X + 111) + w2 * (CHAIR_X + 2);
    let y = w0 * (FLOOR_Y + 48) + w1 * 410 + w2 * (SEAT_Y - 26);
    if (lure > 0 && w2 < 0.5) {
      x = lerp(x, BOWL_X + 46, lure * 0.9);
      y = lerp(y, FLOOR_Y + 48, lure * 0.9);
    }
    const sz = lerp(0.55, 1, ss(0, 1.6, t - tin)) * lerp(1, 0.94, ss(0.76, 1, life));
    const grey = ss(0.62, 1, life);
    const frail = ss(0.93, 1, life);

    catX = x; catY = y; catS = sz; catIdx = i; catHere = (a > 0.6);
    catPose = (w2 > 0.5) ? 2 : (w1 > 0.5 ? 1 : 0);
    petting = catHere && ptrActive && ptrDown && dist(ptrX, ptrY, x, y) < 78 * sz;

    // the only bookkeeping that matters. isHere() == you are actually here
    if (a > 0.5) {
      catYears[i] += dStory;
      if (isHere() && ptrActive && dist(ptrX, ptrY, x, y) < REACH) nearYears[i] += dStory;
    }

    if (petting) {
      petTime += dt;
      purr = min(1, purr + 2.2 * dt);
      if (frameCount % 9 === 0) {
        hearts.push([x + random(-26, 26) * sz, y - 18 * sz, random(0.5, 1.1), 1, random(10, 17)]);
      }
    } else {
      purr = max(0, purr - 1.4 * dt);
    }

    if (w0 > 0.01) kitten(x, y, sz, a * w0, i, frail);
    if (w1 > 0.01) sitting(x, y, sz, a * w1, i, grey, frail);
    if (w2 > 0.01) {
      curled(x, y, sz, a * w2, i, grey, frail);
      noStroke();
      fillC(K("#FFD9BC"), 255 * a * w2);
      ellipse(CHAIR_X + 40, SEAT_Y - 38, 32, 23);
      if (!petting && (millis() + i * 900) % 2600 < 1500) {
        const ph = (millis() + i * 900) % 1500;
        heart(x + 34, SEAT_Y - 70 - ph * 0.03, 9, K("#F28BA8"), a * w2 * (1 - ph / 1500.0));
      }
    }
  }
  if (!catHere) petting = false;
}

function face(x, y, s, a, c, grey, closed) {
  fillC(K(COAT2[c]), 255 * a);
  ellipse(x, y + 10 * s, 26 * s, 17 * s);
  fill(255, 250, 244, 180 * grey * a);
  ellipse(x, y + 10 * s, 28 * s, 18 * s);

  const blink = (millis() % 3300) < 140;
  const lx = constrain((ptrX - x) / 160, -1, 1) * 2.6 * s;
  const ly = constrain((ptrY - y) / 160, -1, 1) * 2.0 * s;

  if (petting) {
    noFill();
    stroke(34, 30, 36, 255 * a);
    strokeWeight(2.4 * s);
    arc(x - 11 * s, y + 3 * s, 12 * s, 9 * s, PI + 0.2, TWO_PI - 0.2, OPEN);
    arc(x + 11 * s, y + 3 * s, 12 * s, 9 * s, PI + 0.2, TWO_PI - 0.2, OPEN);
    noStroke();
  } else if (closed || blink) {
    fill(34, 30, 36, 255 * a);
    rect(x - 15 * s, y - 1 * s, 9 * s, 2.4 * s, 2);
    rect(x + 6 * s, y - 1 * s, 9 * s, 2.4 * s, 2);
  } else {
    fill(34, 30, 36, 255 * a);
    ellipse(x - 11 * s, y, 9 * s, 11 * s);
    ellipse(x + 11 * s, y, 9 * s, 11 * s);
    fill(255, 255, 255, 255 * a);
    ellipse(x - 12 * s + lx, y - 2 * s + ly, 3.6 * s, 3.6 * s);
    ellipse(x + 10 * s + lx, y - 2 * s + ly, 3.6 * s, 3.6 * s);
  }
  noStroke();
  fillC(K("#F291A8"), 255 * a);
  triangle(x - 3 * s, y + 7 * s, x + 3 * s, y + 7 * s, x, y + 11 * s);
  stroke(255, 255, 255, 140 * a);
  strokeWeight(1.4 * s);
  for (let k = -1; k <= 1; k++) {
    line(x - 13 * s, y + 9 * s + k * 3 * s, x - 30 * s, y + 7 * s + k * 5 * s);
    line(x + 13 * s, y + 9 * s + k * 3 * s, x + 30 * s, y + 7 * s + k * 5 * s);
  }
  noStroke();
}

function ears(x, y, s, a, c, tilt) {
  noStroke();
  fillC(K(COAT[c]), 255 * a);
  push();
  translate(x, y);
  rotate(tilt);
  triangle(-22 * s, -10 * s, -17 * s, -30 * s, -4 * s, -13 * s);
  triangle(4 * s, -13 * s, 17 * s, -30 * s, 22 * s, -10 * s);
  fillC(K("#F6B7C4"), 220 * a);
  triangle(-18 * s, -12 * s, -15 * s, -24 * s, -8 * s, -14 * s);
  triangle(8 * s, -14 * s, 15 * s, -24 * s, 18 * s, -12 * s);
  pop();
}

function collar(x, y, s, a, c) {
  noStroke();
  fillC(K(COLLAR[c]), 255 * a);
  rect(x - 15 * s, y - 2 * s, 30 * s, 6 * s, 3);
  fillC(K("#F6CF6B"), 255 * a);
  ellipse(x, y + 4 * s, 8 * s, 8 * s);
}

function kitten(x, y, s, a, c, frail) {
  const bob = sin(millis() * 0.004) * 2 * s;
  const flick = (1 + purr * 2.2) * 8 * s;
  noStroke();
  fill(0, 0, 0, 34 * a);
  ellipse(x, y + 24 * s, 72 * s, 15 * s);
  strokeC(K(COAT[c]), 255 * a);
  strokeWeight(8 * s);
  noFill();
  bezier(x + 20 * s, y + 6 * s + bob, x + 40 * s, y + 2 * s + bob,
         x + 42 * s + sin(millis() * 0.003 * (1 + purr * 3)) * flick, y - 34 * s,
         x + 26 * s, y - 46 * s);
  noStroke();
  fillC(K(COAT[c]), 255 * a);
  ellipse(x, y + 6 * s + bob, 58 * s, 42 * s);
  fillC(K(COAT2[c]), 255 * a);
  ellipse(x - 4 * s, y + 14 * s + bob, 30 * s, 22 * s);
  fillC(K(COAT[c]), 255 * a);
  ellipse(x - 18 * s, y - 18 * s + bob, 48 * s, 44 * s);
  ears(x - 18 * s, y - 24 * s + bob, s, a, c, sin(millis() * 0.0021) * 0.06 + purr * 0.1);
  face(x - 18 * s, y - 18 * s + bob, s, a, c, 0, false);
  noStroke();
  fillC(K(COAT2[c]), 255 * a);
  ellipse(x - 14 * s, y + 24 * s + bob, 15 * s, 10 * s);
  ellipse(x + 6 * s, y + 24 * s + bob, 15 * s, 10 * s);
}

function sitting(x, y, s, a, c, grey, frail) {
  noStroke();
  fill(0, 0, 0, 34 * a);
  ellipse(x, y + 46 * s, 78 * s, 15 * s);
  strokeC(K(COAT[c]), 255 * a);
  strokeWeight(10 * s);
  noFill();
  bezier(x + 16 * s, y + 42 * s,
         x + 54 * s + sin(millis() * 0.0018 * (1 + purr * 3)) * (7 + purr * 14) * s, y + 48 * s,
         x + 56 * s, y + 14 * s, x + 32 * s, y + 8 * s);
  noStroke();
  fillC(K(COAT[c]), 255 * a);
  rect(x - 28 * s, y - 6 * s, 56 * s, 50 * s, 26 * s);
  fillC(K(COAT2[c]), 255 * a);
  ellipse(x, y + 20 * s, 30 * s, 34 * s);
  fillC(K(COAT[c]), 255 * a);
  ellipse(x, y - 22 * s, 50 * s, 46 * s);
  ears(x, y - 28 * s, s, a, c, sin(millis() * 0.0019) * 0.07 + purr * 0.1);
  face(x, y - 22 * s, s, a, c, grey, false);
  collar(x, y - 2 * s, s, a, c);
  noStroke();
  fillC(K(COAT2[c]), 255 * a);
  ellipse(x - 13 * s, y + 42 * s, 17 * s, 11 * s);
  ellipse(x + 13 * s, y + 42 * s, 17 * s, 11 * s);
}

function curled(x, y, s, a, c, grey, frail) {
  const rate = lerp(0.0017, 0.0006, frail);
  const br = sin(millis() * rate) * lerp(1.8, 0.7, frail) * s;
  noStroke();
  fill(0, 0, 0, 30 * a);
  ellipse(x, y + 22 * s, 100 * s, 15 * s);
  fillC(K(COAT[c]), 255 * a);
  ellipse(x, y + br, 100 * s, 54 * s);
  strokeC(K(COAT[c]), 255 * a);
  strokeWeight(11 * s);
  noFill();
  bezier(x + 42 * s, y + 6 * s, x + 58 * s, y + 22 * s, x + 12 * s, y + 32 * s, x - 8 * s, y + 20 * s);
  noStroke();
  fillC(K(COAT2[c]), 255 * a);
  ellipse(x + 6 * s, y + 14 * s + br, 54 * s, 22 * s);
  fillC(K(COAT[c]), 255 * a);
  ellipse(x - 32 * s, y - 4 * s + br, 46 * s, 42 * s);
  ears(x - 32 * s, y - 10 * s + br, s, a, c, -0.1);
  face(x - 32 * s, y - 4 * s + br, s, a, c, grey, true);
  collar(x - 26 * s, y + 16 * s + br, s, a, c);
}

// ================================================================ hearts

function partingHearts(t) {
  for (let i = 0; i < 3; i++) {
    const k = (t - CAT_OUT[i]) / 1.8;
    if (k < 0 || k > 1) continue;
    const e = ss(0, 1, k);
    heart(lerp(CHAIR_X + 2, (WIN_L + WIN_R) / 2, e) + sin(k * 9) * 16,
          lerp(SEAT_Y - 40, WIN_T + 30, e), lerp(16, 26, e), K("#F28BA8"), 1 - k * k);
  }
}

function floatingHearts() {
  for (let i = hearts.length - 1; i >= 0; i--) {
    const h = hearts[i];
    h[1] -= h[2] * kf;
    h[0] += sin(h[1] * 0.05) * 0.7 * kf;
    h[3] -= 0.012 * kf;
    if (h[3] <= 0) {
      hearts.splice(i, 1);
      continue;
    }
    heart(h[0], h[1], h[4], K("#F28BA8"), h[3]);
  }
}

function heart(x, y, s, c, a) {
  if (a <= 0.01) return;
  noStroke();
  fillC(c, 255 * a);
  ellipse(x - s * 0.26, y - s * 0.18, s * 0.62, s * 0.62);
  ellipse(x + s * 0.26, y - s * 0.18, s * 0.62, s * 0.62);
  triangle(x - s * 0.52, y, x + s * 0.52, y, x, y + s * 0.62);
}

function cursorRing() {
  if (!catHere || story > LIFE_SPAN || !ptrActive) return;
  const d = dist(ptrX, ptrY, catX, catY);
  const near = 1 - constrain(d / REACH, 0, 1);
  if (near < 0.02) return;
  noFill();
  stroke(255, 240, 230, 40 + 120 * near * near);
  strokeWeight(petting ? 3 : 2);
  const r = petting ? 26 : lerp(40, 30, near);
  ellipse(ptrX, ptrY, r, r);
  noStroke();
}

// ================================================================ words

function ending() {
  if (story <= LIFE_SPAN) return;
  const k = (story - LIFE_SPAN) / END_SPAN;
  noStroke();
  fill(42, 32, 30, 255 * ss(0, 0.3, k));
  rect(0, 0, W, H);

  const out = 1 - ss(0.94, 1, k);
  textAlign(CENTER, CENTER);

  const a1 = ss(0.08, 0.22, k) * out;
  fill(255, 240, 226, 255 * a1);
  textSize(36);
  text("We are their whole lives.", W / 2, 150);
  const a2 = ss(0.20, 0.34, k) * out;
  fill(255, 230, 214, 235 * a2);
  textSize(24);
  text("They are only a small part of ours.", W / 2, 196);

  // the ledger, one line per cat
  const nameX = W / 2 - 250, barX = W / 2 - 150, barW = 230, numX = W / 2 + 100;
  let totalLived = 0, totalNear = 0;
  for (let i = 0; i < 3; i++) {
    const a = ss(0.38 + i * 0.07, 0.52 + i * 0.07, k) * out;
    const lived = max(catYears[i], 0.001);
    const near = nearYears[i];
    totalLived += lived;
    totalNear += near;
    if (a <= 0.01) continue;
    const grow = ss(0.42 + i * 0.07, 0.68 + i * 0.07, k);

    textAlign(LEFT, CENTER);
    fill(255, 236, 220, 220 * a);
    textSize(17);
    text(CAT_NAME[i], nameX, 282 + i * 40);

    noStroke();
    fill(255, 255, 255, 26 * a);
    rect(barX, 274 + i * 40, barW, 15, 8);
    fillC(K(COLLAR[i]), 230 * a);
    rect(barX, 274 + i * 40, max(3, barW * (near / lived) * grow), 15, 8);

    fill(244, 214, 200, 190 * a);
    textSize(14);
    text(nf(near, 0, 1) + " of " + nf(lived, 0, 1) + " years", numX, 282 + i * 40);
  }

  textAlign(CENTER, CENTER);
  const pct = 100 * totalNear / max(totalLived, 0.001);
  const a4 = ss(0.62, 0.74, k) * out;
  fill(255, 238, 222, 235 * a4);
  textSize(19);
  text("You were within reach of them for " + round(pct) + "% of the time they were alive.",
       W / 2, 440);
  const a5 = ss(0.70, 0.80, k) * out;
  fill(244, 206, 196, 190 * a5);
  textSize(15);
  text("you stopped to pet them " + petCount + (petCount === 1 ? " time" : " times"),
       W / 2, 476);
  const a6 = ss(0.80, 0.90, k) * out;
  fill(255, 232, 220, 225 * a6);
  textSize(20);
  text("They spent all of theirs within reach of you.", W / 2, 532);

  textSize(13);
  textAlign(LEFT, CENTER);
}

function caption(age) {
  if (!showCaption || story > LIFE_SPAN) return;
  let line = "year " + nf(floor(story), 2) + "    " + floor(age) + " years old";
  for (let i = 0; i < 3; i++) {
    if (story >= CAT_IN[i] && story <= CAT_OUT[i]) {
      line += "    " + CAT_NAME[i] + ", " + floor(story - CAT_IN[i]);
    } else if (story > CAT_OUT[i] && story < CAT_OUT[i] + 1.3) {
      line += "    thank you, " + CAT_NAME[i];
    }
  }
  noStroke();
  fill(60, 44, 36, 140);
  rect(0, H - 34, W, 34);
  fill(255, 240, 226, 180);
  textSize(13);
  textAlign(LEFT, CENTER);
  text(line, 24, H - 17);
}

function hintLine() {
  if (hint <= 0.01) return;
  noStroke();
  fill(255, 240, 226, 200 * hint);
  textSize(13);
  textAlign(CENTER, CENTER);
  text(showButtons()
         ? "touch and hold the cat to pet them    tap the bowl    buttons change time"
         : "hold the mouse on the cat to pet them    click the bowl    scroll to slow time",
       W / 2, 34);
  textAlign(LEFT, CENTER);
}

// ================================================================ touch buttons

function showButtons() {
  return isTouchDevice || usingTouch;
}

function buttonLabel(i) {
  return ["SLOWER", paused ? "PLAY" : "PAUSE", "FASTER", "-1 YR", "+1 YR", "AGAIN"][i];
}

// Buttons live in screen space (not on the scaled stage) so they stay finger-sized.
function buttonRects() {
  const n = 6, gap = 6;
  const bh = constrain(min(width, height) * 0.09, 36, 48);
  const stageR = stageX + W * stageScale;
  const stageB = stageY + H * stageScale;
  const rects = [];
  if (height - stageB >= bh + 16 || width - stageR < 96) {
    // a row along the bottom (in the free space under the picture if there is any)
    const bw = Math.min(96, (width - 16 - gap * (n - 1)) / n);
    const x0 = (width - (bw * n + gap * (n - 1))) / 2;
    const y0 = height - bh - 8;
    for (let i = 0; i < n; i++) rects.push({ x: x0 + i * (bw + gap), y: y0, w: bw, h: bh });
  } else {
    // a column in the free space on the right
    const bw = 88;
    const bh2 = Math.min(bh, (height - 16 - gap * (n - 1)) / n);
    const x0 = width - bw - 8;
    const y0 = (height - (bh2 * n + gap * (n - 1))) / 2;
    for (let i = 0; i < n; i++) rects.push({ x: x0, y: y0 + i * (bh2 + gap), w: bw, h: bh2 });
  }
  return rects;
}

function btnAt(x, y) {
  if (!showButtons()) return -1;
  const rects = buttonRects();
  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i;
  }
  return -1;
}

function drawTouchButtons() {
  if (!showButtons()) return;
  const rects = buttonRects();
  textAlign(CENTER, CENTER);
  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    fill(60, 44, 36, 170);
    stroke(255, 240, 226, 120);
    strokeWeight(1.2);
    rect(r.x, r.y, r.w, r.h, 8);
    noStroke();
    fill(255, 240, 226, 230);
    textSize(Math.max(10, r.h * 0.3));
    text(buttonLabel(i), r.x + r.w / 2, r.y + r.h / 2);
  }
  textAlign(LEFT, CENTER);
  textSize(13);
}

function doButton(i) {
  if (i === 0) yearsPerSecond = max(0.06, yearsPerSecond / 1.5);
  else if (i === 1) paused = !paused;
  else if (i === 2) yearsPerSecond = min(6, yearsPerSecond * 1.5);
  else if (i === 3) story = max(0, story - 1);
  else if (i === 4) story = min(LIFE_SPAN, story + 1);
  else if (i === 5) restart();
}

// ================================================================ input & textures

// A press at a stage position: count a pet, or call the cat to the bowl
function pressAt(sx, sy) {
  if (catHere && dist(sx, sy, catX, catY) < 78 * catS) {
    petCount++;
    if (catIdx >= 0) petPerCat[catIdx]++;
  } else if (dist(sx, sy, BOWL_X, BOWL_Y) < 44) {
    lure = 1;
  }
}

// Mouse. (No "return false" here so the page can still take keyboard focus.)
// Defining these also stops p5 from calling the touch functions for mouse clicks.
function mousePressed() {
  window.focus();
  lastInput = millis();
  const b = btnAt(mouseX, mouseY);
  if (b >= 0) {
    doButton(b);
  } else {
    pressAt(toStageX(mouseX), toStageY(mouseY));
  }
}

function mouseMoved() {
  lastInput = millis();
  if (usingTouch && touches.length === 0) usingTouch = false; // a real mouse takes over again
}

function mouseDragged() {
  lastInput = millis();
}

function mouseWheel(e) {
  yearsPerSecond = constrain(yearsPerSecond - constrain(e.delta / 100, -3, 3) * 0.14, 0.06, 6);
  return false; // don't scroll the page while changing the speed of time
}

// Touch. Only real touches count.
function touchStarted(e) {
  if (e && e.type && e.type.indexOf("touch") !== 0) return;
  usingTouch = true;
  lastInput = millis();
  const tc = touches[touches.length - 1];
  if (tc) {
    const b = btnAt(tc.x, tc.y);
    if (b >= 0) {
      doButton(b);
    } else if (touches.length === 1) {
      pressAt(toStageX(tc.x), toStageY(tc.y));
    }
  }
  return false; // stops page scrolling and the browser's delayed "fake" mouse events
}

function touchMoved() {
  lastInput = millis();
  return false;
}

function touchEnded() {
  return false;
}

let photoCount = 0;

function keyPressed() {
  if (key === " ") {
    paused = !paused;
  } else if (key === "r" || key === "R") {
    restart();
  } else if (key === "h" || key === "H") {
    showCaption = !showCaption;
  } else if (key === "s" || key === "S") {
    // save just the stage area, not the black bars around it
    const img = get(round(stageX), round(stageY), round(W * stageScale), round(H * stageScale));
    save(img, "together-" + nf(photoCount++, 4) + ".png");
  } else if (key === "+" || key === "=") {
    yearsPerSecond = min(6, yearsPerSecond * 1.5);
  } else if (key === "-" || key === "_") {
    yearsPerSecond = max(0.06, yearsPerSecond / 1.5);
  } else if (keyCode === RIGHT_ARROW) {
    story = min(LIFE_SPAN, story + 1);
  } else if (keyCode === LEFT_ARROW) {
    story = max(0, story - 1);
  }
  // space and the arrow keys must not scroll the page
  if (key === " " || keyCode === LEFT_ARROW || keyCode === RIGHT_ARROW ||
      keyCode === UP_ARROW || keyCode === DOWN_ARROW) {
    return false;
  }
}

function ss(a, b, x) {
  const t = constrain((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

// Soft dark corners, drawn once into an offscreen canvas
function makeVignette() {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  const id = g.createImageData(W, H);
  const d = id.data;
  const cx = W * 0.5, cy = H * 0.5, m = Math.hypot(cx, cy);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dd = Math.hypot(x - cx, y - cy) / m;
      const o = (y * W + x) * 4;
      d[o] = 90;
      d[o + 1] = 58;
      d[o + 2] = 40;
      d[o + 3] = Math.pow(Math.min(1, Math.max(0, dd - 0.42)) / 0.58, 2.1) * 100;
    }
  }
  g.putImageData(id, 0, 0);
  return c;
}