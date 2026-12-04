
 // Prism Light Beam - p5.js
 // Move mouse/finger vertically to aim the beam.
 // Click/tap to restart.
 // Press N or tap ADD HOLE to create a black hole.
 // Press C or tap CLEAR to remove all black holes.

let photons = [];
let holes = [];

let numParticles = 650;
let prismX;
let prismY;
let prismRadius;
let maxHoles = 6;

let scaleFactor;
let pointerX;
let pointerY;

let controls = {
  add: null,
  clear: null
};

function setup() {
  createCanvas(windowWidth, windowHeight);

  colorMode(HSB, 360, 100, 100, 100);

  calculateLayout();

  background(230, 40, 6);

  pointerX = width / 2;
  pointerY = height / 2;

  for (let i = 0; i < numParticles; i++) {
    photons.push(new Photon());
  }
}

function calculateLayout() {

  scaleFactor = min(width / 900, height / 700);

  prismX = width * 380 / 900;
  prismY = height * 0.5;

  prismRadius = 110 * scaleFactor;

  // On-screen mobile controls
  let buttonWidth = 105 * max(scaleFactor, 0.75);
  let buttonHeight = 36 * max(scaleFactor, 0.75);

  controls.add = {
    x: width - buttonWidth - 15,
    y: height - buttonHeight - 18,
    w: buttonWidth,
    h: buttonHeight
  };

  controls.clear = {
    x: width - buttonWidth - 15,
    y: height - buttonHeight * 2 - 26,
    w: buttonWidth,
    h: buttonHeight
  };
}

function draw() {

  // Fading trails
  blendMode(BLEND);

  noStroke();
  fill(230, 40, 6, 12);
  rect(0, 0, width, height);

  blendMode(ADD);

  // Glowing prism
  for (let r = prismRadius; r > 0; r -= 10 * scaleFactor) {

    let alphaVal = map(r, 0, prismRadius, 4, 0.2);

    fill(200, 30, 90, alphaVal);

    ellipse(
      prismX,
      prismY,
      r * 2,
      r * 2
    );
  }

  // Update black holes
  for (let hole of holes) {
    hole.update();
  }

  // Update and draw photons
  for (let photon of photons) {
    photon.update();
    photon.display();
  }

  // Draw black holes
  blendMode(BLEND);

  for (let hole of holes) {
    hole.display();
  }

  blendMode(ADD);

  // On-screen controls
  drawControls();
}

// ------------------------------------
// PHOTON CLASS
// ------------------------------------

class Photon {

  constructor() {
    this.reset();
  }

  reset() {

    let sourceY = pointerY > 0
      ? pointerY
      : height * 0.5;

    this.x = random(-50, 0) * scaleFactor;

    this.y = sourceY + random(-18, 18) * scaleFactor;

    this.vx = random(5, 8) * scaleFactor;

    this.vy = random(-0.15, 0.15) * scaleFactor;

    this.wave = random(1);

    this.scattered = false;
  }

  update() {

    let d = dist(
      this.x,
      this.y,
      prismX,
      prismY
    );

    // Photon reaches the prism
    if (d < prismRadius && !this.scattered) {

      this.scattered = true;

      let spread = map(
        this.wave,
        0,
        1,
        -0.35,
        0.75
      ) + random(-0.18, 0.18);

      let mouseFactor = map(
        pointerX,
        0,
        width,
        0.7,
        1.3
      );

      let angle = spread * mouseFactor;

      let newVx =
        this.vx * cos(angle) -
        this.vy * sin(angle);

      let newVy =
        this.vx * sin(angle) +
        this.vy * cos(angle);

      let speedScale = random(0.85, 1.05);

      this.vx = newVx * speedScale;
      this.vy = newVy * speedScale;
    }

    // Slight movement variation after scattering
    if (this.scattered) {

      let jitter = random(-0.015, 0.015);

      let newVx =
        this.vx * cos(jitter) -
        this.vy * sin(jitter);

      let newVy =
        this.vx * sin(jitter) +
        this.vy * cos(jitter);

      this.vx = newVx;
      this.vy = newVy;
    }

    // Black hole attraction
    for (let bh of holes) {

      let dx = bh.x - this.x;
      let dy = bh.y - this.y;

      let dd = sqrt(dx * dx + dy * dy);

      // Photon absorbed
      if (dd < bh.r * 0.6) {

        bh.eat();
        this.reset();

        return;
      }

      // Gravitational pull
      if (dd < bh.pull && dd > 0.01) {

        let force =
          bh.r * 0.22 /
          (dd * 0.25 + 6);

        force = min(force, 1.2 * scaleFactor);

        this.vx += dx / dd * force;
        this.vy += dy / dd * force;
      }
    }

    // Limit maximum speed
    let speed = sqrt(
      this.vx * this.vx +
      this.vy * this.vy
    );

    let maxSpeed = 16 * scaleFactor;

    if (speed > maxSpeed) {

      this.vx *= maxSpeed / speed;
      this.vy *= maxSpeed / speed;
    }

    // Move photon
    this.x += this.vx;
    this.y += this.vy;

    // Reset when leaving the screen
    if (
      this.x > width + 20 * scaleFactor ||
      this.y < -20 * scaleFactor ||
      this.y > height + 20 * scaleFactor
    ) {
      this.reset();
    }
  }

  display() {

    if (!this.scattered) {

      stroke(0, 0, 100, 35);
      strokeWeight(2 * scaleFactor);

    } else {

      let hueVal = map(
        this.wave,
        0,
        1,
        0,
        275
      );

      stroke(hueVal, 85, 95, 28);
      strokeWeight(1.8 * scaleFactor);
    }

    line(
      this.x,
      this.y,
      this.x - this.vx * 2.2,
      this.y - this.vy * 2.2
    );
  }
}

// ------------------------------------
// BLACK HOLE CLASS
// ------------------------------------

class BlackHole {

  constructor(x, y) {

    this.x = x;
    this.y = y;

    this.r = 26 * scaleFactor;

    this.spin = random(TWO_PI);

    this.pull = this.r * 9;

    this.eaten = 0;
  }

  update() {

    this.spin += 0.028;

    this.pull = this.r * 9;
  }

  eat() {

    this.eaten++;

    this.r = min(
      this.r + 0.5 * scaleFactor,
      70 * scaleFactor
    );

    this.pull = this.r * 9;
  }

  display() {

    // Black centre
    noStroke();

    fill(0, 0, 0);

    ellipse(
      this.x,
      this.y,
      this.r * 2,
      this.r * 2
    );

    // Glowing outer rings
    noFill();

    for (let i = 3; i >= 1; i--) {

      stroke(48, 25, 100, 4 / i);

      strokeWeight(1.5 * scaleFactor);

      ellipse(
        this.x,
        this.y,
        this.r * 2 + i * 7 * scaleFactor,
        this.r * 2 + i * 7 * scaleFactor
      );
    }

    // Rotating accretion rings
    for (let i = 0; i < 3; i++) {

      let a =
        this.spin * (1 + i * 0.35) +
        i * TWO_PI / 3;

      stroke(
        map(i, 0, 2, 25, 330),
        75,
        100,
        55
      );

      strokeWeight(
        (3.2 - i * 0.7) * scaleFactor
      );

      arc(
        this.x,
        this.y,
        this.r * 2.9,
        this.r * 2.9,
        a,
        a + 1.15
      );

      strokeWeight(1.2 * scaleFactor);

      arc(
        this.x,
        this.y,
        this.r * 2.15,
        this.r * 2.15,
        -a * 0.7,
        -a * 0.7 + 0.7
      );
    }

    noStroke();
  }
}

// ------------------------------------
// CONTROLS
// ------------------------------------

function drawControls() {

  blendMode(BLEND);

  textAlign(CENTER, CENTER);

  textSize(12 * max(scaleFactor, 0.8));

  // Add hole button
  fill(285, 55, 65, 85);

  rect(
    controls.add.x,
    controls.add.y,
    controls.add.w,
    controls.add.h,
    8
  );

  fill(0, 0, 100);

  text(
    "ADD HOLE",
    controls.add.x + controls.add.w / 2,
    controls.add.y + controls.add.h / 2
  );

  // Clear button
  fill(0, 65, 65, 85);

  rect(
    controls.clear.x,
    controls.clear.y,
    controls.clear.w,
    controls.clear.h,
    8
  );

  fill(0, 0, 100);

  text(
    "CLEAR HOLES",
    controls.clear.x + controls.clear.w / 2,
    controls.clear.y + controls.clear.h / 2
  );

  // Instructions
  fill(0, 0, 100, 65);

  textSize(11 * max(scaleFactor, 0.8));

  textAlign(LEFT, CENTER);

  text(
    "MOVE TO AIM  |  TAP TO RESTART",
    15,
    height - 22
  );

  blendMode(ADD);
}

// ------------------------------------
// GAME FUNCTIONS
// ------------------------------------

function addBlackHole(x, y) {

  holes.push(new BlackHole(x, y));

  if (holes.length > maxHoles) {
    holes.shift();
  }
}

function clearHoles() {

  holes = [];
}

function restartBeam() {

  background(230, 40, 6);

  for (let photon of photons) {
    photon.reset();
  }
}

function checkButton(px, py, button) {

  return (
    px >= button.x &&
    px <= button.x + button.w &&
    py >= button.y &&
    py <= button.y + button.h
  );
}

// ------------------------------------
// MOUSE INTERACTION
// ------------------------------------

function mouseMoved() {

  pointerX = mouseX;
  pointerY = mouseY;
}

function mouseDragged() {

  pointerX = mouseX;
  pointerY = mouseY;
}

function mousePressed() {

  pointerX = mouseX;
  pointerY = mouseY;

  if (checkButton(mouseX, mouseY, controls.add)) {

    addBlackHole(pointerX, pointerY);

  } else if (checkButton(mouseX, mouseY, controls.clear)) {

    clearHoles();

  } else {

    restartBeam();
  }

  return false;
}

// ------------------------------------
// TOUCH INTERACTION
// ------------------------------------

function touchMoved() {

  if (touches.length > 0) {

    pointerX = touches[0].x;
    pointerY = touches[0].y;
  }

  return false;
}

function touchStarted() {

  if (touches.length > 0) {

    pointerX = touches[0].x;
    pointerY = touches[0].y;

    if (checkButton(pointerX, pointerY, controls.add)) {

      addBlackHole(pointerX, pointerY);

    } else if (checkButton(pointerX, pointerY, controls.clear)) {

      clearHoles();

    } else {

      restartBeam();
    }
  }

  return false;
}

// ------------------------------------
// KEYBOARD INTERACTION
// ------------------------------------

function keyPressed() {

  if (key === 'n' || key === 'N') {

    addBlackHole(pointerX, pointerY);

  } else if (key === 'c' || key === 'C') {

    clearHoles();
  }
}

// ------------------------------------
// RESPONSIVE RESIZING
// ------------------------------------

function windowResized() {

  resizeCanvas(windowWidth, windowHeight);

  calculateLayout();

  pointerX = width / 2;
  pointerY = height / 2;

  background(230, 40, 6);

  // Keep existing black holes within the new canvas
  for (let bh of holes) {

    bh.x = constrain(bh.x, 0, width);
    bh.y = constrain(bh.y, 0, height);

    bh.r = 26 * scaleFactor;
    bh.pull = bh.r * 9;
  }

  // Reset photons to accommodate the new dimensions
  for (let photon of photons) {
    photon.reset();
  }
}
