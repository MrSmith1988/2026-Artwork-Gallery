const WEEKS = 4000;
const R_SEED = 250;            // radius of the seed head
const PETAL_LEN = 150;
const PETAL_COUNTS = [21, 34, 55];   // the numbers real flowers use
let GOLDEN;                          // 137.5 degrees (set in setup, once PI exists)

const LIVING = 0, BLOOMED = 1, FALLING = 2;

// colours are stored as [r, g, b] arrays (fast, and avoids creating p5.Color objects every frame)
function hex(h) {
  return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
}

// each life is a different flower: seed colours (centre to edge) and petal colours
const SEEDS = [
  ["#FFF1B8", "#FFD166", "#FFB347", "#F2853A", "#C9603A"],   // sunflower
  ["#FFE3EC", "#FFA3C0", "#FF6F98", "#D9467A", "#9C2F5E"],   // rose
  ["#F3E8FF", "#D2B6FF", "#A985FF", "#7C5BE0", "#5340A8"],   // iris
  ["#E2FFF9", "#9FF2E3", "#4FD3D9", "#2F9FD0", "#2A6BAE"],   // sea holly
  ["#FFF4D1", "#FFCB7A", "#FF8E5E", "#EB5A6E", "#A93A6A"]    // dahlia
].map(p => p.map(hex));
const PETALS = [
  ["#FFD23F", "#FFB300", "#FF9500"],
  ["#FF8FB1", "#FF5C8A", "#E03A6F"],
  ["#E3CCFF", "#B48CF5", "#8E66E6"],
  ["#A7F7EA", "#55DCE3", "#33AEDC"],
  ["#FFC27A", "#FF8A5C", "#F2585E"]
].map(p => p.map(hex));
const GREY_SEED = hex("#6E7487");
const GREY_PETAL = hex("#4F5466");

// the flower
const sx = new Float32Array(WEEKS), sy = new Float32Array(WEEKS);
const state = new Int8Array(WEEKS);          // 0 not yet, 1 present, 2 distracted
const seedCol = new Array(WEEKS).fill(null);
const seedBorn = new Int32Array(WEEKS);
let petals;
let petalWidth;
let petalWeeks, petalPresent;
let petalShown;
let pal = -1;
let spinDir = 1;

// time
let lived = 0;
let presentWeeks = 0;
let phase = LIVING, phaseFrame = 0, lifeFrame = 0;
let restless = 0;
let spin = 0;

// what's left
let fallen = [];
let seeds = [];

let intro = true, paused = false;
let cx, cy, ground;
let sc = 1, W = 1100, H = 900;   // scale, and the window size in sketch units

const INTRO = [
  "An average human life is about 4,000 weeks.",
  "Each seed in this flower is one week of it.",
  "Keep the mouse still: you are present, and the week blooms.",
  "Move the mouse: you are distracted, and weeks slip by grey."
];


function setup() {
  createCanvas(windowWidth, windowHeight);
  GOLDEN = PI * (3 - sqrt(5));
  textFont("sans-serif");
  layout();

  let spread = R_SEED / sqrt(WEEKS);
  for (let i = 0; i < WEEKS; i++) {
    let r = spread * sqrt(i + 0.5);
    sx[i] = cos(i * GOLDEN) * r;
    sy[i] = sin(i * GOLDEN) * r;
  }
  newLife();
}

// the sketch is designed at 1100 x 900 and scaled to fit the window
function layout() {
  sc = min(width / 1100, height / 900);
  W = width / sc;
  H = height / sc;
  cx = W / 2;
  cy = H / 2 - 20;
  ground = H - 16;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  layout();
}

function newLife() {
  pal = (pal + 1 + floor(random(SEEDS.length - 1))) % SEEDS.length;   // never the same twice
  petals = PETAL_COUNTS[floor(random(PETAL_COUNTS.length))];
  petalWidth = TWO_PI * R_SEED / petals * random(0.55, 0.8);
  spinDir = random(1) < 0.5 ? 1 : -1;
  petalWeeks = new Int32Array(petals);
  petalPresent = new Int32Array(petals);
  petalShown = new Float32Array(petals);
  for (let i = 0; i < WEEKS; i++) state[i] = 0;
  lived = 0;
  presentWeeks = 0;
  phase = LIVING;
  phaseFrame = 0;
  lifeFrame = 0;
}


function draw() {
  background(9, 8, 15);
  if (!paused) update();

  push();
  scale(sc);
  drawGround();

  push();
  translate(cx, cy);
  rotate(spin);
  drawPetals();
  if (phase !== FALLING || phaseFrame < fallStart()) drawSeedHead();
  pop();

  drawFallingSeeds();
  for (let p of fallen) p.draw();

  // being distracted turns the world cold and dim
  noStroke();
  fill(8, 18, 45, 110 * restless);
  rect(0, 0, W, H);

  drawWords();
  pop();
}


// ------------------------------------------------------------ time

function update() {
  let moved = dist(mouseX, mouseY, pmouseX, pmouseY);
  let want = constrain(moved / 14.0, 0, 1);
  restless = lerp(restless, want, want > restless ? 0.2 : 0.04);

  phaseFrame++;
  lifeFrame++;
  spin += 0.0005 * spinDir;

  if (phase === LIVING) {
    let pace = lerp(1.0, 4.5, restless);   // distraction makes time rush
    let before = floor(lived);
    lived = min(WEEKS, lived + pace);
    for (let i = before; i < floor(lived); i++) liveWeek(i);
    if (lived >= WEEKS) {
      phase = BLOOMED;
      phaseFrame = 0;
    }
  } else if (phase === BLOOMED) {
    if (phaseFrame > 300) {
      phase = FALLING;
      phaseFrame = 0;
      intro = false;
    }
  } else if (phase === FALLING) {
    // petals let go one at a time, then the seeds
    if (phaseFrame % 6 === 0 && phaseFrame / 6 <= petals) dropPetal(phaseFrame / 6 - 1);
    if (phaseFrame === fallStart()) dropSeeds();
    if (phaseFrame > fallStart() + 200) newLife();
  }

  for (let k = 0; k < petals; k++) {
    let slice = WEEKS / petals;
    let target = constrain(petalWeeks[k] / slice, 0, 1);
    petalShown[k] = lerp(petalShown[k], target, 0.06);
  }
  for (let i = seeds.length - 1; i >= 0; i--) if (!seeds[i].update()) seeds.splice(i, 1);
  for (let i = fallen.length - 1; i >= 0; i--) if (!fallen[i].update()) fallen.splice(i, 1);
}

function fallStart() {
  return petals * 6 + 40;
}

function liveWeek(i) {
  let k = min(petals - 1, floor(i * petals / WEEKS));
  petalWeeks[k]++;
  seedBorn[i] = frameCount;
  if (restless < 0.3) {
    state[i] = 1;
    presentWeeks++;
    petalPresent[k]++;
    let stage = constrain(i / WEEKS + random(-0.04, 0.04), 0, 1);
    seedCol[i] = ramp(SEEDS[pal], stage);
  } else {
    state[i] = 2;
  }
}

function lerpRGB(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t
  ];
}

function ramp(cols, t) {
  let f = constrain(t, 0, 1) * (cols.length - 1);
  let a = min(floor(f), cols.length - 2);
  return lerpRGB(cols[a], cols[a + 1], f - a);
}

function presence(k) {
  return petalWeeks[k] === 0 ? 1 : petalPresent[k] / petalWeeks[k];
}

function dropPetal(k) {
  if (k < 0 || k >= petals || petalShown[k] < 0.05) return;
  let a = petalAngle(k) + spin;
  let base = R_SEED * 0.9;
  let x = cx + cos(a) * base, y = cy + sin(a) * base;
  fallen.push(new Petal(x, y, a, petalLength(k), petalWidth * (0.7 + 0.3 * presence(k)), petalColour(k)));
  petalShown[k] = 0;
  petalWeeks[k] = 0;
}

function dropSeeds() {
  let c = cos(spin), s = sin(spin);
  for (let i = 0; i < WEEKS; i++) {
    if (state[i] === 0) continue;
    let x = cx + sx[i] * c - sy[i] * s;
    let y = cy + sx[i] * s + sy[i] * c;
    seeds.push(new Seed(x, y, state[i] === 1 ? seedCol[i] : GREY_SEED, state[i] === 1));
    state[i] = 0;
  }
}


// ------------------------------------------------------------ the flower

function petalAngle(k) {
  return -HALF_PI + TWO_PI * (k + 0.5) / petals;   // starting at the top, like a clock
}

function petalLength(k) {
  return PETAL_LEN * (0.45 + 0.55 * presence(k)) * petalShown[k];
}

function petalColour(k) {
  let c = ramp(PETALS[pal], k / petals);
  return lerpRGB(GREY_PETAL, c, presence(k));
}

function drawPetals() {
  for (let k = 0; k < petals; k++) {
    if (petalShown[k] < 0.01) continue;
    let droop = (1 - presence(k)) * 0.25;   // wilted petals sag sideways
    let sway = 0.015 * sin(frameCount * 0.02 + k);
    push();
    rotate(petalAngle(k) + droop + sway);
    translate(R_SEED * 0.9, 0);
    petal(petalLength(k), petalWidth * (0.7 + 0.3 * presence(k)), petalColour(k), 235);
    pop();
  }
}

// a soft petal: a full shape and a lighter heart
function petal(len, wid, c, a) {
  noStroke();
  fill(c[0], c[1], c[2], a);
  beginShape();
  vertex(0, 0);
  bezierVertex(len * 0.25, wid * 0.55, len * 0.7, wid * 0.5, len, 0);
  bezierVertex(len * 0.7, -wid * 0.5, len * 0.25, -wid * 0.55, 0, 0);
  endShape(CLOSE);
  let l = lerpRGB(c, [255, 255, 255], 0.4);
  fill(l[0], l[1], l[2], a * 0.45);
  beginShape();
  vertex(len * 0.05, 0);
  bezierVertex(len * 0.3, wid * 0.22, len * 0.65, wid * 0.18, len * 0.88, 0);
  bezierVertex(len * 0.65, -wid * 0.18, len * 0.3, -wid * 0.22, len * 0.05, 0);
  endShape(CLOSE);
}

function drawSeedHead() {
  let now = floor(lived);

  // the dark disc the seeds sit in
  noStroke();
  fill(12, 10, 18);
  ellipse(0, 0, R_SEED * 2.08, R_SEED * 2.08);

  // weeks still to come
  strokeWeight(2);
  stroke(255, 18);
  for (let i = now; i < WEEKS; i++) point(sx[i], sy[i]);

  blendMode(ADD);

  // present weeks join the spirals of their neighbours (21 and 34 seeds apart)
  strokeWeight(1);
  for (let i = 34; i < now; i++) {
    if (state[i] !== 1) continue;
    let gr = grownIn(i);
    let c = seedCol[i];
    if (state[i - 21] === 1) {
      stroke(c[0], c[1], c[2], 45 * gr);
      line(sx[i - 21], sy[i - 21], sx[i], sy[i]);
    }
    if (state[i - 34] === 1) {
      stroke(c[0], c[1], c[2], 45 * gr);
      line(sx[i - 34], sy[i - 34], sx[i], sy[i]);
    }
  }

  // distracted weeks
  strokeWeight(2.6);
  for (let i = 0; i < now; i++) {
    if (state[i] !== 2) continue;
    stroke(GREY_SEED[0], GREY_SEED[1], GREY_SEED[2], 170 * grownIn(i));
    point(sx[i], sy[i]);
  }

  // present weeks: a soft glow and a bright core
  for (let pass = 0; pass < 2; pass++) {
    strokeWeight(pass === 0 ? 10 : 4.2);
    for (let i = 0; i < now; i++) {
      if (state[i] !== 1) continue;
      let c = seedCol[i];
      stroke(c[0], c[1], c[2], (pass === 0 ? 26 : 235) * grownIn(i));
      point(sx[i], sy[i]);
    }
  }
  blendMode(BLEND);

  // this week
  if (phase === LIVING && now < WEEKS) {
    let c = lerpRGB([255, 248, 235], [120, 160, 230], restless);
    strokeWeight(8);
    stroke(c[0], c[1], c[2]);
    point(sx[now], sy[now]);
  }
}

// new seeds ease in instead of popping
function grownIn(i) {
  return constrain((frameCount - seedBorn[i]) / 25.0, 0, 1);
}

function drawGround() {
  // a dark, soft ground for the petals to land on
  noStroke();
  for (let i = 0; i < 50; i++) {
    fill(28, 24, 38, 4);
    rect(0, ground - 60 + i * 1.6, W, H);
  }
}


function drawFallingSeeds() {
  for (let pass = 0; pass < 2; pass++) {
    strokeWeight(pass === 0 ? 2.6 : 4);
    for (let s of seeds) {
      if (s.present !== (pass === 1)) continue;
      stroke(s.c[0], s.c[1], s.c[2], (s.present ? 230 : 160) * s.fade());
      point(s.x, s.y);
    }
  }
}


// ------------------------------------------------------------ words

function drawWords() {
  textAlign(CENTER, BASELINE);
  noStroke();

  // the opening lines, one after another
  if (intro && phase === LIVING) {
    let i = floor(lifeFrame / 200);
    if (i < INTRO.length) {
      let t = lifeFrame % 200;
      let a = constrain(min(t, 200 - t) / 30.0, 0, 1);
      textSize(24);
      fill(245, 240, 232, 235 * a);
      text(INTRO[i], W / 2, 56);
    }
  }

  // age, and whether you're here right now
  if (phase === LIVING) {
    textSize(15);
    fill(245, 240, 232, 150);
    text("age " + floor(lived / 52), W / 2, H - 52);
    let c = lerpRGB([255, 214, 140], [120, 165, 255], restless);
    fill(c[0], c[1], c[2], 220);
    text(restless < 0.3 ? "present" : "distracted", W / 2, H - 32);
  }

  // the end of a life
  if (phase === BLOOMED || (phase === FALLING && phaseFrame < 120)) {
    let a = phase === BLOOMED ? constrain(phaseFrame / 40.0, 0, 1) : 1 - phaseFrame / 120.0;
    let years = round(presentWeeks / 52.0);
    let total = round(WEEKS / 52.0);
    textSize(24);
    fill(245, 240, 232, 240 * a);
    text("You were present for " + years + " of your " + total + " years.", W / 2, 56);
  }
}


// ------------------------------------------------------------ input

function keyPressed() {
  if (key === 's' || key === 'S') saveCanvas("still-" + nf(frameCount, 4), "png");
  if (key === ' ') {
    paused = !paused;
    return false;   // stop the page scrolling on space
  }
  if (key === 'r' || key === 'R') {
    intro = true;
    seeds = [];
    newLife();
  }
}


// ------------------------------------------------------------ falling things

class Petal {
  constructor(x, y, a, len, wid, c) {
    this.x = x;
    this.y = y;
    this.a = a;
    this.len = len;
    this.wid = wid;
    this.c = c;
    this.landedAt = -1;
    this.vx = cos(a) * 0.8;
    this.vy = sin(a) * 0.8 - 0.5;
    this.turn = random(-0.02, 0.02);
    this.phase = random(TWO_PI);
  }

  update() {
    if (this.landedAt < 0) {
      // falls slowly, swaying side to side like a real petal
      this.vy = min(this.vy + 0.035, 1.6);
      this.vx = lerp(this.vx, 1.1 * sin(frameCount * 0.03 + this.phase), 0.04);
      this.x += this.vx;
      this.y += this.vy;
      this.a += this.turn + 0.01 * sin(frameCount * 0.05 + this.phase);
      if (this.y > ground - random(2, 14)) this.landedAt = frameCount;
      return true;
    }
    // resting petals lie flat, and fade slowly over the next lives
    this.a = lerp(this.a, round(this.a / PI) * PI, 0.05);
    return frameCount - this.landedAt < 60 * 90;
  }

  draw() {
    let fade = this.landedAt < 0 ? 1 : 1 - (frameCount - this.landedAt) / (60 * 90.0);
    push();
    translate(this.x, this.y);
    rotate(this.a);
    petal(this.len, this.wid, this.c, 230 * fade);
    pop();
  }
}

class Seed {
  constructor(x, y, c, present) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.c = c;
    this.present = present;
    this.age = 0;
    // the outer seeds (the latest weeks) loosen first
    this.delay = floor(map(dist(x, y, cx, cy), 0, R_SEED, 90, 0) + random(30));
  }

  update() {
    this.age++;
    if (this.age < this.delay) return true;
    this.vy += 0.03;
    this.vx += (noise(this.x * 0.01, this.y * 0.01, frameCount * 0.01) - 0.5) * 0.06;
    this.x += this.vx;
    this.y += this.vy;
    return this.y < ground;
  }

  fade() {
    return constrain((ground - this.y) / 120.0, 0, 1);
  }
}