
 // Binary Black Hole - Spacetime Funnel & Neon Accretion Vortex
 // p5.js WEBGL version
 //
 // MOUSE:
 // Drag       = Rotate camera
 // Click      = Trigger energy burst
 // Scroll     = Zoom
 // 1, 2, 3    = Change colour palette
 // S          = Save screenshot
 //
 // TOUCH:
 // One finger drag = Rotate camera
 // Two finger pinch = Zoom
 // Tap = Trigger energy burst
 //
 // MOBILE BUTTONS:
 // BURST, PALETTE 1, 2, 3, SAVE

let cols = 68;
let rows = 68;

let scl = 25;
let t = 0;
let burst = 0;

let camPitch = 1.12;
let camYaw = 0;
let camZoom = 170;

let prevX = 0;
let prevY = 0;
let dragged = false;

let palette = 0;

let embers = [];

let numEmbers = 650;

let scaleFactor;

let controls = {};

let touchStartX = 0;
let touchStartY = 0;
let initialPinchDistance = 0;
let pinchZoom = false;

// ------------------------------------
// SETUP
// ------------------------------------

function setup() {

  createCanvas(windowWidth, windowHeight, WEBGL);

  colorMode(HSB, 360, 100, 100, 100);

  calculateLayout();

  for (let i = 0; i < numEmbers; i++) {
    embers.push(new Ember());
  }
}

function calculateLayout() {

  scaleFactor = min(
    width / 1200,
    height / 900
  );

  scaleFactor = max(scaleFactor, 0.15);

  let buttonWidth = min(85 * max(scaleFactor, 0.8), 105);
  let buttonHeight = 34;

  let gap = 7;

  let totalWidth = buttonWidth * 5 + gap * 4;

  let startX = (width - totalWidth) / 2;

  let buttonY = height - buttonHeight - 12;

  controls.burst = {
    x: startX,
    y: buttonY,
    w: buttonWidth,
    h: buttonHeight
  };

  controls.palette1 = {
    x: startX + (buttonWidth + gap),
    y: buttonY,
    w: buttonWidth,
    h: buttonHeight
  };

  controls.palette2 = {
    x: startX + (buttonWidth + gap) * 2,
    y: buttonY,
    w: buttonWidth,
    h: buttonHeight
  };

  controls.palette3 = {
    x: startX + (buttonWidth + gap) * 3,
    y: buttonY,
    w: buttonWidth,
    h: buttonHeight
  };

  controls.save = {
    x: startX + (buttonWidth + gap) * 4,
    y: buttonY,
    w: buttonWidth,
    h: buttonHeight
  };
}

// ------------------------------------
// MAIN DRAW LOOP
// ------------------------------------

function draw() {

  t += 0.025;

  burst *= 0.95;

  background(getBgHue(), 85, 3);

  // Camera positioning
  push();

  translate(
    0,
    height * 0.02,
    camZoom * scaleFactor
  );

  rotateX(camPitch);

  rotateZ(camYaw + t * 0.12);

  scale(scaleFactor);

  // Render scene
  renderSpacetimeFunnel();

  renderBlackHoleAndLensing();

  blendMode(ADD);

  renderPolarJets();

  renderFlameSpirals();

  for (let e of embers) {
    e.update();
    e.render();
  }

  blendMode(BLEND);

  pop();

  // Screen-space controls
  drawControls();
}

// ------------------------------------
// SPACETIME FUNNEL
// ------------------------------------

function renderSpacetimeFunnel() {

  let half = (cols - 1) * scl * 0.5;

  push();

  translate(-half, -half, 0);

  for (let y = 0; y < rows - 1; y++) {

    beginShape(TRIANGLE_STRIP);

    for (let x = 0; x < cols; x++) {

      for (let rowOff = 0; rowOff <= 1; rowOff++) {

        let wx = x * scl - half;

        let wy = (y + rowOff) * scl - half;

        let r = sqrt(wx * wx + wy * wy);

        let ang = atan2(wy, wx);

        // Gravitational well
        let z =
          -(450 + burst * 160) /
          (1 + pow(r / 150, 2)) +

          sin(r * 0.045 - t * 4 + ang * 3) *
          (14 + burst * 35) *
          exp(-r * 0.002);

        let heat = constrain(
          map(z, -400, -25, 1, 0),
          0,
          1
        );

        let fade = constrain(
          map(r, 850, 170, 0, 85),
          0,
          85
        );

        fill(getBgHue(), 90, 3, 96);

        stroke(
          lerp(
            getOuterHue(),
            getHotHue(),
            pow(heat, 1.5)
          ),
          92,
          map(heat, 0, 1, 40, 100),
          fade
        );

        strokeWeight(
          map(heat, 0, 1, 0.65, 1.5)
        );

        vertex(
          x * scl,
          (y + rowOff) * scl,
          z
        );
      }
    }

    endShape();
  }

  pop();
}

// ------------------------------------
// BLACK HOLE AND GRAVITATIONAL LENSING
// ------------------------------------

function renderBlackHoleAndLensing() {

  push();

  translate(0, 0, -100);

  let rCore =
    74 +
    sin(t * 5) * 2.5 +
    burst * 14;

  // Event horizon
  noStroke();

  fill(0, 0, 0, 100);

  sphereDetail(32);

  sphere(rCore);

  // Photon rings and gravitational lensing halo
  blendMode(ADD);

  noFill();

  for (let i = 1; i <= 7; i++) {

    let r = rCore + i * 5;

    stroke(
      lerp(
        getHotHue(),
        getOuterHue(),
        i / 7
      ),
      92,
      100,
      85 - i * 10
    );

    strokeWeight(3.4 - i * 0.35);

    // Equatorial photon ring
    ellipse(
      0,
      0,
      r * 2.15,
      r * 2.15
    );

    // Vertical lensing halo
    push();

    rotateX(HALF_PI - 0.15);

    ellipse(
      0,
      0,
      r * 2.05,
      r * 2.05
    );

    pop();
  }

  blendMode(BLEND);

  pop();
}

// ------------------------------------
// POLAR JETS
// ------------------------------------

function renderPolarJets() {

  push();

  translate(0, 0, -100);

  noStroke();

  for (let dir = -1; dir <= 1; dir += 2) {

    for (let b = 0; b < 3; b++) {

      beginShape(QUAD_STRIP);

      for (let i = 0; i <= 24; i++) {

        let f = i / 24;

        let z =
          dir *
          (
            65 +
            f * (380 + b * 90) *
            (1 + burst * 0.4)
          );

        let w =
          lerp(7 + b * 5, 36 + b * 20, f) +
          sin(f * 14 - t * 10 + b) * 5;

        let tw = f * 4.5 - t * 4 + b;

        fill(
          lerp(getHotHue(), getOuterHue(), f),
          map(f, 0, 1, 25, 95),
          100,
          (1 - f) * (24 - b * 6)
        );

        vertex(
          cos(tw) * w,
          sin(tw) * w,
          z
        );

        vertex(
          -cos(tw) * w,
          -sin(tw) * w,
          z
        );
      }

      endShape();
    }
  }

  pop();
}

// ------------------------------------
// FLAME SPIRALS
// ------------------------------------

function renderFlameSpirals() {

  push();

  translate(0, 0, -95);

  noStroke();

  for (let arm = 0; arm < 14; arm++) {

    push();

    rotateZ(
      TWO_PI / 14 * arm +
      t * (0.8 + burst * 1.5)
    );

    rotateX(
      sin(arm * 0.9 + t * 0.5) * 0.18
    );

    beginShape(TRIANGLE_STRIP);

    for (let i = 0; i <= 60; i++) {

      let f = i / 60;

      let env = sin(f * PI);

      let r =
        76 +
        pow(f, 1.25) * (300 + burst * 240);

      let tw =
        f * (3.9 + burst * 2.4) -
        t * 2.7;

      let wave =
        sin(f * 14 - t * 9.5 + arm) *
        (10 + f * 26);

      let liftZ =
        pow(f, 1.15) * 75 +
        sin(f * 9 - t * 6 + arm) *
        (10 + f * 26);

      let cx = cos(tw) * (r + wave);

      let cy = sin(tw) * (r + wave);

      let hw =
        env * (15 + f * 20 + burst * 12);

      fill(
        lerp(
          getHotHue(),
          getOuterHue(),
          pow(f, 0.85)
        ),
        map(f, 0, 1, 35, 98),
        100,
        env * 36
      );

      vertex(
        cx - sin(tw) * hw,
        cy + cos(tw) * hw,
        liftZ + hw * 0.3
      );

      vertex(
        cx + sin(tw) * hw,
        cy - cos(tw) * hw,
        liftZ - hw * 0.3
      );
    }

    endShape();

    pop();
  }

  pop();
}

// ------------------------------------
// EMBER CLASS
// ------------------------------------

class Ember {

  constructor() {
    this.reset(true);
  }

  reset(init) {

    this.r = init
      ? random(80, 460)
      : random(78, 115);

    this.ang = random(TWO_PI);

    this.zOff = random(-20, 30);

    this.spd = random(1.4, 3.6);

    this.orb = random(0.03, 0.07);

    this.sz = random(1.8, 3.8);
  }

  update() {

    this.r += this.spd * (0.6 + burst * 4.5);

    this.ang +=
      this.orb *
      (1 + burst * 2.5) *
      (230 / max(85, this.r));

    if (this.r > 480 + burst * 250) {
      this.reset(false);
    }
  }

  render() {

    let f = constrain(
      map(this.r, 80, 480, 0, 1),
      0,
      1
    );

    let wellZ =
      -(450 + burst * 160) /
      (1 + pow(this.r / 150, 2));

    let z =
      wellZ +
      22 +
      this.zOff +
      sin(this.ang * 3 + t * 4) *
      (10 + burst * 26);

    stroke(
      lerp(getHotHue(), getOuterHue(), f),
      88,
      100,
      sin(f * PI) * 85
    );

    strokeWeight(this.sz + burst * 1.5);

    point(
      cos(this.ang) * this.r,
      sin(this.ang) * this.r,
      z
    );
  }
}

// ------------------------------------
// COLOUR PALETTES
// ------------------------------------

function getHotHue() {

  if (palette === 0) return 46;
  if (palette === 1) return 185;

  return 52;
}

function getOuterHue() {

  if (palette === 0) return 354;
  if (palette === 1) return 255;

  return 358;
}

function getBgHue() {

  if (palette === 0) return 350;
  if (palette === 1) return 235;

  return 15;
}

function setPalette(value) {

  palette = value;
}

// ------------------------------------
// INTERACTION FUNCTIONS
// ------------------------------------

function triggerBurst() {

  burst = 1.0;
}

function handleControl(px, py) {

  if (checkButton(px, py, controls.burst)) {

    triggerBurst();
    return true;
  }

  if (checkButton(px, py, controls.palette1)) {

    setPalette(0);
    return true;
  }

  if (checkButton(px, py, controls.palette2)) {

    setPalette(1);
    return true;
  }

  if (checkButton(px, py, controls.palette3)) {

    setPalette(2);
    return true;
  }

  if (checkButton(px, py, controls.save)) {

    saveCanvas("singularity", "png");
    return true;
  }

  return false;
}

function checkButton(px, py, btn) {

  return (
    px >= btn.x &&
    px <= btn.x + btn.w &&
    py >= btn.y &&
    py <= btn.y + btn.h
  );
}

// ------------------------------------
// SCREEN SPACE BUTTONS
// ------------------------------------

function drawControls() {

  // WEBGL uses a centred origin.
  // Switch to screen coordinates for the buttons.
  push();

  resetMatrix();

  translate(-width / 2, -height / 2);

  blendMode(BLEND);

  drawButton(controls.burst, "BURST", 15);

  drawButton(controls.palette1, "GOLD", 46);

  drawButton(controls.palette2, "QUASAR", 210);

  drawButton(controls.palette3, "SOLAR", 355);

  drawButton(controls.save, "SAVE", 280);

  // Instructions
  fill(0, 0, 100, 75);

  noStroke();

  textAlign(LEFT, CENTER);

  textSize(constrain(width * 0.012, 9, 12));

  let instructions = width < 600
    ? "DRAG TO ROTATE  |  PINCH TO ZOOM  |  TAP TO BURST"
    : "DRAG: Rotate  |  SCROLL: Zoom  |  CLICK: Energy Burst  |  1-3: Palette  |  S: Save";

  text(
    instructions,
    12,
    20
  );

  pop();
}

function drawButton(btn, label, hue) {

  fill(hue, 75, 60, 85);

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

  textSize(11);

  text(
    label,
    btn.x + btn.w / 2,
    btn.y + btn.h / 2
  );
}

// ------------------------------------
// MOUSE CONTROLS
// ------------------------------------

function mousePressed() {

  prevX = mouseX;
  prevY = mouseY;

  dragged = false;

  return false;
}

function mouseDragged() {

  if (
    dist(mouseX, mouseY, prevX, prevY) > 3
  ) {
    dragged = true;
  }

  // Rotate camera
  camYaw += (mouseX - prevX) * 0.006;

  camPitch = constrain(
    camPitch + (mouseY - prevY) * 0.006,
    0.25,
    1.48
  );

  prevX = mouseX;
  prevY = mouseY;

  return false;
}

function mouseReleased() {

  if (!dragged) {

    if (!handleControl(mouseX, mouseY)) {
      triggerBurst();
    }
  }

  return false;
}

// Mouse wheel zoom
function mouseWheel(event) {

  camZoom = constrain(
    camZoom - event.delta * 0.35,
    -350,
    520
  );

  return false;
}

// ------------------------------------
// TOUCH CONTROLS
// ------------------------------------

function touchStarted() {

  if (touches.length === 1) {

    touchStartX = touches[0].x;
    touchStartY = touches[0].y;

    prevX = touchStartX;
    prevY = touchStartY;

    dragged = false;
    pinchZoom = false;

  } else if (touches.length >= 2) {

    initialPinchDistance = dist(
      touches[0].x,
      touches[0].y,
      touches[1].x,
      touches[1].y
    );

    pinchZoom = true;
    dragged = true;
  }

  return false;
}

function touchMoved() {

  // Two-finger pinch zoom
  if (touches.length >= 2) {

    let currentDistance = dist(
      touches[0].x,
      touches[0].y,
      touches[1].x,
      touches[1].y
    );

    if (initialPinchDistance > 0) {

      let change =
        currentDistance - initialPinchDistance;

      camZoom = constrain(
        camZoom - change * 0.8 / scaleFactor,
        -350,
        520
      );
    }

    initialPinchDistance = currentDistance;

    pinchZoom = true;
    dragged = true;

    return false;
  }

  // One-finger camera rotation
  if (touches.length === 1) {

    let tx = touches[0].x;
    let ty = touches[0].y;

    if (dist(tx, ty, prevX, prevY) > 3) {
      dragged = true;
    }

    camYaw += (tx - prevX) * 0.006;

    camPitch = constrain(
      camPitch + (ty - prevY) * 0.006,
      0.25,
      1.48
    );

    prevX = tx;
    prevY = ty;
  }

  return false;
}

function touchEnded() {

  if (
    touches.length === 0 &&
    !dragged &&
    !pinchZoom
  ) {

    if (!handleControl(touchStartX, touchStartY)) {
      triggerBurst();
    }
  }

  if (touches.length === 0) {
    pinchZoom = false;
  }

  return false;
}

// ------------------------------------
// KEYBOARD CONTROLS
// ------------------------------------

function keyPressed() {

  if (key >= '1' && key <= '3') {

    palette = int(key) - 1;

  } else if (key === 's' || key === 'S') {

    saveCanvas("singularity", "png");
  }
}

// ------------------------------------
// RESPONSIVE RESIZING
// ------------------------------------

function windowResized() {

  resizeCanvas(windowWidth, windowHeight);

  calculateLayout();
}
