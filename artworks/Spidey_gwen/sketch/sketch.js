
/**
 * GWEN – SUNSET SWING
 * Interactive web-swinging animation.
 *
 * Responsive p5.js conversion.
 * Click or tap to swing towards a destination.
 */

const BASE_W = 600;
const BASE_H = 400;

let gwenX = 190;
let gwenY = 230;
let angle = 0;

let swinging = false;
let webFade = 0;

let ax, ay;
let r0, r1, a0, a1;

let t = 0;
let dur = 40;
let flipDir = 0;

let tx, ty;
let markerLife = 0;

let bX = [];
let bW = [];
let bH = [];
let bShade = [];

let trail = [];

let canvasScale = 1;
let offsetX = 0;
let offsetY = 0;

function setup() {
  createCanvas(windowWidth, windowHeight);

  for (let x = 0; x < BASE_W / 45 + 1; x++) {
    bX[x] = x * 45;
    bW[x] = random(35, 55);
    bH[x] = random(120, 260);
    bShade[x] = random(25, 55);
  }
}

function draw() {
  canvasScale = min(width / BASE_W, height / BASE_H);

  offsetX = (width - BASE_W * canvasScale) / 2;
  offsetY = (height - BASE_H * canvasScale) / 2;

  background(25, 15, 40);

  push();

  translate(offsetX, offsetY);
  scale(canvasScale);

  drawSunsetSky();
  drawCitySkyline();
  drawBalcony();

  updateGwen();

  drawMarker();

  if (swinging) {
    drawMotionTrail();
  }

  if (webFade > 0) {
    drawWebs();
  }

  drawGwen(
    gwenX,
    gwenY,
    angle,
    swinging || webFade > 0,
    99
  );

  pop();
}

// ================= INTERACTION =================

function mousePressed() {
  let logicalX = (mouseX - offsetX) / canvasScale;
  let logicalY = (mouseY - offsetY) / canvasScale;

  // Ignore clicks outside the canvas.
  if (
    logicalX < 0 ||
    logicalX > BASE_W ||
    logicalY < 0 ||
    logicalY > BASE_H
  ) {
    return false;
  }

  startSwing(logicalX, logicalY);

  return false;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

// ================= SWINGING =================

function startSwing(x, y) {
  tx = constrain(x, 30, BASE_W - 30);
  ty = constrain(y, 90, BASE_H - 70);

  markerLife = 1;

  let sx = gwenX;
  let sy = gwenY;

  let L = dist(sx, sy, tx, ty);

  if (L < 20) return;

  // Anchor stays on screen.
  ax = (sx + tx) / 2;

  ay = constrain(
    min(sy, ty) - (60 + L * 0.3),
    20,
    min(sy, ty) - 40
  );

  r0 = dist(ax, ay, sx, sy);
  r1 = dist(ax, ay, tx, ty);

  a0 = atan2(sy - ay, sx - ax);
  a1 = atan2(ty - ay, tx - ax);

  // Start from a clean angle.
  angle = angle % TWO_PI;

  if (angle > PI) angle -= TWO_PI;
  if (angle < -PI) angle += TWO_PI;

  dur = 30 + L * 0.12;

  t = 0;

  flipDir = L > 250
    ? (tx > sx ? 1 : -1)
    : 0;

  swinging = true;
  webFade = 1;

  trail = [];
}

function updateGwen() {
  if (swinging) {
    t += 1.0 / dur;

    let k = min(t, 1);

    let e = k * k * (3 - 2 * k);

    let a = lerp(a0, a1, e);
    let r = lerp(r0, r1, e);

    gwenX = ax + r * cos(a);
    gwenY = ay + r * sin(a);

    angle = (a - HALF_PI) * 0.7
      + flipDir * TWO_PI * e;

    trail.push({
      x: gwenX,
      y: gwenY,
      angle: angle
    });

    if (trail.length > 8) {
      trail.shift();
    }

    if (t >= 1) {
      swinging = false;

      angle = angle % TWO_PI;

      if (angle > PI) angle -= TWO_PI;
      if (angle < -PI) angle += TWO_PI;
    }

  } else {
    // Retract the web and straighten the character.
    webFade = max(0, webFade - 0.06);

    angle = lerp(angle, 0, 0.15);

    if (trail.length > 0) {
      trail.shift();
    }
  }
}

// ================= WEB STRANDS =================

function strand(x1, y1, x2, y2, sag, wob) {
  let dx = x2 - x1;
  let dy = y2 - y1;

  let len = sqrt(dx * dx + dy * dy) + 0.001;

  let nx = -dy / len;
  let ny = dx / len;

  let off = sag + wob * sin(frameCount * 0.6);

  noFill();

  bezier(
    x1, y1,

    lerp(x1, x2, 0.33) + nx * off,
    lerp(y1, y2, 0.33) + ny * off,

    lerp(x1, x2, 0.66) - nx * off * 0.6,
    lerp(y1, y2, 0.66) - ny * off * 0.6,

    x2, y2
  );
}

function drawWebs() {
  let cosA = cos(angle);
  let sinA = sin(angle);

  let lhx = gwenX + (-14 * cosA - (-26) * sinA);
  let lhy = gwenY + (-14 * sinA + (-26) * cosA);

  let rhx = gwenX + (14 * cosA - (-26) * sinA);
  let rhy = gwenY + (14 * sinA + (-26) * cosA);

  let grow, sag, wob;

  if (swinging) {
    grow = min(1.0, t * 6);
    sag = 10 * sin(t * PI);
    wob = (1 - grow) * 35 + 3;

  } else {
    grow = webFade;
    sag = 25 * (1 - webFade);
    wob = 12 * (1 - webFade);
  }

  let lx = lerp(lhx, ax, grow);
  let ly = lerp(lhy, ay, grow);

  let rx = lerp(rhx, ax, grow);
  let ry = lerp(rhy, ay, grow);

  stroke(
    255,
    255,
    255,
    235 * (swinging ? 1 : webFade)
  );

  strokeWeight(2.5);

  strand(lhx, lhy, lx, ly, sag, wob);
  strand(rhx, rhy, rx, ry, -sag, wob);

  // Sticky dot at the anchor.
  if (grow > 0.9) {
    noStroke();

    fill(
      255,
      255,
      255,
      230 * (swinging ? 1 : webFade)
    );

    ellipse(ax, ay, 9, 9);
  }
}

// ================= DESTINATION MARKER =================

function drawMarker() {
  if (markerLife > 0) {
    noFill();

    stroke(255, 255, 255, 200 * markerLife);
    strokeWeight(2);

    let s = 50 * (1.2 - markerLife);

    ellipse(tx, ty, s, s);

    markerLife -= 0.04;
  }
}

// ================= MOTION TRAIL =================

function drawMotionTrail() {
  noStroke();

  for (let i = 0; i < trail.length; i++) {
    let p = trail[i];

    let alpha = map(i, 0, trail.length, 10, 90);

    if (i % 2 === 0) {
      fill(230, 45, 130, alpha);
    } else {
      fill(45, 210, 200, alpha);
    }

    ellipse(p.x, p.y, 26, 26);
  }
}

// ================= SUNSET SKY =================

function drawSunsetSky() {
  let topColor = color(45, 20, 80);
  let midColor = color(220, 75, 95);
  let botColor = color(255, 190, 80);

  for (let y = 0; y < BASE_H; y++) {
    let inter = map(y, 0, BASE_H, 0, 1);

    let c = inter < 0.5
      ? lerpColor(topColor, midColor, inter * 2)
      : lerpColor(midColor, botColor, (inter - 0.5) * 2);

    stroke(c);
    line(0, y, BASE_W, y);
  }

  noStroke();

  fill(255, 230, 140, 200);
  ellipse(440, 230, 110, 110);
}

// ================= CITY SKYLINE =================

function drawCitySkyline() {
  noStroke();

  for (let i = 0; i < bX.length; i++) {
    fill(bShade[i], 20, 45);

    rect(
      bX[i],
      BASE_H - bH[i],
      bW[i],
      bH[i]
    );

    fill(255, 210, 120, 120);

    for (
      let wy = BASE_H - bH[i] + 15;
      wy < BASE_H - 20;
      wy += 25
    ) {
      if (int(bX[i] + wy) % 3 === 0) {
        rect(bX[i] + 8, wy, 6, 10);

        rect(
          bX[i] + bW[i] - 14,
          wy,
          6,
          10
        );
      }
    }
  }
}

// ================= BALCONY =================

function drawBalcony() {
  fill(35, 30, 45);
  noStroke();

  rect(0, 290, 250, 110);

  stroke(20, 18, 30);
  strokeWeight(4);

  line(0, 250, 245, 250);

  for (let rx = 15; rx <= 240; rx += 25) {
    line(rx, 250, rx, 290);
  }
}

// ================= CHARACTER =================

function drawGwen(x, y, a, airborne, timer) {
  push();

  translate(x, y);
  rotate(a);

  noStroke();

  // Legs
  fill(25, 25, 35);

  if (!airborne) {
    rect(-11, 22, 8, 38, 4);
    rect(3, 22, 8, 38, 4);

    fill(45, 210, 200);

    rect(-12, 54, 10, 6, 2);
    rect(2, 54, 10, 6, 2);

  } else {
    push();

    rotate(-0.15);

    rect(-11, 20, 8, 36, 4);

    fill(45, 210, 200);
    rect(-12, 52, 10, 6, 2);

    pop();

    push();

    rotate(0.25);

    fill(25, 25, 35);
    rect(3, 16, 8, 34, 4);

    fill(45, 210, 200);
    rect(2, 46, 10, 6, 2);

    pop();
  }

  // Torso
  fill(245, 245, 250);
  rect(-13, -5, 26, 30, 8);

  fill(25, 25, 35);
  rect(-13, 2, 5, 22, 3);
  rect(8, 2, 5, 22, 3);

  // Arms
  fill(245, 245, 250);

  if (!airborne) {
    rect(-19, -2, 6, 26, 3);
    rect(13, -2, 6, 26, 3);

  } else {
    push();

    rotate(-0.2);
    rect(-16, -28, 6, 26, 3);

    pop();

    push();

    rotate(0.2);
    rect(10, -28, 6, 26, 3);

    pop();
  }

  // Hood and mask
  fill(245, 245, 250);
  ellipse(0, -18, 30, 32);

  fill(230, 45, 130);
  ellipse(0, -17, 22, 24);

  fill(250, 250, 255);
  ellipse(0, -17, 19, 21);

  // Eyes
  fill(230, 45, 130);

  ellipse(-5, -18, 8, 5);
  ellipse(5, -18, 8, 5);

  fill(255);

  ellipse(-5, -18, 5, 3);
  ellipse(5, -18, 5, 3);

  pop();
}
