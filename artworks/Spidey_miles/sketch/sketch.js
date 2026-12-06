// MILES MORALES WEB SWING - p5.js (responsive + touch friendly)
// Click or tap anywhere to shoot a web there and swing from it.

const DW = 700, DH = 600;           // design size of the original sketch
const groundY = 470;

let milesX, milesY;
let anchorX = 0, anchorY = 0;
let ropeLength = 150;

let swingAngle = 0;
let swingVelocity = 0;
let swinging = false;

const gravity = 0.65;
let bodyTilt = 0;
let armSwing = 0;
let legSwing = 0;

// skyline (generated wide enough to fill any screen shape)
const B_FIRST = -2200, B_COUNT = 110;
let bX = [], bW = [], bH = [], bShade = [];

// stage fitting
let s = 1, ox = 0, oy = 0;
let vx0 = 0, vy0 = 0, vx1 = DW;     // visible area in design coordinates
let lastTouchMs = -10000;

function setup() {
  createCanvas(windowWidth, windowHeight);
  document.body.style.margin = '0';
  document.body.style.overflow = 'hidden';
  document.body.style.touchAction = 'none';
  const c = document.querySelector('canvas');
  if (c) { c.style.display = 'block'; c.style.touchAction = 'none'; }

  milesX = DW / 2.0;
  milesY = groundY - 40;

  for (let i = 0; i < B_COUNT; i++) {
    bX.push(B_FIRST + i * 45);
    bW.push(random(35, 55));
    bH.push(random(180, 390));
    bShade.push(random(25, 55));
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

function draw() {
  // fit the 700x600 scene to the window, anchored to the bottom so the rooftop stays put
  s = min(width / DW, height / DH);
  ox = (width - DW * s) / 2;
  oy = height - DH * s;
  vx0 = -ox / s;
  vx1 = vx0 + width / s;
  vy0 = -oy / s;

  push();
  translate(ox, oy);
  scale(s);

  drawSunsetSky();
  drawCitySkyline();
  drawBalcony();

  // Rooftop
  fill(35, 40, 55);
  noStroke();
  rect(vx0 - 2, groundY + 35, vx1 - vx0 + 4, DH - groundY);

  fill(55, 62, 82);
  rect(vx0 - 2, groundY + 35, vx1 - vx0 + 4, 12);

  // Update swinging physics
  if (swinging) {
    updateSwing();
  }

  // Draw web attached to Miles' raised hand
  if (swinging) {
    drawSwingWeb();
  }

  // Draw articulated Spider-Man
  drawMilesMorales(milesX, milesY, bodyTilt);

  pop();
}

// CLICK / TAP TO SHOOT WEB AND SWING
function shootWeb(px, py) {
  anchorX = (px - ox) / s;
  anchorY = (py - oy) / s;

  const dx = milesX - anchorX;
  const dy = milesY - anchorY;

  ropeLength = dist(milesX, milesY, anchorX, anchorY);

  // Smaller swing radius
  ropeLength = constrain(ropeLength, 100, 190);

  swingAngle = atan2(dx, dy);

  // Start with forward momentum
  swingVelocity = 0.025;

  swinging = true;
}

function mousePressed() {
  if (millis() - lastTouchMs < 800) return false;   // ignore emulated mouse events after a touch
  shootWeb(mouseX, mouseY);
  return false;
}

function touchStarted() {
  lastTouchMs = millis();
  if (touches.length > 0) shootWeb(touches[0].x, touches[0].y);
  return false;
}

function touchMoved() { return false; }

function touchEnded() {
  lastTouchMs = millis();
  return false;
}

// SWING PHYSICS
function updateSwing() {
  const acceleration = -gravity / ropeLength * sin(swingAngle);

  swingVelocity += acceleration;

  // Air resistance
  swingVelocity *= 0.995;

  swingAngle += swingVelocity;

  // Pendulum position
  milesX = anchorX + ropeLength * sin(swingAngle);
  milesY = anchorY + ropeLength * cos(swingAngle);

  // Body leans with swing
  bodyTilt = constrain(swingVelocity * 3.5, -0.65, 0.65);

  // Arms and legs respond to momentum
  armSwing = constrain(swingVelocity * 15, -0.8, 0.8);
  legSwing = constrain(swingVelocity * 10, -0.7, 0.7);
}

// WEB ATTACHED TO SHOOTING HAND
function drawSwingWeb() {
  // Approximate raised right hand position
  const handX = milesX + 42;
  const handY = milesY - 63;

  // Web shadow
  stroke(100, 115, 145, 100);
  strokeWeight(2.5);
  line(anchorX, anchorY, handX, handY);

  // Main filament
  stroke(225, 240, 255);
  strokeWeight(1.3);
  line(anchorX, anchorY, handX, handY);

  // Fine bright fibre
  stroke(255);
  strokeWeight(0.6);
  line(anchorX, anchorY, handX, handY);

  // Anchor
  noStroke();
  fill(240, 250, 255);
  ellipse(anchorX, anchorY, 3, 3);
}

// SUNSET SKY (a vertical gradient that extends above the scene on tall screens)
function drawSunsetSky() {
  const ctx = drawingContext;
  ctx.save();
  const g = ctx.createLinearGradient(0, vy0, 0, DH);
  g.addColorStop(0, 'rgb(30,12,65)');
  g.addColorStop(0.5, 'rgb(190,55,100)');
  g.addColorStop(1, 'rgb(255,175,75)');
  ctx.fillStyle = g;
  ctx.fillRect(vx0 - 2, vy0 - 2, vx1 - vx0 + 4, DH - vy0 + 4);
  ctx.restore();

  // Sun glow
  noStroke();

  fill(255, 210, 120, 25);
  ellipse(540, 250, 190, 190);

  fill(255, 225, 145, 50);
  ellipse(540, 250, 155, 155);

  fill(255, 235, 165);
  ellipse(540, 250, 125, 125);
}

// CITY SKYLINE
function drawCitySkyline() {
  noStroke();

  for (let i = 0; i < bX.length; i++) {
    if (bX[i] + bW[i] < vx0 || bX[i] > vx1) continue;   // off screen

    fill(bShade[i], 20, 45);
    rect(bX[i], DH - bH[i], bW[i], bH[i]);

    fill(255, 200, 100, 120);

    for (let wy = DH - bH[i] + 15; wy < DH - 20; wy += 25) {
      if (Math.trunc(bX[i] + wy) % 3 === 0) {
        rect(bX[i] + 8, wy, 6, 10);
        rect(bX[i] + bW[i] - 14, wy, 6, 10);
      }
    }
  }
}

// BALCONY (extends off the left edge of wide screens)
function drawBalcony() {
  fill(30, 25, 42);
  noStroke();

  rect(vx0 - 2, groundY + 35, 260 - vx0 + 2, DH - (groundY + 35));

  stroke(15, 15, 25);
  strokeWeight(4);

  line(vx0 - 2, groundY - 5, 255, groundY - 5);

  for (let rx = 15 - 25 * ceil((15 - vx0) / 25); rx <= 250; rx += 25) {
    line(rx, groundY - 5, rx, groundY + 35);
  }
}

// MILES MORALES - ARTICULATED BODY
function drawMilesMorales(x, y, tilt) {
  push();

  translate(x, y);

  const black = color(18, 18, 25);
  const red = color(195, 20, 38);
  const shade = color(42, 42, 52);

  stroke(8, 8, 14);
  strokeWeight(3);
  strokeJoin(ROUND);

  // TORSO
  push();
  rotate(tilt);

  fill(black);

  beginShape();
  vertex(-18, -30);
  vertex(18, -30);
  vertex(15, 18);
  vertex(-15, 18);
  endShape(CLOSE);

  // Suit shading
  noStroke();
  fill(shade);

  quad(-15, -26, -5, -22, -5, 10, -13, 14);

  // Red shoulder pattern
  fill(red);

  beginShape();
  vertex(-18, -30);
  vertex(18, -30);
  vertex(14, -18);
  vertex(0, -23);
  vertex(-14, -18);
  endShape(CLOSE);

  // Spider emblem
  stroke(red);
  strokeWeight(2);

  line(0, -17, 0, -3);

  line(-7, -16, -3, -9);
  line(7, -16, 3, -9);

  line(-3, -9, -11, -3);
  line(3, -9, 11, -3);

  line(-3, -7, -8, 2);
  line(3, -7, 8, 2);

  pop();

  // LEFT ARM
  push();

  translate(-17, -25);
  rotate(-0.5 - armSwing * 0.5);

  drawLimb(black, red, 24, 13);

  // Elbow joint
  fill(black);
  ellipse(24, 0, 11, 11);

  translate(24, 0);
  rotate(-0.5 + armSwing * 0.3);

  drawLimb(black, red, 22, 10);

  // Hand
  fill(black);
  ellipse(23, 0, 10, 10);

  pop();

  // RIGHT ARM - WEB SHOOTING
  push();

  translate(17, -25);
  rotate(-1.1 + armSwing * 0.35);

  drawLimb(black, red, 25, 13);

  // Elbow joint
  fill(black);
  ellipse(25, 0, 11, 11);

  translate(25, 0);
  rotate(0.3 - armSwing * 0.4);

  drawLimb(black, red, 22, 10);

  // Web shooter cuff
  fill(red);
  noStroke();

  rect(16, -5, 7, 10, 2);

  // Hand
  fill(black);
  stroke(8);

  ellipse(24, 0, 11, 11);

  // Shooting fingers
  stroke(red);
  strokeWeight(2);

  line(25, -3, 33, -8);
  line(25, 3, 33, 8);

  pop();

  // LEFT LEG
  push();

  translate(-10, 16);
  rotate(0.65 + legSwing);

  drawLimb(black, red, 29, 15);

  // Knee
  fill(black);
  ellipse(29, 0, 13, 13);

  translate(29, 0);
  rotate(-0.8 + legSwing * 0.5);

  drawLimb(black, red, 27, 12);

  // Boot
  fill(red);
  rect(25, -6, 15, 12, 3);

  pop();

  // RIGHT LEG
  push();

  translate(10, 16);
  rotate(-0.5 - legSwing);

  drawLimb(black, red, 29, 15);

  // Knee
  fill(black);
  ellipse(29, 0, 13, 13);

  translate(29, 0);
  rotate(0.8 - legSwing * 0.5);

  drawLimb(black, red, 27, 12);

  // Boot
  fill(red);
  rect(25, -6, 15, 12, 3);

  pop();

  // HEAD
  push();

  translate(0, -48);

  // Head counter-rotates slightly
  rotate(-tilt * 0.45);

  fill(black);
  stroke(8);
  strokeWeight(3);

  ellipse(0, 0, 31, 38);

  // Mask web pattern
  stroke(red);
  strokeWeight(1.2);

  line(0, -19, 0, 19);
  line(-15, 0, 15, 0);

  line(-11, -14, 11, 14);
  line(-11, 14, 11, -14);

  // Eyes
  fill(245, 250, 255);
  stroke(red);
  strokeWeight(2.5);

  beginShape();
  vertex(-3, 1);
  bezierVertex(-8, -7, -14, -7, -14, -1);
  bezierVertex(-13, 5, -7, 7, -3, 1);
  endShape(CLOSE);

  beginShape();
  vertex(3, 1);
  bezierVertex(8, -7, 14, -7, 14, -1);
  bezierVertex(13, 5, 7, 7, 3, 1);
  endShape(CLOSE);

  pop();

  pop();
}

// FLEXIBLE LIMB DRAWING
function drawLimb(black, red, len, thick) {
  fill(black);
  stroke(8);
  strokeWeight(3);

  beginShape();

  vertex(0, -thick * 0.5);
  vertex(len * 0.8, -thick * 0.35);
  vertex(len, 0);
  vertex(len * 0.8, thick * 0.35);
  vertex(0, thick * 0.5);

  endShape(CLOSE);

  // Red suit stripe
  stroke(red);
  strokeWeight(2);

  line(2, 0, len * 0.75, 0);
}