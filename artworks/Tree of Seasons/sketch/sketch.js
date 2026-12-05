
// TREE OF SEASONS
// Responsive p5.js conversion
// Original composition: 1280 x 800

const SCENE_W = 1280;
const SCENE_H = 800;

const YEAR_MS = 48000;
const YEARS = 5;

const SEASONS = ["spring", "summer", "autumn", "winter"];
const ROMAN = ["i", "ii", "iii", "iv", "v"];
const SPEEDS = [1, 2, 4, 8, 12];

let artworkTime = 0;
let playing = true;
let speedIndex = 0;
let previousFrameTime = 0;

let progress = 0;
let currentYear = 0;
let artworkSeconds = 0;

let canvasScale = 1;
let canvasOffsetX = 0;
let canvasOffsetY = 0;

let branches = [];
let leaves = [];
let birds = [];

let petals = [];
let fireflies = [];
let autumnLeaves = [];
let snowflakes = [];
let stars = [];

let skyKeys, hillKeys, groundKeys;
let sunKeys, leafKeysA, leafKeysB, inkKeys, trackKeys;

let treeScale = 0.75;
let treeAlpha = 1;
let treeRotation = 0;

let panelOpen = false;
let uiHidden = false;
let scrubbing = false;

const BASE_X = 700;
const BASE_Y = 670;
const GROUND_Y = BASE_Y + 10;

const TREE_DEPTH = 6;
const WIDTH_FACTOR = 0.66;
const TRUNK_LEAN = 0.05;

const MARGIN = 48;

let fabX = 1208;
let fabY = 728;

let panelX = 844;
let panelY = 596;
let panelW = 340;
let panelH = 156;

let trackX0 = 856;
let trackX1 = 1172;
let trackY = 740;

let fontRegular = "Arial";
let fontSeason = "Georgia";


// --------------------------------------------------
// SETUP
// --------------------------------------------------

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);

  textFont(fontRegular);

  setupColours();
  setupTree();
  setupParticles();

  previousFrameTime = millis();

  calculateCanvasScale();
}


// --------------------------------------------------
// COLOUR KEYFRAMES
// --------------------------------------------------

function setupColours() {

  skyKeys = [
    [0, "#fbe3e8"],
    [0.20, "#cfe9f5"],
    [0.38, "#8cc8ec"],
    [0.52, "#f6c58a"],
    [0.68, "#e08a6a"],
    [0.75, "#2a2f55"],
    [0.80, "#161c3a"],
    [0.96, "#1b2340"],
    [1, "#fbe3e8"]
  ];

  hillKeys = [
    [0, "#c9dfd0"],
    [0.25, "#8fb89a"],
    [0.5, "#c9a171"],
    [0.68, "#b9774f"],
    [0.77, "#46527f"],
    [0.96, "#46527f"],
    [1, "#c9dfd0"]
  ];

  groundKeys = [
    [0, "#a9d494"],
    [0.25, "#6fb05f"],
    [0.45, "#5a9a52"],
    [0.58, "#b58a4a"],
    [0.76, "#cfd9ec"],
    [0.96, "#cfd9ec"],
    [1, "#a9d494"]
  ];

  sunKeys = [
    [0, "#ffe3b8"],
    [0.3, "#fff3b0"],
    [0.45, "#fff3b0"],
    [0.7, "#ffb36b"],
    [1, "#ffb36b"]
  ];

  inkKeys = [
    [0, "#1d3a55"],
    [0.73, "#1d3a55"],
    [0.77, "#e8eefc"],
    [0.975, "#e8eefc"],
    [1, "#1d3a55"]
  ];

  leafKeysA = [
    [0, "#f7c6d4"],
    [0.03, "#f7c6d4"],
    [0.22, "#f4a9c0"],
    [0.28, "#7fbf6a"],
    [0.46, "#3f8f4a"],
    [0.53, "#d9a521"],
    [0.63, "#d9622b"],
    [0.71, "#a8321e"],
    [1, "#a8321e"]
  ];

  leafKeysB = [
    [0, "#fbd5e0"],
    [0.03, "#fbd5e0"],
    [0.22, "#f7b6cb"],
    [0.28, "#9ad37a"],
    [0.46, "#4aa05a"],
    [0.53, "#e6b422"],
    [0.63, "#e8892a"],
    [0.71, "#c9561f"],
    [1, "#c9561f"]
  ];

  trackKeys = [
    [0, "#f4a9c0"],
    [0.18, "#f4a9c0"],
    [0.30, "#7fbf6a"],
    [0.46, "#3f8f4a"],
    [0.56, "#e0a83a"],
    [0.70, "#c9561f"],
    [0.80, "#5a6696"],
    [1, "#2a2f55"]
  ];
}


// --------------------------------------------------
// TREE GENERATION
// --------------------------------------------------

function setupTree() {

  randomSeed(7);

  growBranch(
    BASE_X,
    BASE_Y,
    -HALF_PI + TRUNK_LEAN,
    110,
    30,
    TREE_DEPTH
  );

  // Place leaves along the outer branches
  for (let branch of branches) {
    if (branch.level >= 3) {
      placeBranchLeaves(branch);
    }
  }

  // Add leaves to the branch tips
  for (let branch of branches) {
    if (branch.level === TREE_DEPTH) {
      for (let i = 0; i < 3; i++) {
        leaves.push(new Leaf(
          branch.x2 + random(-6, 6),
          branch.y2 + random(-6, 6),
          random(TWO_PI),
          random(16, 22),
          TREE_DEPTH
        ));
      }
    }
  }

  // Four small birds
  let highest = [...branches]
    .filter(b => b.level === TREE_DEPTH)
    .sort((a, b) => a.y2 - b.y2);

  for (let i = 0; i < min(4, highest.length); i++) {
    birds.push({
      x: highest[i].x2,
      y: highest[i].y2,
      phase: random(TWO_PI),
      facing: random() < 0.5 ? -1 : 1
    });
  }
}


function growBranch(x, y, angle, len, weight, depth) {

  let x2 = x + cos(angle) * len;
  let y2 = y + sin(angle) * len;

  let bend = random(-0.14, 0.14) * len;

  let cx = (x + x2) / 2 +
    cos(angle + HALF_PI) * bend;

  let cy = (y + y2) / 2 +
    sin(angle + HALF_PI) * bend;

  branches.push({
    x1: x,
    y1: y,
    cx: cx,
    cy: cy,
    x2: x2,
    y2: y2,
    weight: weight,
    level: TREE_DEPTH - depth
  });

  if (depth === 0) return;

  let endAngle = atan2(y2 - cy, x2 - cx);

  let kids = depth <= 2 ? 3 : 2;

  for (let i = 0; i < kids; i++) {

    let fan = kids === 2
      ? (i === 0 ? -0.45 : 0.45)
      : (i - 1) * 0.55;

    let a = endAngle + fan + random(-0.5, 0.5);

    a = lerp(a, -HALF_PI, 0.06);

    let parentLength = depth === TREE_DEPTH ? 150 : len;

    growBranch(
      x2,
      y2,
      a,
      parentLength * random(0.72, 0.8),
      weight * WIDTH_FACTOR,
      depth - 1
    );
  }
}


function placeBranchLeaves(branch) {

  let steps = 24;

  let totalLength = 0;
  let points = [];

  let previous = branchPoint(branch, 0);

  for (let i = 1; i <= steps; i++) {

    let point = branchPoint(branch, i / steps);

    totalLength += dist(
      previous.x, previous.y,
      point.x, point.y
    );

    points.push({
      distance: totalLength,
      point: point
    });

    previous = point;
  }

  let leafSize = map(
    branch.level,
    3,
    TREE_DEPTH,
    30,
    21
  );

  let distanceAlong = random(4, 10);

  while (distanceAlong < totalLength - 3) {

    let index = points.findIndex(
      p => p.distance >= distanceAlong
    );

    if (index < 0) break;

    let point = points[index].point;

    let tangent = atan2(
      branch.y2 - branch.y1,
      branch.x2 - branch.x1
    );

    for (let side = -1; side <= 1; side++) {

      let offset = side * random(3, 7);

      let angle = tangent +
        side * random(0.5, 1.1);

      let x = point.x + cos(tangent + HALF_PI) * offset;
      let y = point.y + sin(tangent + HALF_PI) * offset;

      leaves.push(new Leaf(
        x,
        y,
        angle,
        leafSize * random(0.85, 1.15),
        branch.level
      ));
    }

    distanceAlong += random(18, 26);
  }
}


function branchPoint(branch, t) {

  let u = 1 - t;

  return {
    x: u * u * branch.x1 +
      2 * u * t * branch.cx +
      t * t * branch.x2,

    y: u * u * branch.y1 +
      2 * u * t * branch.cy +
      t * t * branch.y2
  };
}


// --------------------------------------------------
// LEAF CLASS
// --------------------------------------------------

class Leaf {

  constructor(x, y, angle, size, level) {

    this.x = x;
    this.y = y;
    this.angle = angle;
    this.size = size;

    this.variant = random() < 0.5;

    let heightUp = constrain(
      (BASE_Y - y) / 300,
      0,
      1
    );

    this.lead = min(
      2.5,
      heightUp * 1.8 +
      abs(x - BASE_X) / 600 * 0.5 +
      random(0, 0.3)
    );

    this.shade = random(-0.06, 0.06);

    this.depthShade = map(
      level,
      3,
      TREE_DEPTH,
      0.14,
      0
    );

    this.alpha = 0;
    this.scale = 0.3;
    this.colour = color(0);
  }

  update() {

    let lp = progress + this.lead / 48;
    lp = ((lp % 1) + 1) % 1;

    this.alpha = keyValue(
      lp,
      [0, 0.03, 0.07, 0.72, 0.78, 1],
      [0, 0, 1, 1, 0, 0]
    );

    this.scale = keyValue(
      lp,
      [0, 0.03, 0.11, 0.72, 0.78, 1],
      [0.3, 0.3, 1, 1, 0.5, 0.3]
    );

    let keys = this.variant ? leafKeysB : leafKeysA;

    this.colour = color(keyColor(lp, keys));

    this.colour = lerpColor(
      this.colour,
      this.shade > 0 ? color(255) : color(0),
      abs(this.shade)
    );

    this.colour = lerpColor(
      this.colour,
      color(0),
      this.depthShade
    );
  }

  display() {

    if (this.alpha < 0.01) return;

    push();

    translate(this.x, this.y);
    rotate(this.angle);
    scale(this.size * this.scale);

    noStroke();

    // Two halves of the leaf
    fill(this.colour);

    beginShape();
    vertex(0, 0);
    bezierVertex(0.25, -0.34, 0.7, -0.24, 1, 0);
    vertex(0.45, 0);
    endShape(CLOSE);

    fill(lerpColor(this.colour, color(0), 0.13));

    beginShape();
    vertex(0, 0);
    bezierVertex(0.25, 0.34, 0.7, 0.24, 1, 0);
    vertex(0.45, 0);
    endShape(CLOSE);

    pop();
  }
}


// --------------------------------------------------
// PARTICLE SETUP
// --------------------------------------------------

function setupParticles() {

  for (let i = 0; i < 16; i++) {
    petals.push({
      x: random(580, 850),
      y: random(280, 550),
      phase: random(8),
      drift: random(30, 90),
      size: random(5, 8),
      col: random() < 0.5 ? "#f7c6d4" : "#fbd5e0"
    });
  }

  for (let i = 0; i < 30; i++) {
    fireflies.push({
      seed: random(1000),
      speed: random(2, 4.5),
      phase: random(TWO_PI)
    });
  }

  for (let i = 0; i < 30; i++) {
    autumnLeaves.push({
      x: random(400, 900),
      y: random(200, 500),
      launch: random(0.545, 0.64),
      duration: random(0.04, 0.075),
      dx: random(260, 560),
      dy: random(40, 220),
      spin: random(-4, 4),
      size: random(14, 20),
      phase: random(TWO_PI),
      col: random([
        "#d9a521",
        "#d9622b",
        "#a8321e",
        "#e6b422",
        "#e8892a",
        "#c9561f"
      ])
    });
  }

  for (let i = 0; i < 40; i++) {
    snowflakes.push({
      x: random(-220, SCENE_W),
      speed: random(28, 60),
      offset: random(SCENE_H + 40),
      size: random(2.2, 4.6),
      phase: random(TWO_PI),
      alpha: random(170, 255)
    });
  }

  for (let i = 0; i < 50; i++) {
    stars.push({
      x: random(20, SCENE_W - 20),
      y: random(18, 450),
      size: random(1.2, 2.8),
      speed: random(1.5, 4),
      phase: random(TWO_PI)
    });
  }
}


// --------------------------------------------------
// MAIN DRAW LOOP
// --------------------------------------------------

function draw() {

  let now = millis();

  let dt = previousFrameTime === 0
    ? 0
    : constrain(now - previousFrameTime, 0, 50);

  previousFrameTime = now;

  if (playing && !scrubbing) {
    artworkTime += dt * SPEEDS[speedIndex];
  }

  progress = (artworkTime % YEAR_MS) / YEAR_MS;

  currentYear = floor(artworkTime / YEAR_MS) % YEARS;

  artworkSeconds = (
    artworkTime % (YEAR_MS * YEARS)
  ) / 1000;

  updateTree();

  push();

  translate(canvasOffsetX, canvasOffsetY);
  scale(canvasScale);

  drawLandscape();

  drawTree();

  drawSeasonalEffects();

  drawTypography();

  if (!uiHidden) {
    drawControls();
  }

  pop();
}


function updateTree() {

  let previousScale = currentYear === 0
    ? 0.55
    : map(currentYear - 1, 0, 4, 0.75, 1);

  let currentScale = map(
    currentYear,
    0,
    4,
    0.75,
    1
  );

  treeScale = lerp(
    previousScale,
    currentScale,
    ease(progress / 0.36)
  );

  if (currentYear === 0) {
    treeAlpha = ease(progress / 0.04);
  } else if (currentYear === 4) {
    treeAlpha = 1 - ease((progress - 0.93) / 0.055);
  } else {
    treeAlpha = 1;
  }

  treeRotation =
    radians(0.9) * sin(TWO_PI * artworkSeconds / 9) +
    radians(keyValue(
      progress,
      [0, 0.54, 0.585, 0.625, 0.665, 0.71, 1],
      [0, 0, 2.4, -0.6, 1.5, 0, 0]
    ));

  for (let leaf of leaves) {
    leaf.update();
  }
}


// --------------------------------------------------
// LANDSCAPE
// --------------------------------------------------

function drawLandscape() {

  let sky = color(keyColor(progress, skyKeys));

  background(sky);

  // Gentle sky gradient
  noStroke();

  for (let y = 0; y < SCENE_H; y += 4) {
    let c = lerpColor(
      lerpColor(sky, color("#1a2040"), 0.1),
      lerpColor(sky, color("#ffffff"), 0.1),
      y / SCENE_H
    );

    fill(c);
    rect(0, y, SCENE_W, 4);
  }

  drawNightSky();
  drawAurora();
  drawSun();
  drawMoon();

  // Hills
  let hill = color(keyColor(progress, hillKeys));

  paperEllipse(360, 740, 1240, 340, hill, 150);
  paperEllipse(980, 760, 1120, 300, hill, 255);

  // Ground
  paperEllipse(
    640,
    770,
    1800,
    300,
    color(keyColor(progress, groundKeys)),
    255
  );
}


function paperEllipse(x, y, w, h, col, alphaValue) {

  noStroke();

  for (let i = 4; i >= 1; i--) {
    fill(13, 20, 36, 8);
    ellipse(x + 3, y - 3, w + i * 9, h + i * 9);
  }

  fill(red(col), green(col), blue(col), alphaValue);
  ellipse(x, y, w, h);
}


// --------------------------------------------------
// NIGHT SKY
// --------------------------------------------------

function drawNightSky() {

  let amount = envelope(progress, 0.75, 0.79, 0.95, 0.99);

  if (amount <= 0) return;

  blendMode(ADD);
  noStroke();

  for (let s of stars) {

    let twinkle = 0.55 +
      0.45 * sin(artworkSeconds * s.speed + s.phase);

    fill(220, 230, 255, 140 * amount * twinkle);

    ellipse(
      s.x,
      s.y,
      s.size * 6,
      s.size * 6
    );

    fill(255, 235 * amount * twinkle);

    ellipse(s.x, s.y, s.size, s.size);
  }

  blendMode(BLEND);
}


// --------------------------------------------------
// AURORA
// --------------------------------------------------

function drawAurora() {

  let amount = envelope(progress, 0.76, 0.81, 0.93, 0.97);

  if (amount <= 0) return;

  let hues = [
    "#5cf2b5",
    "#7a8bff",
    "#d36cff"
  ];

  blendMode(ADD);
  noFill();

  for (let k = 0; k < hues.length; k++) {

    let baseY = 140 + k * 50;

    for (let layer = 0; layer < 5; layer++) {

      let f = layer / 4;

      strokeWeight(lerp(110, 8, f));

      beginShape();

      for (let x = -60; x <= SCENE_W + 60; x += 24) {

        let y = baseY +
          38 * sin(x * 0.0045 + artworkSeconds * 0.12 + k * 1.7) +
          70 * (noise(
            x * 0.0025 + k * 5,
            artworkSeconds * 0.04
          ) - 0.5);

        let brightness = noise(
          x * 0.004 - artworkSeconds * 0.05,
          k * 3.1
        ) * 1.7;

        stroke(
          hues[k],
          38 * amount * brightness * f
        );

        vertex(x, y);
      }

      endShape();
    }
  }

  blendMode(BLEND);
  noStroke();
}


// --------------------------------------------------
// SUN AND MOON
// --------------------------------------------------

function drawSun() {

  let amount = envelope(progress, -0.001, 0.03, 0.69, 0.74);

  if (amount <= 0) return;

  let u = constrain(progress / 0.74, 0, 1);

  let x = lerp(140, 1140, u);
  let y = 130 + 4 * 520 * pow(u - 0.5, 2);

  let c = color(keyColor(progress, sunKeys));

  // Halo
  noStroke();

  for (let i = 8; i > 0; i--) {
    fill(
      red(c),
      green(c),
      blue(c),
      amount * 5
    );

    ellipse(x, y, 112 + i * 22, 112 + i * 22);
  }

  fill(red(c), green(c), blue(c), 255 * amount);
  ellipse(x, y, 112, 112);
}


function drawMoon() {

  let amount = envelope(progress, 0.75, 0.79, 0.975, 0.995);

  if (amount <= 0) return;

  noStroke();

  fill(238, 242, 255, 35 * amount);
  ellipse(1040, 150, 240, 240);

  fill(238, 242, 255, 255 * amount);
  ellipse(1040, 150, 80, 80);

  fill(197, 205, 227, 90 * amount);
  ellipse(1028, 142, 15, 15);
  ellipse(1053, 160, 10, 10);
  ellipse(1043, 132, 6, 6);
}


// --------------------------------------------------
// TREE DRAWING
// --------------------------------------------------

function drawTree() {

  if (treeAlpha <= 0) return;

  push();

  translate(BASE_X, BASE_Y);
  rotate(treeRotation);
  scale(treeScale);
  translate(-BASE_X, -BASE_Y);

  // Tree shadow
  push();

  translate(5, 4);

  noStroke();
  fill(0, 40 * treeAlpha);

  for (let branch of branches) {
    drawBranch(branch, "#000000", 1.5);
  }

  pop();

  // Branches
  for (let branch of branches) {
    drawBranch(branch, "#4a3426", 1);
  }

  // Leaves
  for (let leaf of leaves) {
    leaf.display();
  }

  // Winter birds
  let birdAmount = envelope(
    progress,
    0.80,
    0.82,
    0.94,
    0.96
  );

  if (birdAmount > 0) {
    for (let bird of birds) {
      drawBird(bird, birdAmount);
    }
  }

  pop();
}


function drawBranch(branch, col, shadowScale) {

  noFill();

  stroke(col);
  strokeWeight(branch.weight * shadowScale);
  strokeCap(ROUND);

  bezier(
    branch.x1,
    branch.y1,
    branch.cx,
    branch.cy,
    branch.cx,
    branch.cy,
    branch.x2,
    branch.y2
  );
}


function drawBird(bird, amount) {

  push();

  translate(bird.x, bird.y);

  rotate(sin(artworkSeconds * 1.7 + bird.phase) * 0.06);

  scale(bird.facing, 1);

  noStroke();
  fill(26, 29, 43, 255 * amount);

  ellipse(0, -7, 15, 11);
  ellipse(5, -13, 8, 8);

  triangle(-6, -5, -14, -1, -11, -8);
  triangle(8.5, -14.5, 12.5, -12.5, 8.5, -11.5);

  pop();
}


// --------------------------------------------------
// SEASONAL EFFECTS
// --------------------------------------------------

function drawSeasonalEffects() {

  drawPetals();
  drawFireflies();
  drawAutumnLeaves();
  drawSnow();
}


function drawPetals() {

  let amount = envelope(
    progress,
    0.04,
    0.07,
    0.17,
    0.20
  ) * treeAlpha;

  if (amount <= 0) return;

  noStroke();

  for (let p of petals) {

    let u = ((artworkSeconds + p.phase) % 7) / 7;

    let x = p.x +
      u * p.drift +
      sin(artworkSeconds * 1.6 + p.phase) * 18;

    let y = p.y + u * (GROUND_Y - p.y);

    let alphaValue = amount *
      min(1, u / 0.08) *
      min(1, (1 - u) / 0.15);

    let flip = abs(cos(artworkSeconds * 2.6 + p.phase));

    push();

    translate(x, y);
    rotate(artworkSeconds * 1.2 + p.phase);

    fill(p.col);
    drawingContext.globalAlpha = alphaValue;

    ellipse(0, 0, p.size * 1.6 * flip + 1, p.size);

    drawingContext.globalAlpha = 1;

    pop();
  }
}


function drawFireflies() {

  let amount = envelope(
    progress,
    0.26,
    0.29,
    0.46,
    0.49
  );

  if (amount <= 0) return;

  blendMode(ADD);
  noStroke();

  for (let f of fireflies) {

    let x = BASE_X +
      (noise(f.seed, artworkSeconds * 0.12) - 0.5) * 640;

    let y = BASE_Y - 130 +
      (noise(f.seed + 50, artworkSeconds * 0.12) - 0.5) * 260;

    let flicker = pow(
      0.5 + 0.5 * sin(artworkSeconds * f.speed + f.phase),
      3
    );

    fill(255, 243, 160, 70 * amount * flicker);
    ellipse(x, y, 30, 30);

    fill(255, 251, 224, 255 * amount * flicker);
    ellipse(x, y, 3.5, 3.5);
  }

  blendMode(BLEND);
}


function drawAutumnLeaves() {

  let amount = envelope(
    progress,
    0.52,
    0.54,
    0.70,
    0.72
  ) * treeAlpha;

  if (amount <= 0) return;

  for (let leaf of autumnLeaves) {

    let u = (progress - leaf.launch) / leaf.duration;

    if (u <= 0 || u >= 1) continue;

    let x = leaf.x +
      leaf.dx * (1 - pow(1 - u, 2));

    let y = leaf.y +
      leaf.dy * u * u -
      40 * sin(u * PI);

    let alphaValue = amount *
      min(1, u * 8) *
      min(1, (1 - u) / 0.25);

    drawFreeLeaf(
      x,
      y,
      leaf.phase + leaf.spin * TWO_PI * u,
      leaf.size,
      leaf.col,
      alphaValue
    );
  }
}


function drawFreeLeaf(x, y, angle, size, col, alphaValue) {

  push();

  translate(x, y);
  rotate(angle);
  scale(size);

  noStroke();

  fill(col);
  drawingContext.globalAlpha = alphaValue;

  beginShape();
  vertex(0, 0);
  bezierVertex(0.25, -0.34, 0.7, -0.24, 1, 0);
  vertex(0.45, 0);
  endShape(CLOSE);

  fill(0, 30);
  beginShape();
  vertex(0, 0);
  bezierVertex(0.25, 0.34, 0.7, 0.24, 1, 0);
  vertex(0.45, 0);
  endShape(CLOSE);

  drawingContext.globalAlpha = 1;

  pop();
}


function drawSnow() {

  let amount = envelope(
    progress,
    0.75,
    0.78,
    0.97,
    1
  );

  if (amount <= 0) return;

  noStroke();

  for (let s of snowflakes) {

    let y = (
      artworkSeconds * s.speed + s.offset
    ) % (SCENE_H + 40) - 20;

    let x = s.x +
      (y + 20) * 0.25 +
      sin(artworkSeconds * 0.9 + s.phase) * 14;

    fill(244, 247, 255, s.alpha * amount);

    ellipse(x, y, s.size, s.size);
  }
}


// --------------------------------------------------
// TYPOGRAPHY
// --------------------------------------------------

function drawTypography() {

  let ink = color(keyColor(progress, inkKeys));

  noStroke();
  fill(ink);

  textFont(fontRegular);
  textSize(17);
  textStyle(BOLD);

  textAlign(LEFT, BASELINE);
  text("tree of seasons", MARGIN, 62);

  textAlign(RIGHT, BASELINE);
  text("digital artwork", SCENE_W - MARGIN, 62);

  textAlign(LEFT, BASELINE);
  textSize(30);

  let subtitleY = 660;

  fill(11, 20, 40, 60);
  text("a year in one tree", MARGIN + 2, subtitleY + 2);

  fill(ink);
  text("a year in one tree", MARGIN, subtitleY);

  // Season title
  let seasonIndex = min(3, floor(progress * 4));

  let withinSeason = progress * 4 - seasonIndex;

  let amount = min(
    1,
    min(
      withinSeason / 0.06,
      (1 - withinSeason) / 0.06
    )
  );

  textFont(fontSeason);
  textStyle(BOLD);
  textSize(120);

  fill(red(ink), green(ink), blue(ink), 255 * ease(amount));

  text(
    SEASONS[seasonIndex],
    MARGIN,
    752
  );

  textStyle(NORMAL);
}


// --------------------------------------------------
// CONTROL PANEL
// --------------------------------------------------

function drawControls() {

  if (!panelOpen) {
    drawFloatingButton();
    return;
  }

  drawPanel();
}


function drawFloatingButton() {

  noStroke();

  fill(11, 26, 42, 40);
  ellipse(fabX, fabY + 4, 54, 54);

  fill(255, 245);
  ellipse(fabX, fabY, 48, 48);

  noFill();

  stroke("#1d3a55");
  strokeWeight(2);

  ellipse(fabX, fabY, 42, 42);

  arc(
    fabX,
    fabY,
    42,
    42,
    -HALF_PI,
    -HALF_PI + TWO_PI * max(progress, 0.001)
  );

  // Sliders icon
  strokeWeight(1.8);

  for (let i = 0; i < 3; i++) {

    let y = fabY + (i - 1) * 5;

    line(fabX - 8, y, fabX + 8, y);

    noStroke();
    fill("#1d3a55");

    ellipse(
      fabX + [-3, 4, -1][i],
      y,
      5,
      5
    );

    stroke("#1d3a55");
  }
}


function drawPanel() {

  noStroke();

  fill(11, 26, 42, 25);
  rect(panelX, panelY + 5, panelW, panelH, 32);

  fill(255, 225);
  rect(panelX, panelY, panelW, panelH, 32);

  let row1 = panelY + 16;
  let buttonSize = 44;

  // Restart
  fill(29, 58, 85, 20);
  ellipse(panelX + 38, row1 + 22, 44, 44);

  fill("#1d3a55");
  textAlign(CENTER, CENTER);
  textSize(23);
  text("↻", panelX + 38, row1 + 21);

  // Play / pause
  fill(29, 58, 85, 20);
  ellipse(panelX + 90, row1 + 22, 44, 44);

  fill("#1d3a55");
  textSize(19);

  text(
    playing ? "Ⅱ" : "▶",
    panelX + 90,
    row1 + 22
  );

  // Speed controls
  fill(29, 58, 85, 20);
  rect(panelX + 116, row1, 132, 44, 22);

  fill("#1d3a55");
  textSize(14);

  text("−", panelX + 135, row1 + 22);
  text("+" , panelX + 229, row1 + 22);

  text(
    SPEEDS[speedIndex] + "×",
    panelX + 182,
    row1 + 22
  );

  // Year
  textAlign(RIGHT, CENTER);
  textSize(13);

  text(
    "year " + ROMAN[currentYear],
    panelX + panelW - 16,
    row1 + 22
  );

  // Season buttons
  let pillY = panelY + 72;
  let pillW = 67;

  for (let i = 0; i < 4; i++) {

    let x = panelX + 16 + i * 77;

    if (floor(progress * 4) === i) {
      fill("#1d3a55");
    } else {
      fill(29, 58, 85, 20);
    }

    rect(x, pillY, pillW, 32, 16);

    fill(
      floor(progress * 4) === i
        ? 255
        : color("#1d3a55")
    );

    textAlign(CENTER, CENTER);
    textSize(11);

    text(SEASONS[i], x + pillW / 2, pillY + 16);
  }

  // Timeline
  trackX0 = panelX + 12;
  trackX1 = panelX + panelW - 12;
  trackY = panelY + 140;

  noStroke();

  for (let i = 0; i < 64; i++) {

    let f = i / 64;

    fill(keyColor(f, trackKeys));

    rect(
      lerp(trackX0, trackX1, f),
      trackY - 2,
      (trackX1 - trackX0) / 64 + 1,
      4
    );
  }

  // Playhead
  let headX = lerp(trackX0, trackX1, progress);

  fill(255);
  ellipse(headX, trackY, 24, 24);

  stroke("#1d3a55");
  strokeWeight(1);
  noFill();

  ellipse(headX, trackY, 24, 24);
}


// --------------------------------------------------
// CLOCK CONTROLS
// --------------------------------------------------

function restartArtwork() {

  artworkTime = 0;
  playing = true;
}


function togglePlay() {
  playing = !playing;
}


function stepSpeed(direction) {

  speedIndex = constrain(
    speedIndex + direction,
    0,
    SPEEDS.length - 1
  );
}


function jumpToSeason(index) {

  let yearStart = floor(artworkTime / YEAR_MS) * YEAR_MS;

  artworkTime = yearStart +
    (index * 0.25 + 0.03) * YEAR_MS;
}


function scrubTo(x) {

  let f = constrain(
    (x - trackX0) / (trackX1 - trackX0),
    0,
    0.9999
  );

  let yearStart = floor(artworkTime / YEAR_MS) * YEAR_MS;

  artworkTime = yearStart + f * YEAR_MS;
}


// --------------------------------------------------
// INPUT: MOUSE AND TOUCH
// --------------------------------------------------

function getScenePointer() {

  return {
    x: (mouseX - canvasOffsetX) / canvasScale,
    y: (mouseY - canvasOffsetY) / canvasScale
  };
}


function mousePressed() {

  handlePointerPress();

  return false;
}


function touchStarted() {

  handlePointerPress();

  return false;
}


function handlePointerPress() {

  let pos = getScenePointer();

  let x = pos.x;
  let y = pos.y;

  if (uiHidden) return;

  // Open or close the panel
  if (!panelOpen) {

    if (dist(x, y, fabX, fabY) < 35) {
      panelOpen = true;
    }

    return;
  }

  let row1 = panelY + 16;

  // Restart
  if (dist(x, y, panelX + 38, row1 + 22) < 25) {
    restartArtwork();
  }

  // Play / pause
  else if (dist(x, y, panelX + 90, row1 + 22) < 25) {
    togglePlay();
  }

  // Speed down
  else if (
    x > panelX + 116 &&
    x < panelX + 155 &&
    y > row1 &&
    y < row1 + 44
  ) {
    stepSpeed(-1);
  }

  // Speed up
  else if (
    x > panelX + 205 &&
    x < panelX + 248 &&
    y > row1 &&
    y < row1 + 44
  ) {
    stepSpeed(1);
  }

  // Season buttons
  else if (y > panelY + 72 && y < panelY + 104) {

    for (let i = 0; i < 4; i++) {

      let buttonX = panelX + 16 + i * 77;

      if (x >= buttonX && x <= buttonX + 67) {
        jumpToSeason(i);
        return;
      }
    }
  }

  // Timeline
  else if (
    y > panelY + 124 &&
    y < panelY + 156
  ) {
    scrubbing = true;
    scrubTo(x);
  }
}


function mouseDragged() {

  handlePointerDrag();

  return false;
}


function touchMoved() {

  handlePointerDrag();

  return false;
}


function handlePointerDrag() {

  if (!scrubbing) return;

  let pos = getScenePointer();

  scrubTo(pos.x);
}


function mouseReleased() {
  scrubbing = false;
}


function touchEnded() {
  scrubbing = false;
  return false;
}


function keyPressed() {

  if (key === " ") {
    togglePlay();
  }

  else if (key === "r" || key === "R") {
    restartArtwork();
  }

  else if (key === "f" || key === "F") {
    speedIndex = (speedIndex + 1) % SPEEDS.length;
  }

  else if (key >= "1" && key <= "4") {
    jumpToSeason(int(key) - 1);
  }

  else if (key === "h" || key === "H") {
    uiHidden = !uiHidden;
  }

  else if (key === "Escape") {
    panelOpen = false;
  }

  else if (key === "s" || key === "S") {
    saveCanvas("TreeOfSeasons", "png");
  }

  return false;
}


// --------------------------------------------------
// RESPONSIVE CANVAS
// --------------------------------------------------

function calculateCanvasScale() {

  canvasScale = min(
    width / SCENE_W,
    height / SCENE_H
  );

  canvasOffsetX = (width - SCENE_W * canvasScale) / 2;
  canvasOffsetY = (height - SCENE_H * canvasScale) / 2;
}


function windowResized() {

  resizeCanvas(windowWidth, windowHeight);

  calculateCanvasScale();
}


// --------------------------------------------------
// ANIMATION HELPERS
// --------------------------------------------------

function ease(value) {

  value = constrain(value, 0, 1);

  return value * value * (3 - 2 * value);
}


function envelope(t, a, b, c, d) {

  if (t <= a || t >= d) return 0;

  if (t < b) {
    return ease((t - a) / (b - a));
  }

  if (t <= c) return 1;

  return 1 - ease((t - c) / (d - c));
}


function keyValue(t, positions, values) {

  if (t <= positions[0]) return values[0];

  for (let i = 0; i < positions.length - 1; i++) {

    if (t <= positions[i + 1]) {

      let span = positions[i + 1] - positions[i];

      let f = span <= 0
        ? 1
        : (t - positions[i]) / span;

      return lerp(
        values[i],
        values[i + 1],
        ease(f)
      );
    }
  }

  return values[values.length - 1];
}


function keyColor(t, stops) {

  if (t <= stops[0][0]) return stops[0][1];

  for (let i = 0; i < stops.length - 1; i++) {

    if (t <= stops[i + 1][0]) {

      let f = (
        t - stops[i][0]
      ) / (
        stops[i + 1][0] - stops[i][0]
      );

      return lerpColor(
        color(stops[i][1]),
        color(stops[i + 1][1]),
        ease(f)
      );
    }
  }

  return stops[stops.length - 1][1];
}
