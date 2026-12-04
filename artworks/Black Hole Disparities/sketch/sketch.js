// Binary Black Hole - Spacetime Funnel & Neon Accretion Vortex
// p5.js WEBGL version (optimised)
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
//
// PERFORMANCE NOTES:
// - pixelDensity(1) avoids rendering at retina resolution.
// - The funnel is a coarse grid: heights computed once per frame, a dark
//   unstroked surface, and glowing grid lines drawn as line strips.
// - Embers are NOT drawn through p5's WEBGL shape system (that was the
//   per-ember overhead). They are projected by hand and drawn with the fast
//   native 2D canvas onto a small overlay, which is composited additively.

// ------------------------------------
// TUNING
// ------------------------------------

let cols = 48;
let rows = 48;
let scl = 1675 / (cols - 1);   // keeps the funnel the same overall size

const NUM_EMBERS = 650;
const EMBER_STYLE_STEPS = 32;
const EMBER_LAYER_SCALE = 0.5; // 0.5 = overlay at half resolution (faster)

// ------------------------------------
// STATE
// ------------------------------------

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
let zGrid = [];

let uiLayer;

let scaleFactor = 1;

let controls = {};

let touchStartX = 0;
let touchStartY = 0;
let initialPinchDistance = 0;
let pinchZoom = false;

// Ember overlay
let emberLayer;
let emberStyles = [];
let proj = { x: 0, y: 0, d: 1, k: 1 };
let hole = { x: 0, y: 0, d: 1, r: 0 };
let cam = {
  ca: 1, sa: 0, cp: 1, sp: 0,
  ty: 0, tz: 0, eyeZ: 800
};

// ------------------------------------
// SETUP
// ------------------------------------

function setup() {

  pixelDensity(1);

  createCanvas(windowWidth, windowHeight, WEBGL);

  colorMode(HSB, 360, 100, 100, 100);

  calculateLayout();

  buildEmberStyles();

  for (let i = 0; i < NUM_EMBERS; i++) {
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

  createEmberLayer();
  createUILayer();
}

// ------------------------------------
// MAIN DRAW LOOP
// ------------------------------------

function draw() {

  t += 0.025;

  burst *= 0.95;

  background(getBgHue(), 85, 3);

  // 3D scene
  push();

  translate(
    0,
    height * 0.02,
    camZoom * scaleFactor
  );

  rotateX(camPitch);

  rotateZ(camYaw + t * 0.12);

  scale(scaleFactor);

  renderSpacetimeFunnel();

  renderBlackHoleAndLensing();

  blendMode(ADD);

  renderPolarJets();

  renderFlameSpirals();

  blendMode(BLEND);

  pop();

  // Embers (2D overlay, composited additively)
  renderEmbers();

  // Screen-space controls
  drawControls();
}

// ------------------------------------
// SPACETIME FUNNEL
// ------------------------------------

function wellHeight(wx, wy) {

  let r = sqrt(wx * wx + wy * wy);

  let ang = atan2(wy, wx);

  return (
    -(450 + burst * 160) /
    (1 + pow(r / 150, 2)) +

    sin(r * 0.045 - t * 4 + ang * 3) *
    (14 + burst * 35) *
    exp(-r * 0.002)
  );
}

function gridVertex(x, y, half) {

  let z = zGrid[y * cols + x];

  let wx = x * scl - half;
  let wy = y * scl - half;

  let r = sqrt(wx * wx + wy * wy);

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

  vertex(x * scl, y * scl, z);
}

function renderSpacetimeFunnel() {

  let half = (cols - 1) * scl * 0.5;

  // Heights, once per frame
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      zGrid[y * cols + x] = wellHeight(
        x * scl - half,
        y * scl - half
      );
    }
  }

  push();

  translate(-half, -half, 0);

  // Dark surface, no stroke
  noStroke();

  fill(getBgHue(), 90, 3, 96);

  for (let y = 0; y < rows - 1; y++) {

    beginShape(TRIANGLE_STRIP);

    for (let x = 0; x < cols; x++) {

      vertex(x * scl, y * scl, zGrid[y * cols + x]);

      vertex(x * scl, (y + 1) * scl, zGrid[(y + 1) * cols + x]);
    }

    endShape();
  }

  // Glowing grid lines
  noFill();

  strokeWeight(1);

  for (let y = 0; y < rows; y++) {

    beginShape();

    for (let x = 0; x < cols; x++) {
      gridVertex(x, y, half);
    }

    endShape();
  }

  for (let x = 0; x < cols; x++) {

    beginShape();

    for (let y = 0; y < rows; y++) {
      gridVertex(x, y, half);
    }

    endShape();
  }

  pop();
}

// ------------------------------------
// BLACK HOLE AND GRAVITATIONAL LENSING
// ------------------------------------

function coreRadius() {

  return 74 + sin(t * 5) * 2.5 + burst * 14;
}

function renderBlackHoleAndLensing() {

  push();

  translate(0, 0, -100);

  let rCore = coreRadius();

  // Event horizon
  noStroke();

  fill(0, 0, 0, 100);

  sphere(rCore, 32, 24);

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
// EMBERS (fast 2D overlay)
// ------------------------------------

function createEmberLayer() {

  if (emberLayer) {
    emberLayer.remove();
  }

  emberLayer = createGraphics(
    max(1, ceil(width * EMBER_LAYER_SCALE)),
    max(1, ceil(height * EMBER_LAYER_SCALE))
  );

  emberLayer.pixelDensity(1);
}

function hsbToRgb(h, s, v) {

  s /= 100;
  v /= 100;

  h = ((h % 360) + 360) % 360;

  let c = v * s;
  let x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  let m = v - c;

  let r, g, b;

  if (h < 60)       { r = c; g = x; b = 0; }
  else if (h < 120) { r = x; g = c; b = 0; }
  else if (h < 180) { r = 0; g = c; b = x; }
  else if (h < 240) { r = 0; g = x; b = c; }
  else if (h < 300) { r = x; g = 0; b = c; }
  else              { r = c; g = 0; b = x; }

  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255)
  ];
}

// Precomputed colour strings: ember colour depends only on radius + palette
function buildEmberStyles() {

  emberStyles = [];

  for (let i = 0; i < EMBER_STYLE_STEPS; i++) {

    let f = i / (EMBER_STYLE_STEPS - 1);

    let rgb = hsbToRgb(
      lerp(getHotHue(), getOuterHue(), f),
      88,
      100
    );

    let a = Math.sin(f * Math.PI) * 0.85;

    emberStyles.push(
      "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + "," + a.toFixed(3) + ")"
    );
  }
}

// Mirrors the transform used in draw():
// translate -> rotateX -> rotateZ -> scale, then p5's default camera.
function updateCam() {

  let a = camYaw + t * 0.12;

  cam.ca = Math.cos(a);
  cam.sa = Math.sin(a);

  cam.cp = Math.cos(camPitch);
  cam.sp = Math.sin(camPitch);

  cam.ty = height * 0.02;
  cam.tz = camZoom * scaleFactor;

  cam.eyeZ = (height / 2) / Math.tan(Math.PI / 6);
}

function project(x, y, z) {

  x *= scaleFactor;
  y *= scaleFactor;
  z *= scaleFactor;

  let x1 = x * cam.ca - y * cam.sa;
  let y1 = x * cam.sa + y * cam.ca;

  let y2 = y1 * cam.cp - z * cam.sp + cam.ty;
  let z2 = y1 * cam.sp + z * cam.cp + cam.tz;

  let d = cam.eyeZ - z2;

  let k = cam.eyeZ / max(d, 0.001);

  proj.x = width / 2 + x1 * k;
  proj.y = height / 2 + y2 * k;
  proj.d = d;
  proj.k = k;
}

function renderEmbers() {

  updateCam();

  // Where the event horizon sits on screen (embers behind it are hidden)
  project(0, 0, -100);

  hole.x = proj.x;
  hole.y = proj.y;
  hole.d = proj.d;
  hole.r = coreRadius() * scaleFactor * proj.k;

  let ctx = emberLayer.drawingContext;

  let w = ctx.canvas.width;
  let h = ctx.canvas.height;

  // Opaque black background so additive blending is exact
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, w, h);

  ctx.setTransform(
    EMBER_LAYER_SCALE, 0, 0, EMBER_LAYER_SCALE, 0, 0
  );
  ctx.globalCompositeOperation = "lighter";

  for (let e of embers) {
    e.update();
    e.render(ctx);
  }

  ctx.globalCompositeOperation = "source-over";
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  // Composite the overlay over the 3D scene
  let gl = drawingContext;

  push();

  resetMatrix();

  translate(-width / 2, -height / 2);

  gl.disable(gl.DEPTH_TEST);

  blendMode(ADD);

  noStroke();

  image(emberLayer, 0, 0, width, height);

  blendMode(BLEND);

  gl.enable(gl.DEPTH_TEST);

  pop();
}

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

  render(ctx) {

    let f = (this.r - 80) / 400;

    if (f <= 0 || f >= 1) return;

    let wellZ =
      -(450 + burst * 160) /
      (1 + (this.r / 150) * (this.r / 150));

    let z =
      wellZ +
      22 +
      this.zOff +
      Math.sin(this.ang * 3 + t * 4) *
      (10 + burst * 26);

    project(
      Math.cos(this.ang) * this.r,
      Math.sin(this.ang) * this.r,
      z
    );

    // Behind the camera
    if (proj.d < 10) return;

    // Hidden behind the event horizon
    if (proj.d > hole.d) {

      let dx = proj.x - hole.x;
      let dy = proj.y - hole.y;

      if (dx * dx + dy * dy < hole.r * hole.r) return;
    }

    ctx.fillStyle =
      emberStyles[Math.floor(f * (EMBER_STYLE_STEPS - 1))];

    ctx.beginPath();

    ctx.arc(
      proj.x,
      proj.y,
      (this.sz + burst * 1.5) * 0.5,
      0,
      Math.PI * 2
    );

    ctx.fill();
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

  buildEmberStyles();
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

function createUILayer() {

  if (uiLayer) {
    uiLayer.remove();
  }

  uiLayer = createGraphics(width, height);

  // Sharper text on high-DPI screens, capped at 2x
  uiLayer.pixelDensity(min(2, window.devicePixelRatio || 1));

  uiLayer.colorMode(HSB, 360, 100, 100, 100);

  drawUI(uiLayer);
}

function drawUI(g) {

  g.clear();

  drawButton(g, controls.burst, "BURST", 15);
  drawButton(g, controls.palette1, "GOLD", 46);
  drawButton(g, controls.palette2, "QUASAR", 210);
  drawButton(g, controls.palette3, "SOLAR", 355);
  drawButton(g, controls.save, "SAVE", 280);

  // Instructions
  g.fill(0, 0, 100, 75);
  g.noStroke();
  g.textAlign(LEFT, CENTER);
  g.textSize(constrain(width * 0.012, 9, 12));

  let instructions = width < 600
    ? "DRAG TO ROTATE  |  PINCH TO ZOOM  |  TAP TO BURST"
    : "DRAG: Rotate  |  SCROLL: Zoom  |  CLICK: Energy Burst  |  1-3: Palette  |  S: Save";

  g.text(instructions, 12, 20);
}

function drawButton(g, btn, label, hue) {

  g.fill(hue, 75, 60, 85);
  g.noStroke();
  g.rect(btn.x, btn.y, btn.w, btn.h, 7);

  g.fill(0, 0, 100);
  g.textAlign(CENTER, CENTER);
  g.textSize(11);
  g.text(label, btn.x + btn.w / 2, btn.y + btn.h / 2);
}

// Per-frame: just composite the pre-rendered layer
function drawControls() {

  let gl = drawingContext;

  push();

  resetMatrix();

  translate(-width / 2, -height / 2);

  gl.disable(gl.DEPTH_TEST);

  blendMode(BLEND);

  noStroke();

  image(uiLayer, 0, 0, width, height);

  gl.enable(gl.DEPTH_TEST);

  pop();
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

    setPalette(int(key) - 1);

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