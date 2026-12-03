// MIDNIGHT - p5.js version
// Click / tap: switch the sky colours   Space: move the moon   R: reshuffle the stars
// Touch extras (no keyboard): tap the moon to move it, tap with two fingers to reshuffle the stars.
//
// Everything is drawn on a fixed 900x600 stage which is scaled to fit the window.

const W = 900;
const H = 600;

let stageScale = 1, stageX = 0, stageY = 0;

let moonX = 700;
let moonY = 160;
const moonSize = 100;
const NUM_STARS = 150;
let starX = [], starY = [], starSize = [], starAlpha = [];

let wave = 0;
let alternateSky = false;

function setup() {
  const cnv = createCanvas(windowWidth, windowHeight);
  cnv.style("touch-action", "none"); // no page scrolling / zooming on touch screens
  textFont("Arial");

  for (let i = 0; i < NUM_STARS; i++) {
    starX[i] = random(W);
    starY[i] = random(H * 0.65);
    starSize[i] = random(1, 3);
    starAlpha[i] = random(100, 255);
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

// Convert a canvas pixel position into stage coordinates
function toStageX(px) { return (px - stageX) / stageScale; }
function toStageY(py) { return (py - stageY) / stageScale; }

function draw() {
  background(0);
  stageScale = min(width / W, height / H);
  stageX = (width - W * stageScale) / 2;
  stageY = (height - H * stageScale) / 2;

  push();
  translate(stageX, stageY);
  scale(stageScale);
  // Clip to the stage (the clip is undone by pop())
  drawingContext.beginPath();
  drawingContext.rect(0, 0, W, H);
  drawingContext.clip();

  drawSky();
  drawStars();
  drawMoon();
  drawLandscape();
  drawWaves();
  drawLabels();
  drawPressRing();

  pop();
}

// Vertical sky gradient (canvas gradient: smooth and fast)
function drawSky() {
  const top = alternateSky ? [35, 35, 90] : [12, 15, 45];
  const bottom = alternateSky ? [180, 90, 110] : [65, 45, 100];

  const ctx = drawingContext;
  ctx.save();
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "rgb(" + top.join(",") + ")");
  g.addColorStop(1, "rgb(" + bottom.join(",") + ")");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function drawStars() {
  noStroke();
  for (let i = 0; i < NUM_STARS; i++) {
    const brightness = 150 + sin(frameCount * 0.04 + i) * 100;
    fill(255, brightness);
    ellipse(starX[i], starY[i], starSize[i], starSize[i]);
  }
}

function drawMoon() {
  noStroke();
  fill(255, 230, 170, 25);
  ellipse(moonX, moonY, moonSize + 45, moonSize + 45);

  fill(255, 240, 190);
  ellipse(moonX, moonY, moonSize, moonSize);

  fill(12, 15, 45);
  ellipse(moonX + 35, moonY - 15, moonSize, moonSize);
}

function drawLandscape() {
  noStroke();
  fill(25, 30, 65);
  beginShape();
  vertex(0, 400);
  vertex(150, 240);
  vertex(280, 390);
  vertex(430, 260);
  vertex(600, 410);
  vertex(760, 270);
  vertex(900, 390);
  vertex(900, 600);
  vertex(0, 600);
  endShape(CLOSE);

  fill(15, 22, 48);
  beginShape();
  vertex(0, 470);
  vertex(180, 350);
  vertex(350, 460);
  vertex(550, 340);
  vertex(730, 460);
  vertex(900, 350);
  vertex(900, 600);
  vertex(0, 600);
  endShape(CLOSE);

  fill(10, 18, 35);
  rect(0, 490, W, 110);
}

function drawWaves() {
  wave += 0.03;

  stroke(120, 150, 210, 80);
  strokeWeight(1);
  noFill();

  for (let i = 0; i < 8; i++) {
    const y = 510 + i * 12;

    beginShape();
    for (let x = 0; x <= W; x += 10) {
      const offset = sin(x * 0.015 + wave + i) * 4;
      vertex(x, y + offset);
    }
    endShape();
  }
}

function drawLabels() {
  noStroke(); // p5 outlines text when a stroke is active
  fill(255, 220, 170);
  textSize(18);
  textAlign(LEFT, BASELINE);
  text("MIDNIGHT", 30, 45);

  fill(200, 200, 220);
  textSize(11);
  text("A QUIET NIGHT", 30, 65);
}

function drawPressRing() {
  let px, py;
  if (touches.length > 0) {
    px = touches[0].x;
    py = touches[0].y;
  } else if (mouseIsPressed) {
    px = mouseX;
    py = mouseY;
  } else {
    return;
  }

  const d = 45 + sin(frameCount * 0.1) * 10;
  noFill();
  stroke(180, 200, 255, 150);
  strokeWeight(2);
  ellipse(toStageX(px), toStageY(py), d, d);
}

function moveMoon() {
  moonX = random(150, 750);
  moonY = random(80, 220);
}

function reshuffleStars() {
  for (let i = 0; i < NUM_STARS; i++) {
    starX[i] = random(W);
    starY[i] = random(H * 0.65);
  }
}

// ---------- Input ----------

// Mouse. (No "return false" here, so the page can still take keyboard focus.)
function mousePressed() {
  alternateSky = !alternateSky;
  window.focus();
}

// Touch. Only real touches count: p5 would otherwise also call this for mouse clicks.
function touchStarted(e) {
  if (e && e.type && e.type.indexOf("touch") !== 0) return;

  if (touches.length >= 2) {
    reshuffleStars();                       // two fingers = R
  } else if (touches.length === 1) {
    const sx = toStageX(touches[0].x);
    const sy = toStageY(touches[0].y);
    if (dist(sx, sy, moonX, moonY) < moonSize * 0.8) {
      moveMoon();                           // tap the moon = Space
    } else {
      alternateSky = !alternateSky;         // tap elsewhere = click
    }
  }
  return false; // stops page scrolling and the browser's delayed "fake" mouse events
}

function keyPressed() {
  if (key === " ") {
    moveMoon();
    return false; // don't scroll the page
  }

  if (key === "r" || key === "R") {
    reshuffleStars();
  }
}