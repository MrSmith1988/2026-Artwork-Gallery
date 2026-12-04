
 // Binary Black Hole Merger & Neon Accretion Vortex
 // p5.js version
 //
 // MOVE / TOUCH: Steer gravity
 // LEFT CLICK: Trigger merger
 // RIGHT CLICK: Inject plasma
 // SPACE: Change neon palette
 // R: Reset particles

let numParticles = 550;
let particles = [];

let orbitAngle = 0;
let orbitRadius = 190;
let baseOrbitRadius = 190;
let orbitSpeed = 0.024;

let merging = false;

let bh1, bh2, center;

let paletteMode = 0;
let waves = [];

let scaleFactor;
let pointerX;
let pointerY;

let controls = {};

function setup() {
  createCanvas(windowWidth, windowHeight);

  colorMode(HSB, 360, 100, 100, 100);

  calculateLayout();

  center = createVector(width * 0.5, height * 0.5);

  bh1 = createVector();
  bh2 = createVector();

  updateBlackHolePositions();

  pointerX = width / 2;
  pointerY = height / 2;

  background(245, 65, 5);

  for (let i = 0; i < numParticles; i++) {
    particles.push(new Particle());
  }
}

function calculateLayout() {

  scaleFactor = min(width / 1280, height / 720);

  scaleFactor = max(scaleFactor, 0.15);

  // Responsive control buttons
  let buttonWidth = min(width / 4 - 8, 115);
  let buttonHeight = 36;

  let totalWidth = buttonWidth * 4 + 12 * 3;
  let startX = (width - totalWidth) / 2;

  let buttonY = height - buttonHeight - 12;

  controls.merge = {
    x: startX,
    y: buttonY,
    w: buttonWidth,
    h: buttonHeight
  };

  controls.plasma = {
    x: startX + buttonWidth + 12,
    y: buttonY,
    w: buttonWidth,
    h: buttonHeight
  };

  controls.palette = {
    x: startX + (buttonWidth + 12) * 2,
    y: buttonY,
    w: buttonWidth,
    h: buttonHeight
  };

  controls.reset = {
    x: startX + (buttonWidth + 12) * 3,
    y: buttonY,
    w: buttonWidth,
    h: buttonHeight
  };
}

// ------------------------------------
// MAIN DRAW LOOP
// ------------------------------------

function draw() {

  // Deep space motion-blur trail
  blendMode(BLEND);

  noStroke();
  fill(245, 65, 5, 24);
  rect(0, 0, width, height);

  // Smoothly pull the binary system toward pointer
  let targetCenter = createVector(
    lerp(width * 0.5, pointerX, 0.35),
    lerp(height * 0.5, pointerY, 0.35)
  );

  center.lerp(targetCenter, 0.06);

  // Handle spiral merger or steady binary orbit
  if (merging) {

    orbitRadius = lerp(orbitRadius, 0, 0.045);

    orbitSpeed = map(
      orbitRadius,
      0,
      baseOrbitRadius,
      0.16,
      0.025
    );

    if (orbitRadius < 4 * scaleFactor) {

      // Supernova burst!
      waves.push(
        new Shockwave(center.x, center.y, true)
      );

      for (let p of particles) {

        let blast = p5.Vector.sub(p.pos, center);

        if (blast.mag() > 0) {

          blast.normalize().mult(
            random(8, 22) * scaleFactor
          );

          p.vel.add(blast);
        }
      }

      merging = false;

      orbitRadius = baseOrbitRadius * 1.35;
    }

  } else {

    orbitRadius = lerp(
      orbitRadius,
      baseOrbitRadius,
      0.02
    );

    orbitSpeed = lerp(orbitSpeed, 0.024, 0.03);
  }

  orbitAngle += orbitSpeed;

  updateBlackHolePositions();

  // Additive glow for plasma and energy
  blendMode(ADD);

  drawEnergyBridge();

  // Update and render particles
  for (let p of particles) {
    p.update();
    p.display();
  }

  // Render shockwaves
  for (let i = waves.length - 1; i >= 0; i--) {

    let w = waves[i];

    w.update();
    w.display();

    if (w.done()) {
      waves.splice(i, 1);
    }
  }

  // Draw black holes
  drawBlackHole(bh1, getHueA());
  drawBlackHole(bh2, getHueB());

  // HUD and controls
  blendMode(BLEND);

  drawHUD();
  drawControls();
}

// ------------------------------------
// BLACK HOLE POSITIONS
// ------------------------------------

function updateBlackHolePositions() {

  let currentRadius = orbitRadius * scaleFactor;

  bh1.set(
    center.x + cos(orbitAngle) * currentRadius,
    center.y + sin(orbitAngle) * currentRadius
  );

  bh2.set(
    center.x + cos(orbitAngle + PI) * currentRadius,
    center.y + sin(orbitAngle + PI) * currentRadius
  );
}

// ------------------------------------
// ENERGY BRIDGE
// ------------------------------------

function drawEnergyBridge() {

  let d = p5.Vector.dist(bh1, bh2);

  let strands = 14;

  noFill();

  for (let s = 0; s < strands; s++) {

    let t = map(s, 0, strands, -1, 1);

    let hue = lerp(
      getHueA(),
      getHueB(),
      (t + 1) * 0.5
    );

    stroke(hue, 90, 100, 18);
    strokeWeight(1.5 * scaleFactor);

    // S-curve plasma filament
    let perp = createVector(
      -(bh2.y - bh1.y),
      bh2.x - bh1.x
    );

    perp.normalize().mult(
      sin(frameCount * 0.08 + s) * (d * 0.22) * t
    );

    let ctrl1 = p5.Vector.lerp(bh1, bh2, 0.33).add(perp);

    let ctrl2 = p5.Vector.lerp(bh1, bh2, 0.66).sub(perp);

    bezier(
      bh1.x, bh1.y,
      ctrl1.x, ctrl1.y,
      ctrl2.x, ctrl2.y,
      bh2.x, bh2.y
    );
  }
}

// ------------------------------------
// BLACK HOLE RENDERING
// ------------------------------------

function drawBlackHole(pos, hue) {

  blendMode(ADD);

  noStroke();

  // Outer neon photon ring glow
  for (
    let r = 75 * scaleFactor;
    r > 26 * scaleFactor;
    r -= 8 * scaleFactor
  ) {

    let alpha = map(
      r,
      26 * scaleFactor,
      75 * scaleFactor,
      28,
      0
    );

    fill(hue, 95, 100, alpha);

    ellipse(pos.x, pos.y, r * 2, r * 2);
  }

  // Bright accretion rim
  stroke(hue, 40, 100, 90);
  strokeWeight(2.5 * scaleFactor);
  noFill();

  ellipse(
    pos.x,
    pos.y,
    54 * scaleFactor,
    54 * scaleFactor
  );

  // Event horizon
  blendMode(BLEND);

  noStroke();
  fill(0, 0, 0, 100);

  ellipse(
    pos.x,
    pos.y,
    50 * scaleFactor,
    50 * scaleFactor
  );

  blendMode(ADD);
}

// ------------------------------------
// PALETTE HELPERS
// ------------------------------------

function getHueA() {

  if (paletteMode === 0) return 188;
  if (paletteMode === 1) return 280;

  return 35;
}

function getHueB() {

  if (paletteMode === 0) return 320;
  if (paletteMode === 1) return 115;

  return 195;
}

function changePalette() {

  paletteMode = (paletteMode + 1) % 3;
}

// ------------------------------------
// PARTICLE CLASS
// ------------------------------------

class Particle {

  constructor() {
    this.pos = createVector();
    this.prevPos = createVector();
    this.vel = createVector();

    this.reset();
  }

  reset() {

    let owner = random(1) > 0.5 ? 0 : 1;

    let host = owner === 0 ? bh1 : bh2;

    if (host.mag() === 0) {
      host = center;
    }

    let angle = random(TWO_PI);

    let d = random(45, 340) * scaleFactor;

    this.pos.set(
      host.x + cos(angle) * d,
      host.y + sin(angle) * d
    );

    this.prevPos.set(this.pos);

    // Tangential orbital velocity
    this.vel.set(
      -sin(angle),
      cos(angle)
    );

    this.vel.mult(
      random(3.5, 7.5) * scaleFactor
    );

    this.hueOffset = random(-18, 18);

    this.size = random(1.2, 3.0) * scaleFactor;
  }

  spawnAt(x, y) {

    this.pos.set(x, y);
    this.prevPos.set(x, y);

    this.vel = p5.Vector.random2D().mult(
      random(2, 6) * scaleFactor
    );
  }

  update() {

    this.prevPos.set(this.pos);

    // Gravity and rotational swirl from both black holes
    this.applyGravity(bh1, 1650);
    this.applyGravity(bh2, 1650);

    // Slight drag to stabilise orbits
    this.vel.mult(0.988);

    this.vel.limit(18 * scaleFactor);

    this.pos.add(this.vel);

    // Respawn when swallowed or flung off-screen
    if (
      p5.Vector.dist(this.pos, bh1) < 25 * scaleFactor ||
      p5.Vector.dist(this.pos, bh2) < 25 * scaleFactor ||
      this.pos.x < -150 * scaleFactor ||
      this.pos.x > width + 150 * scaleFactor ||
      this.pos.y < -150 * scaleFactor ||
      this.pos.y > height + 150 * scaleFactor
    ) {
      this.reset();
    }
  }

  applyGravity(bh, strength) {

    let pull = p5.Vector.sub(bh, this.pos);

    let d = constrain(
      pull.mag(),
      32 * scaleFactor,
      500 * scaleFactor
    );

    pull.normalize();

    // Scale gravitational strength with screen dimensions
    let scaledStrength = strength * scaleFactor * scaleFactor * scaleFactor;

    let accel = scaledStrength / (d * d);

    // Centripetal pull
    this.vel.add(
      p5.Vector.mult(pull, accel)
    );

    // Frame-dragging swirl
    let swirl = createVector(
      -pull.y,
      pull.x
    );

    this.vel.add(
      p5.Vector.mult(swirl, accel * 1.45)
    );
  }

  display() {

    // Colour depends on the nearest black hole
    let d1 = p5.Vector.dist(this.pos, bh1);
    let d2 = p5.Vector.dist(this.pos, bh2);

    let blendFactor = constrain(
      d1 / (d1 + d2 + 0.01),
      0,
      1
    );

    let hue = (
      lerp(getHueA(), getHueB(), blendFactor) +
      this.hueOffset + 360
    ) % 360;

    // Faster particles glow hotter
    let speed = this.vel.mag();

    let sat = map(
      speed,
      2 * scaleFactor,
      16 * scaleFactor,
      95,
      45
    );

    let alpha = map(
      speed,
      1 * scaleFactor,
      16 * scaleFactor,
      40,
      95
    );

    stroke(hue, sat, 100, alpha);

    strokeWeight(this.size);

    line(
      this.prevPos.x,
      this.prevPos.y,
      this.pos.x,
      this.pos.y
    );
  }
}

// ------------------------------------
// SHOCKWAVE CLASS
// ------------------------------------

class Shockwave {

  constructor(x, y, supernova) {

    this.x = x;
    this.y = y;

    this.r = 15 * scaleFactor;

    this.isSupernova = supernova;

    this.maxR = (
      supernova ? 750 : 250
    ) * scaleFactor;

    this.hue = getHueA();
  }

  update() {

    this.r += (
      this.isSupernova ? 16 : 9
    ) * scaleFactor;
  }

  display() {

    noFill();

    let alpha = map(
      this.r,
      15 * scaleFactor,
      this.maxR,
      this.isSupernova ? 95 : 70,
      0
    );

    stroke(this.hue, 70, 100, alpha);

    strokeWeight(
      (this.isSupernova ? 5 : 2.5) * scaleFactor
    );

    ellipse(
      this.x,
      this.y,
      this.r * 2,
      this.r * 2
    );

    if (this.isSupernova) {

      stroke(
        getHueB(),
        85,
        100,
        alpha * 0.8
      );

      strokeWeight(3 * scaleFactor);

      ellipse(
        this.x,
        this.y,
        this.r * 1.5,
        this.r * 1.5
      );
    }
  }

  done() {
    return this.r >= this.maxR;
  }
}

// ------------------------------------
// INTERACTION FUNCTIONS
// ------------------------------------

function triggerMerger() {

  merging = true;

  waves.push(
    new Shockwave(pointerX, pointerY, false)
  );
}

function injectPlasma() {

  for (let i = 0; i < 40; i++) {

    let idx = floor(random(numParticles));

    particles[idx].spawnAt(
      pointerX + random(-25, 25) * scaleFactor,
      pointerY + random(-25, 25) * scaleFactor
    );
  }
}

function resetParticles() {

  for (let p of particles) {
    p.reset();
  }

  waves = [];

  merging = false;

  orbitRadius = baseOrbitRadius;
  orbitSpeed = 0.024;
}

// ------------------------------------
// BUTTONS
// ------------------------------------

function drawControls() {

  blendMode(BLEND);

  drawButton(controls.merge, "MERGE", 320);
  drawButton(controls.plasma, "PLASMA", 195);
  drawButton(controls.palette, "PALETTE", 280);
  drawButton(controls.reset, "RESET", 15);
}

function drawButton(btn, label, hue) {

  fill(hue, 65, 55, 85);

  noStroke();

  rect(
    btn.x,
    btn.y,
    btn.w,
    btn.h,
    7
  );

  fill(0, 0, 100);

  textAlign(CENTER, CENTER);

  textSize(11 * max(scaleFactor, 0.8));

  text(
    label,
    btn.x + btn.w / 2,
    btn.y + btn.h / 2
  );
}

function checkButton(px, py, btn) {

  return (
    px >= btn.x &&
    px <= btn.x + btn.w &&
    py >= btn.y &&
    py <= btn.y + btn.h
  );
}

function handleButtonInput(px, py) {

  if (checkButton(px, py, controls.merge)) {

    triggerMerger();
    return true;

  } else if (checkButton(px, py, controls.plasma)) {

    injectPlasma();
    return true;

  } else if (checkButton(px, py, controls.palette)) {

    changePalette();
    return true;

  } else if (checkButton(px, py, controls.reset)) {

    resetParticles();
    return true;
  }

  return false;
}

// ------------------------------------
// HUD
// ------------------------------------

function drawHUD() {

  fill(0, 0, 100, 65);

  noStroke();

  textAlign(LEFT, CENTER);

  textSize(constrain(width * 0.012, 9, 13));

  let instructions = width < 650
    ? "MOVE TO STEER  |  TAP TO MERGE"
    : "MOVE: Steer gravity  |  LEFT CLICK: Merger  |  RIGHT CLICK: Plasma  |  SPACE: Palette  |  R: Reset";

  text(
    instructions,
    15,
    20
  );

  blendMode(BLEND);
}

// ------------------------------------
// MOUSE CONTROLS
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

  // Check on-screen controls first
  if (handleButtonInput(mouseX, mouseY)) {
    return false;
  }

  if (mouseButton === RIGHT) {

    injectPlasma();

  } else {

    triggerMerger();
  }

  return false;
}

// Prevent browser context menu on right-click
function contextMenu() {
  return false;
}

// ------------------------------------
// TOUCH CONTROLS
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

    // Check buttons
    if (handleButtonInput(pointerX, pointerY)) {
      return false;
    }

    // Tapping outside buttons triggers merger
    triggerMerger();
  }

  return false;
}

// ------------------------------------
// KEYBOARD CONTROLS
// ------------------------------------

function keyPressed() {

  if (key === ' ') {

    changePalette();

  } else if (key === 'r' || key === 'R') {

    resetParticles();
  }
}

// ------------------------------------
// RESPONSIVE RESIZING
// ------------------------------------

function windowResized() {

  resizeCanvas(windowWidth, windowHeight);

  calculateLayout();

  center.set(width / 2, height / 2);

  pointerX = width / 2;
  pointerY = height / 2;

  orbitRadius = baseOrbitRadius;

  merging = false;

  waves = [];

  updateBlackHolePositions();

  background(245, 65, 5);

  for (let p of particles) {
    p.reset();
  }
}
