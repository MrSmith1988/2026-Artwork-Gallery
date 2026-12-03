// Interactive Meadow & Nighttime Tiger Game - p5.js version
// Drag the clouds over the sun for night, drag the deer off the screen to save it.
// Press R (or tap the banner) to reset after the deer is caught.
// Works with mouse and touch (one finger drags the deer or a cloud; tap the sun to glow).
//
// Everything is drawn on a fixed 800x600 stage which is scaled to fit the window.
// Mouse / touch positions are converted into stage coordinates (mx, my).

const W = 800;
const H = 600;

// Stage placement and pointer position in stage coordinates
let stageScale = 1, stageX = 0, stageY = 0;
let mx = 0, my = 0;

// Environment & Day/Night variables
let isNight = false;
let nightAlpha = 0;
let starX = [], starY = [], starPhase = [];

// Sun variables
const sunX = 140;
const sunY = 120;
const sunRadius = 45;
let rayGlow = 0;

// Clouds (2 draggable clouds)
let cloudX = [320, 580];
let cloudY = [110, 150];
let draggedCloud = -1;
let dragOffsetX = 0, dragOffsetY = 0;

// Flowers
const numFlowers = 260;
let flowerX = [], flowerY = [], flowerAngle = [], flowerVel = [], flowerColor = [];

// Deer & Tiger variables
let deerX = 500;
let deerY = 470;
let draggingDeer = false;
let deerAlive = true;
let deerSaved = false;

let tigerX = -120;
const tigerY = 475;
const tigerSpeed = 5.0;

function setup() {
  const cnv = createCanvas(windowWidth, windowHeight);
  cnv.style("touch-action", "none"); // stop the page scrolling while dragging on touch screens
  textFont("Arial");

  for (let i = 0; i < 80; i++) {
    starX[i] = random(W);
    starY[i] = random(H * 0.65);
    starPhase[i] = random(TWO_PI);
  }

  const palette = [
    color(255, 105, 180),
    color(255, 220, 50),
    color(255, 255, 255),
    color(190, 140, 255),
    color(255, 140, 60)
  ];

  for (let i = 0; i < numFlowers; i++) {
    flowerX[i] = random(15, W - 15);
    flowerY[i] = random(H * 0.65, H - 10);
    flowerAngle[i] = 0;
    flowerVel[i] = 0;
    flowerColor[i] = palette[floor(random(palette.length))];
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

// True once a touch has been seen (then the mouse position is ignored)
let usingTouch = false;

function updateStage() {
  stageScale = min(width / W, height / H);
  stageX = (width - W * stageScale) / 2;
  stageY = (height - H * stageScale) / 2;

  // Pointer position in canvas pixels: first finger, or the mouse
  let cxp, cyp;
  if (touches.length > 0) {
    cxp = touches[0].x;
    cyp = touches[0].y;
  } else if (usingTouch) {
    cxp = -99999; // finger lifted: nothing is touching the flowers
    cyp = -99999;
  } else {
    cxp = mouseX;
    cyp = mouseY;
  }
  mx = (cxp - stageX) / stageScale;
  my = (cyp - stageY) / stageScale;
}

function draw() {
  background(0);
  updateStage();

  push();
  translate(stageX, stageY);
  scale(stageScale);
  // Clip to the stage (the clip is undone by pop())
  drawingContext.beginPath();
  drawingContext.rect(0, 0, W, H);
  drawingContext.clip();

  checkDayNightState();
  drawSkyAndStars();
  drawSun();
  drawHillsAndMeadow();
  updateAndDrawFlowers();
  updateAndDrawDeer();
  updateAndDrawTiger();
  drawClouds();
  drawUI();

  pop();
}

function checkDayNightState() {
  let covered = false;
  for (let i = 0; i < 2; i++) {
    if (dist(cloudX[i], cloudY[i], sunX, sunY) < 85) {
      covered = true;
    }
  }

  if (covered && !isNight) {
    isNight = true;
    if (deerAlive) {
      deerSaved = false;
      tigerX = -100;
    }
  } else if (!covered && isNight) {
    isNight = false;
    tigerX = -120;
    if (deerSaved && deerAlive) {
      deerX = 500;
      deerSaved = false;
    }
  }

  if (isNight) {
    nightAlpha = lerp(nightAlpha, 255, 0.04);
  } else {
    nightAlpha = lerp(nightAlpha, 0, 0.04);
  }
}

function drawSkyAndStars() {
  noStroke();
  fill(135, 206, 250);
  rect(0, 0, W, H);

  if (nightAlpha > 1) {
    fill(15, 20, 48, nightAlpha);
    rect(0, 0, W, H);

    for (let i = 0; i < starX.length; i++) {
      const twinkle = map(sin(frameCount * 0.06 + starPhase[i]), -1, 1, 50, 255);
      fill(255, 255, 230, (twinkle * nightAlpha) / 255.0);
      const sSize = map(sin(frameCount * 0.06 + starPhase[i]), -1, 1, 1.5, 4);
      ellipse(starX[i], starY[i], sSize, sSize);
    }
  }
}

function drawSun() {
  rayGlow = max(0, rayGlow - 0.8);

  push();
  translate(sunX, sunY);

  if (rayGlow > 0) {
    noStroke();
    fill(255, 240, 100, rayGlow * 0.4);
    ellipse(0, 0, sunRadius * 3.2 + rayGlow * 0.4, sunRadius * 3.2 + rayGlow * 0.4);
  }

  push();
  rotate(frameCount * 0.008);
  stroke(255, 225, 60, 180 + rayGlow);
  strokeWeight(4 + (rayGlow / 35.0));
  const numRays = 12;
  const rayLength = sunRadius + 25 + (rayGlow * 0.35);
  for (let i = 0; i < numRays; i++) {
    const angle = TWO_PI / numRays * i;
    line(cos(angle) * (sunRadius + 6), sin(angle) * (sunRadius + 6),
         cos(angle) * rayLength, sin(angle) * rayLength);
  }
  pop();

  noStroke();
  fill(255, 215, 0);
  ellipse(0, 0, sunRadius * 2, sunRadius * 2);
  pop();
}

function drawHillsAndMeadow() {
  noStroke();
  fill(lerpColor(color(105, 190, 95), color(25, 55, 45), nightAlpha / 255.0));
  ellipse(250, H * 0.68, 750, 220);
  ellipse(680, H * 0.68, 650, 200);

  fill(lerpColor(color(85, 175, 75), color(18, 42, 32), nightAlpha / 255.0));
  rect(0, H * 0.65, W, H * 0.35);
}

function updateAndDrawFlowers() {
  const nf = nightAlpha / 255.0;
  const stemCol = lerpColor(color(45, 130, 45), color(15, 45, 20), nf);

  for (let i = 0; i < numFlowers; i++) {
    const d = dist(mx, my, flowerX[i], flowerY[i] - 15);
    if (d < 65) {
      const nudge = (flowerX[i] - mx) * 0.003;
      flowerVel[i] += nudge;
    }

    const ambientBreeze = sin(frameCount * 0.03 + flowerX[i] * 0.02) * 0.004;
    const springForce = -0.05 * flowerAngle[i];
    flowerVel[i] += springForce + ambientBreeze;
    flowerVel[i] *= 0.88;
    flowerAngle[i] += flowerVel[i];
    flowerAngle[i] = constrain(flowerAngle[i], -0.8, 0.8);

    push();
    translate(flowerX[i], flowerY[i]);
    rotate(flowerAngle[i]);

    stroke(stemCol);
    strokeWeight(2.5);
    line(0, 0, 0, -24);

    noStroke();
    fill(lerpColor(flowerColor[i], color(40, 45, 70), nf * 0.65));
    for (let p = 0; p < 5; p++) {
      const pAngle = TWO_PI / 5 * p;
      ellipse(cos(pAngle) * 5, -24 + sin(pAngle) * 5, 7, 7);
    }

    fill(255, 200, 0);
    ellipse(0, -24, 5, 5);
    pop();
  }
}

function updateAndDrawDeer() {
  if (!deerAlive) return;

  if (draggingDeer) {
    deerX = mx + dragOffsetX;
    deerY = constrain(my + dragOffsetY, H * 0.62, H - 30);

    if (deerX < -40 || deerX > W + 40) {
      deerSaved = true;
      draggingDeer = false;
    }
  }

  if (deerSaved) return;

  push();
  translate(deerX, deerY);

  stroke(130, 80, 40);
  strokeWeight(4);
  line(-15, 10, -15, 35);
  line(-7, 10, -7, 35);
  line(10, 10, 10, 35);
  line(18, 10, 18, 35);

  noStroke();
  fill(175, 115, 60);
  ellipse(0, 0, 48, 26);
  fill(245, 235, 220);
  ellipse(24, -4, 8, 8);

  push();
  translate(-18, -10);
  rotate(-0.3);
  fill(175, 115, 60);
  rect(-6, -18, 12, 22, 5);
  ellipse(-4, -20, 22, 15);

  ellipse(3, -28, 6, 12);

  stroke(220, 200, 170);
  strokeWeight(2);
  line(0, -26, 2, -40);
  line(2, -33, -4, -37);
  line(2, -36, 7, -40);

  noStroke();
  fill(20);
  ellipse(-8, -21, 3.5, 3.5);
  pop();
  pop();
}

function updateAndDrawTiger() {
  if (!isNight || !deerAlive || deerSaved) return;

  if (tigerX < deerX - 35) {
    tigerX += tigerSpeed;
  } else if (tigerX > deerX + 35) {
    tigerX -= tigerSpeed;
  } else {
    deerAlive = false;
  }

  const walkBob = sin(frameCount * 0.12) * 2.5;

  push();
  translate(tigerX, tigerY + walkBob);

  noFill();
  stroke(235, 130, 30);
  strokeWeight(5);
  bezier(-30, -5, -50, -20, -55, 10, -65, -5);

  stroke(215, 110, 20);
  strokeWeight(6);
  const stride = sin(frameCount * 0.12) * 5;
  line(-20, 12, -20 + stride, 36);
  line(-10, 12, -10 - stride, 36);
  line(15, 12, 15 - stride, 36);
  line(25, 12, 25 + stride, 36);

  noStroke();
  fill(240, 135, 30);
  ellipse(0, 0, 68, 32);

  fill(25);
  rect(-15, -14, 4, 16, 2);
  rect(-3, -15, 4, 18, 2);
  rect(9, -14, 4, 16, 2);

  fill(240, 135, 30);
  ellipse(34, -8, 28, 26);
  ellipse(28, -20, 8, 8);
  ellipse(38, -20, 8, 8);
  fill(255, 240, 50);
  ellipse(40, -10, 4, 4);
  fill(40);
  ellipse(47, -6, 5, 4);
  pop();
}

function drawClouds() {
  const nf = nightAlpha / 255.0;
  for (let i = 0; i < 2; i++) {
    if (draggedCloud === i) {
      cloudX[i] = mx + dragOffsetX;
      cloudY[i] = my + dragOffsetY;
    }

    push();
    translate(cloudX[i], cloudY[i]);
    noStroke();
    fill(lerpColor(color(255, 255, 255, 240), color(110, 120, 145, 240), nf));
    ellipse(0, 0, 75, 48);
    ellipse(-32, 6, 55, 38);
    ellipse(32, 6, 55, 38);
    ellipse(-15, -12, 48, 38);
    ellipse(18, -10, 45, 35);
    pop();
  }
}

function drawUI() {
  noStroke(); // p5 outlines text when a stroke is active
  textAlign(CENTER, CENTER);

  if (isNight && deerAlive && !deerSaved) {
    const pulse = map(sin(frameCount * 0.15), -1, 1, 200, 255);
    fill(200, 30, 30, 220);
    rect(W / 2 - 270, 22, 540, 44, 10);

    fill(255, pulse, pulse);
    textSize(18);
    text("DANGER! Drag the deer off the screen before the tiger gets it!", W / 2, 44);
  } else if (isNight && deerSaved) {
    fill(30, 140, 60, 210);
    rect(W / 2 - 220, 22, 440, 40, 10);
    fill(255);
    textSize(17);
    text("Phew! The deer is safe! Move the cloud away for daytime.", W / 2, 42);
  } else if (!deerAlive) {
    fill(20, 20, 20, 220);
    rect(W / 2 - 250, 22, 500, 50, 10);
    fill(255, 90, 90);
    textSize(18);
    text("Oh no! The tiger caught the deer. Press 'R' or tap here to reset.", W / 2, 47);
  }

  fill(255, 220);
  textSize(13);
  text("Move cursor through flowers \u2022 Click sun to shine brighter \u2022 Drag clouds over sun for night", W / 2, H - 14);
}

function resetGame() {
  deerAlive = true;
  deerSaved = false;
  deerX = 500;
  deerY = 470;
  tigerX = -120;
}

function pressAt() {
  updateStage();

  // Tap the "caught" banner to reset (handy on touch screens)
  if (!deerAlive && my > 15 && my < 80 && abs(mx - W / 2) < 250) {
    resetGame();
    return;
  }

  if (deerAlive && !deerSaved && dist(mx, my, deerX, deerY) < 40) {
    draggingDeer = true;
    dragOffsetX = deerX - mx;
    dragOffsetY = deerY - my;
    return;
  }

  for (let i = 1; i >= 0; i--) {
    if (dist(mx, my, cloudX[i], cloudY[i]) < 55) {
      draggedCloud = i;
      dragOffsetX = cloudX[i] - mx;
      dragOffsetY = cloudY[i] - my;
      return;
    }
  }

  if (dist(mx, my, sunX, sunY) < sunRadius + 15) {
    rayGlow = min(140, rayGlow + 45);
  }
}

function releaseAll() {
  draggedCloud = -1;
  draggingDeer = false;
}

// Mouse (desktop)
function mousePressed() {
  if (usingTouch) return false;
  pressAt();
  return false;
}

function mouseReleased() {
  if (usingTouch) return false;
  releaseAll();
  return false;
}

// Touch (phones / tablets). Returning false stops page scrolling and
// the browser's delayed "fake" mouse events.
function touchStarted() {
  usingTouch = true;
  // ignore extra fingers while something is already being dragged
  if (draggingDeer || draggedCloud >= 0) return false;
  pressAt();
  return false;
}

function touchMoved() {
  return false;
}

function touchEnded() {
  if (touches.length === 0) releaseAll();
  return false;
}

function keyPressed() {
  if (key === "r" || key === "R") {
    resetGame();
  }
}