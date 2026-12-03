// Day / night landscape with a modern house - p5.js version
// Click or tap anywhere to switch between day and night.
//
// Everything is drawn on a fixed 800x540 stage which is scaled to fit the window.

const W = 800;
const H = 540;

let stageScale = 1, stageX = 0, stageY = 0;

let transitionProgress = 0.0;
let targetProgress = 0.0;

const NUM_STARS = 70;
let starX = [], starY = [], starOffset = [];

const NUM_FIREFLIES = 25;
let fireflyX = [], fireflyY = [], fireflyPhase = [];

let cloudX = [100, 310, 530, 710];
let cloudY = [65, 40, 80, 55];
let cloudScale = [1.1, 1.3, 0.9, 1.2];

let shootingStars = [];

function setup() {
  const cnv = createCanvas(windowWidth, windowHeight);
  cnv.style("touch-action", "none"); // no page scrolling / zooming on touch screens
  textFont("Arial");

  for (let i = 0; i < NUM_STARS; i++) {
    starX[i] = random(W);
    starY[i] = random(H * 0.55);
    starOffset[i] = random(TWO_PI);
  }

  for (let i = 0; i < NUM_FIREFLIES; i++) {
    fireflyX[i] = random(W);
    fireflyY[i] = random(400, 530);
    fireflyPhase[i] = random(TWO_PI);
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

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

  drawScene();

  pop();
}

function drawScene() {
  transitionProgress = lerp(transitionProgress, targetProgress, 0.03);

  let cyclePos = transitionProgress % 2.0;
  if (cyclePos < 0) cyclePos += 2.0;

  let nightFactor = 0.0;
  if (cyclePos <= 1.0) {
    nightFactor = cyclePos;
  } else {
    nightFactor = 2.0 - cyclePos;
  }
  nightFactor = (1.0 - cos(nightFactor * PI)) * 0.5;

  let topColor, bottomColor;
  if (cyclePos <= 1.0) {
    const amt = cyclePos;
    if (amt < 0.5) {
      topColor = lerpColor(color(55, 135, 215), color(190, 65, 105), amt * 2.0);
      bottomColor = lerpColor(color(165, 215, 250), color(255, 130, 55), amt * 2.0);
    } else {
      topColor = lerpColor(color(190, 65, 105), color(10, 14, 32), (amt - 0.5) * 2.0);
      bottomColor = lerpColor(color(255, 130, 55), color(22, 28, 58), (amt - 0.5) * 2.0);
    }
  } else {
    const amt = cyclePos - 1.0;
    if (amt < 0.5) {
      topColor = lerpColor(color(10, 14, 32), color(210, 100, 60), amt * 2.0);
      bottomColor = lerpColor(color(22, 28, 58), color(255, 170, 85), amt * 2.0);
    } else {
      topColor = lerpColor(color(210, 100, 60), color(55, 135, 215), (amt - 0.5) * 2.0);
      bottomColor = lerpColor(color(255, 170, 85), color(165, 215, 250), (amt - 0.5) * 2.0);
    }
  }

  // Sky gradient (canvas gradient instead of 420 separate lines)
  const ctx = drawingContext;
  ctx.save();
  const g = ctx.createLinearGradient(0, 0, 0, 420);
  g.addColorStop(0, "rgb(" + round(red(topColor)) + "," + round(green(topColor)) + "," + round(blue(topColor)) + ")");
  g.addColorStop(1, "rgb(" + round(red(bottomColor)) + "," + round(green(bottomColor)) + "," + round(blue(bottomColor)) + ")");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 420);
  ctx.restore();

  const sunAngle = map(cyclePos, 0, 2, -HALF_PI, 1.5 * PI);
  const moonAngle = sunAngle + PI;

  const orbitRadiusX = W * 0.48;
  const orbitRadiusY = 270;
  const centerX = W / 2;
  const centerY = 420;

  const sunX = centerX + cos(sunAngle) * orbitRadiusX;
  const sunY = centerY + sin(sunAngle) * orbitRadiusY;

  const moonX = centerX + cos(moonAngle) * orbitRadiusX;
  const moonY = centerY + sin(moonAngle) * orbitRadiusY;

  if (sunY < 435) {
    noStroke();
    const sunAlpha = constrain(map(sunY, 420, 200, 0, 255), 0, 255);
    fill(255, 205, 40, sunAlpha * 0.3);
    ellipse(sunX, sunY, 150, 150);
    fill(255, 220, 80, sunAlpha);
    ellipse(sunX, sunY, 85, 85);
  }

  if (moonY < 435) {
    noStroke();
    const moonAlpha = constrain(map(moonY, 420, 200, 0, 255), 0, 255);
    fill(230, 240, 255, moonAlpha * 0.2);
    ellipse(moonX, moonY, 110, 110);
    fill(245, 245, 230, moonAlpha);
    ellipse(moonX, moonY, 65, 65);
    fill(210, 212, 200, moonAlpha);
    ellipse(moonX - 10, moonY - 8, 14, 14);
    ellipse(moonX + 11, moonY + 9, 10, 10);
  }

  const starAlpha = constrain(map(nightFactor, 0.5, 0.95, 0, 255), 0, 255);
  if (starAlpha > 0) {
    noStroke();
    for (let i = 0; i < starX.length; i++) {
      const twinkle = sin(frameCount * 0.08 + starOffset[i]) * 50 + 205;
      fill(255, 255, 245, twinkle * (starAlpha / 255.0));
      ellipse(starX[i], starY[i], 2.5, 2.5);
    }

    if (random(100) < 1.2 && nightFactor > 0.85) {
      shootingStars.push(new ShootingStar(random(100, W - 100), random(20, 140)));
    }
    for (let i = shootingStars.length - 1; i >= 0; i--) {
      const ss = shootingStars[i];
      ss.update();
      ss.display();
      if (ss.isDead()) shootingStars.splice(i, 1);
    }
  }

  noStroke();
  fill(255, 255, 255, 195 * (1.0 - nightFactor * 0.8));
  for (let i = 0; i < cloudX.length; i++) {
    cloudX[i] += 0.22;
    if (cloudX[i] > W + 140) cloudX[i] = -140;
    drawFluffyCloud(cloudX[i], cloudY[i], cloudScale[i]);
  }

  const rockDay = color(105, 118, 132);
  const rockNight = color(20, 26, 36);
  const currentRock = lerpColor(rockDay, rockNight, nightFactor);

  const snowDay = color(245, 248, 255);
  const snowNight = color(135, 155, 190);
  const currentSnow = lerpColor(snowDay, snowNight, nightFactor);

  noStroke();
  fill(lerpColor(color(135, 145, 158), color(14, 18, 25), nightFactor));
  beginShape();
  vertex(0, 420);
  vertex(60, 280);
  vertex(130, 330);
  vertex(210, 190);
  vertex(290, 260);
  vertex(370, 160);
  vertex(450, 240);
  vertex(530, 140);
  vertex(620, 230);
  vertex(710, 180);
  vertex(800, 420);
  endShape(CLOSE);

  fill(currentRock);
  beginShape();
  vertex(0, 420);
  vertex(90, 250);
  vertex(160, 290);
  vertex(240, 150);
  vertex(310, 220);
  vertex(390, 105);
  vertex(470, 200);
  vertex(550, 120);
  vertex(630, 210);
  vertex(710, 140);
  vertex(800, 420);
  endShape(CLOSE);

  fill(currentSnow);
  beginShape();
  vertex(240, 150); vertex(215, 205); vertex(230, 220); vertex(265, 185);
  endShape(CLOSE);
  beginShape();
  vertex(390, 105); vertex(360, 170); vertex(375, 185); vertex(405, 145); vertex(420, 175);
  endShape(CLOSE);
  beginShape();
  vertex(550, 120); vertex(525, 175); vertex(575, 170);
  endShape(CLOSE);
  beginShape();
  vertex(710, 140); vertex(685, 195); vertex(735, 185);
  endShape(CLOSE);

  fill(lerpColor(color(115, 95, 75), color(28, 22, 18), nightFactor));
  noStroke();
  rect(0, 420, W, 120);

  fill(lerpColor(color(72, 125, 58), color(16, 34, 15), nightFactor));
  beginShape();
  vertex(230, 420);
  vertex(W, 420);
  vertex(W, 540);
  vertex(160, 540);
  endShape(CLOSE);

  drawModernHouse(nightFactor);

  const concreteLight = lerpColor(color(175, 175, 170), color(55, 58, 62), nightFactor);
  const concreteShadow = lerpColor(color(130, 130, 126), color(35, 38, 42), nightFactor);

  noStroke();
  fill(concreteLight);
  rect(185, 400, 235, 10);
  fill(concreteShadow);
  rect(185, 410, 235, 12);

  fill(concreteLight);
  quad(535, 390, 575, 410, 760, 410, 760, 400);
  fill(concreteShadow);
  quad(535, 390, 575, 410, 575, 430, 535, 415);
  rect(575, 410, 185, 20);

  const wind = sin(frameCount * 0.025) * 2.5;
  drawRealisticPine(110, 420, 330, 1.0, wind * 0.6, nightFactor);
  drawRealisticPine(215, 430, 420, 1.25, wind * 0.75, nightFactor);
  drawRealisticPine(740, 420, 380, 1.15, nightFactor * 0.65, nightFactor);

  if (nightFactor > 0.3) {
    const ffAlpha = map(nightFactor, 0.3, 1.0, 0, 220);
    noStroke();
    for (let i = 0; i < fireflyX.length; i++) {
      fireflyX[i] += sin(frameCount * 0.03 + fireflyPhase[i]) * 0.5;
      fireflyY[i] += cos(frameCount * 0.04 + fireflyPhase[i]) * 0.3;
      const glow = (sin(frameCount * 0.12 + fireflyPhase[i]) + 1) * 0.5;
      fill(200, 255, 90, ffAlpha * glow);
      ellipse(fireflyX[i], fireflyY[i], 4, 4);
    }
  }

  // The label follows where we are heading (the original compared targetProgress
  // with 1.0, which gave the wrong text after the third click).
  const headingToNight = (targetProgress % 2) === 1;
  noStroke(); // p5 outlines text when a stroke is active
  fill(lerpColor(color(25), color(235), nightFactor));
  textAlign(CENTER);
  textSize(14);
  const label = headingToNight
    ? "Night Time \u2014 Click anywhere to switch to Day"
    : "Day Time \u2014 Click anywhere to switch to Night";
  text(label, W / 2, 28);
}

function drawModernHouse(night) {
  const darkSteel = lerpColor(color(32, 34, 38), color(14, 15, 18), night);
  const steelHighlight = lerpColor(color(55, 58, 64), color(25, 27, 32), night);
  const cedarWood = lerpColor(color(165, 115, 78), color(68, 45, 30), night);
  const cedarLit = lerpColor(color(185, 130, 88), color(195, 135, 70), night);
  const stonePillar = lerpColor(color(185, 180, 172), color(75, 72, 68), night);

  const glassColor = lerpColor(color(65, 85, 100), color(255, 200, 105), constrain(night * 1.3, 0, 1));
  const interiorWarmth = lerpColor(color(140, 110, 75), color(255, 185, 80), night);

  const siding = night > 0.15 ? cedarLit : cedarWood;

  noStroke();

  fill(darkSteel);
  rect(85, 325, 145, 95);
  drawCedarSiding(165, 337, 48, 70, siding, night);
  fill(glassColor);
  rect(105, 340, 45, 70);

  fill(glassColor);
  rect(230, 290, 190, 130);

  fill(interiorWarmth);
  rect(235, 295, 180, 20);
  fill(stonePillar);
  rect(295, 290, 45, 130);

  fill(darkSteel);
  rect(230, 290, 8, 130);
  rect(287, 290, 8, 130);
  rect(340, 290, 8, 130);
  rect(412, 290, 8, 130);
  rect(230, 310, 190, 6);

  fill(darkSteel);
  rect(215, 275, 210, 22);
  fill(steelHighlight);
  rect(215, 275, 210, 3);

  fill(lerpColor(color(75, 125, 135), color(30, 50, 55), night));
  rect(282, 380, 65, 14, 3);
  rect(245, 385, 25, 12, 3);
  rect(355, 385, 25, 12, 3);

  fill(darkSteel);
  rect(420, 310, 280, 110);

  drawCedarSiding(445, 340, 55, 70, siding, night);
  drawCedarSiding(525, 340, 40, 70, siding, night);
  drawCedarSiding(585, 340, 70, 70, siding, night);

  fill(glassColor);
  rect(425, 330, 16, 45);
  rect(502, 337, 22, 73);

  fill(darkSteel);
  rect(410, 190, 155, 120);

  fill(glassColor);
  rect(430, 220, 68, 80);
  fill(darkSteel);
  rect(462, 220, 4, 80);
  rect(430, 257, 68, 4);

  drawCedarSiding(502, 220, 52, 80, siding, night);

  fill(darkSteel);
  rect(565, 180, 160, 28);
  rect(695, 180, 30, 240);
  rect(410, 300, 305, 12);

  fill(darkSteel);
  rect(395, 187, 175, 25);
  fill(steelHighlight);
  rect(395, 187, 175, 3);

  fill(siding);
  quad(565, 208, 695, 208, 675, 230, 565, 230);
  drawCedarSiding(565, 230, 110, 70, siding, night);

  fill(glassColor);
  rect(605, 247, 22, 35);

  stroke(lerpColor(color(40, 42, 46), color(20, 22, 25), night));
  strokeWeight(2);
  line(422, 277, 695, 277);
  line(422, 277, 422, 300);
  line(495, 277, 495, 300);
  line(565, 277, 565, 300);
  line(630, 277, 630, 300);
  line(695, 277, 695, 300);
  strokeWeight(1);
  line(422, 285, 695, 285);
  line(422, 293, 695, 293);
  noStroke();

  if (night > 0.1) {
    const lightAlpha = map(night, 0.1, 1.0, 0, 220);
    fill(255, 210, 120, lightAlpha * 0.28);
    triangle(450, 212, 425, 300, 475, 300);
    triangle(525, 212, 500, 300, 550, 300);
    triangle(615, 220, 585, 300, 645, 300);
    triangle(470, 312, 440, 405, 500, 405);
    triangle(620, 312, 585, 405, 655, 405);

    fill(255, 240, 180, lightAlpha);
    ellipse(450, 212, 6, 3);
    ellipse(525, 212, 6, 3);
    ellipse(615, 220, 6, 3);
    ellipse(470, 312, 6, 3);
    ellipse(620, 312, 6, 3);
  }
}

function drawCedarSiding(x, y, w, h, baseCol, night) {
  noStroke();
  fill(baseCol);
  rect(x, y, w, h);

  const lineCol = lerpColor(color(115, 75, 48), color(40, 25, 15), night);
  stroke(red(lineCol), green(lineCol), blue(lineCol), 140);
  strokeWeight(1);
  for (let py = y + 5; py < y + h; py += 6) {
    line(x, py, x + w, py);
  }
  noStroke();
}

function drawRealisticPine(x, groundY, treeHeight, scaleVal, tilt, night) {
  push();
  translate(x, groundY);
  rotate(tilt * 0.015);
  scale(scaleVal);

  fill(lerpColor(color(55, 40, 30), color(15, 10, 8), night));
  noStroke();
  rect(-7, -treeHeight * 0.88, 14, treeHeight * 0.88);

  const darkNeedle = lerpColor(color(22, 45, 28), color(8, 16, 11), night);
  const midNeedle = lerpColor(color(35, 65, 40), color(12, 24, 16), night);
  const lightNeedle = lerpColor(color(48, 85, 52), color(18, 34, 22), night);

  const tiers = 14;
  for (let i = 0; i < tiers; i++) {
    const progress = i / tiers;
    const tierY = lerp(-treeHeight * 0.18, -treeHeight * 0.96, progress);
    const tierWidth = lerp(68, 12, progress);
    const tierH = lerp(45, 22, progress);

    const offset = sin(i * 2.5) * 4;

    fill(darkNeedle);
    triangle(-tierWidth + offset, tierY + 8, offset, tierY - tierH - 4, tierWidth + offset, tierY + 8);

    fill(midNeedle);
    triangle(-tierWidth * 0.8 + offset, tierY + 2, offset, tierY - tierH * 0.85, tierWidth * 0.8 + offset, tierY + 2);

    fill(lightNeedle);
    triangle(-tierWidth * 0.5 + offset, tierY - 3, offset, tierY - tierH * 0.5, tierWidth * 0.5 + offset, tierY - 3);
  }
  pop();
}

function drawFluffyCloud(x, y, s) {
  push();
  translate(x, y);
  scale(s);
  noStroke();
  ellipse(0, 0, 90, 38);
  ellipse(32, -12, 70, 45);
  ellipse(60, -2, 60, 36);
  ellipse(-32, 5, 55, 32);
  ellipse(15, 8, 65, 28);
  pop();
}

class ShootingStar {
  constructor(sx, sy) {
    this.x = sx;
    this.y = sy;
    this.speedX = random(-9, -5);
    this.speedY = random(3, 6);
  }

  update() {
    this.x += this.speedX;
    this.y += this.speedY;
  }

  display() {
    stroke(255, 255, 245, 210);
    strokeWeight(2);
    line(this.x, this.y, this.x - this.speedX * 3, this.y - this.speedY * 3);
  }

  isDead() {
    return (this.y > 340 || this.x < 0);
  }
}

// ---------- Input ----------

function switchTime() {
  targetProgress += 1.0;
}

// Mouse. Defining this also stops p5 from calling touchStarted for mouse clicks.
function mousePressed() {
  switchTime();
}

// Touch. Only real touches count.
function touchStarted(e) {
  if (e && e.type && e.type.indexOf("touch") !== 0) return;
  switchTime();
  return false; // stops page scrolling and the browser's delayed "fake" mouse events
}