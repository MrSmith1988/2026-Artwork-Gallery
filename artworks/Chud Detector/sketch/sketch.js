// Chud Detector - p5.js (responsive + touch/mouse)
// Drawn in a virtual 640x700 space that scales to fit any screen.

const VW = 640;
const VH = 700;

let cam;
let capturedPhoto = null;

let loading = true;
let scanning = false;
let finished = false;

let percent = 0;
let finalPercent = 0;

let loadingStart;
let startTime;
const duration = 3000;

let sc = 1, ox = 0, oy = 0;
let lastTouchTime = -10000;
let camError = false;

function setup() {
  createCanvas(windowWidth, windowHeight);
  loadingStart = millis();

  try {
    cam = createCapture({ video: { facingMode: "user" }, audio: false }, () => {});
    cam.elt.setAttribute("playsinline", "");
    cam.hide();
  } catch (e) {
    camError = true;
  }

  textAlign(CENTER, CENTER);
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

function camReady() {
  return cam && cam.width > 0 && cam.height > 0;
}

// Draw an image/video cropped to fill the box (like CSS object-fit: cover)
function drawCover(img, x, y, w, h) {
  const iw = img.width, ih = img.height;
  if (!iw || !ih) return;
  const boxRatio = w / h;
  const imgRatio = iw / ih;
  let sw, sh, sx, sy;
  if (imgRatio > boxRatio) {
    sh = ih;
    sw = ih * boxRatio;
    sx = (iw - sw) / 2;
    sy = 0;
  } else {
    sw = iw;
    sh = iw / boxRatio;
    sx = 0;
    sy = (ih - sh) / 2;
  }
  image(img, x, y, w, h, sx, sy, sw, sh);
}

function draw() {
  background(15);

  // Fit virtual canvas into window
  sc = min(width / VW, height / VH);
  ox = (width - VW * sc) / 2;
  oy = (height - VH * sc) / 2;

  push();
  translate(ox, oy);
  scale(sc);

  // Clip to virtual area so camera video doesn't spill out
  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.rect(0, 0, VW, VH);
  drawingContext.clip();

  drawScene();

  drawingContext.restore();
  pop();
}

function drawScene() {
  textAlign(CENTER, CENTER);
  noStroke();

  // LOADING SCREEN
  if (loading) {
    background(15);
    fill(255);

    textSize(44);
    text("CHUD DETECTOR", VW / 2, 250);

    textSize(24);
    let dots = "";
    const count = floor(millis() / 500) % 4;
    for (let i = 0; i < count; i++) dots += ".";
    text("Loading" + dots, VW / 2, 330);

    if (millis() - loadingStart > 2000) loading = false;
    return;
  }

  background(20);

  // PHOTO MODE AFTER RESULT
  if (finished && capturedPhoto) {
    fill(250);
    stroke(220);
    strokeWeight(2);
    rect(50, 30, 540, 520, 12);
    noStroke();

    drawCover(capturedPhoto, 80, 60, 480, 360);

    fill(80);
    textSize(24);
    if (finalPercent >= 50) {
      text("CHUD DETECTED", VW / 2, 470);
    } else {
      text("NOT A CHUD", VW / 2, 470);
    }
  } else {
    if (camReady()) {
      drawCover(cam, 20, 60, 600, 450);
    } else {
      fill(40);
      rect(20, 60, 600, 450, 20);
      fill(180);
      textSize(20);
      text(camError ? "Camera unavailable" : "Waiting for camera...\n(allow camera access)", VW / 2, 285);
    }
    drawCameraFrame();
  }

  noStroke();
  fill(255);
  textSize(32);
  text("Chud Detector", VW / 2, 25);

  if (scanning) {
    percent = floor(random(102));

    if (millis() - startTime > duration) {
      scanning = false;
      finished = true;
      finalPercent = floor(random(102));
      percent = finalPercent;
    }
  }

  fill(255);
  textSize(50);
  text(percent + "%", VW / 2, 580);

  if (finished) {
    textSize(28);
    if (finalPercent >= 50) {
      fill(255, 0, 0);
      text("Chud Detected!", VW / 2, 620);
    } else {
      fill(0, 255, 0);
      text("Not a Chud", VW / 2, 620);
    }
  }

  drawButton();
}

function drawCameraFrame() {
  stroke(255);
  strokeWeight(5);
  noFill();
  rect(20, 60, 600, 450, 20);

  strokeWeight(10);

  // Top Left
  line(20, 60, 80, 60);
  line(20, 60, 20, 120);

  // Top Right
  line(620, 60, 560, 60);
  line(620, 60, 620, 120);

  // Bottom Left
  line(20, 510, 80, 510);
  line(20, 510, 20, 450);

  // Bottom Right
  line(620, 510, 560, 510);
  line(620, 510, 620, 450);

  noStroke();
}

function drawButton() {
  rectMode(CENTER);
  fill(220, 30, 80);
  noStroke();
  rect(VW / 2, 665, 250, 50, 12);
  rectMode(CORNER);

  fill(255);
  textSize(20);
  text(scanning ? "Scanning..." : "Detect for Chud", VW / 2, 665);
}

// ---------- INPUT (mouse + touch) ----------

function handlePress(px, py) {
  if (loading || scanning) return;

  // Convert screen coords to virtual coords
  const x = (px - ox) / sc;
  const y = (py - oy) / sc;

  if (x > VW / 2 - 125 && x < VW / 2 + 125 && y > 640 && y < 690) {
    if (camReady()) capturedPhoto = cam.get();
    else capturedPhoto = null;

    finished = false;
    scanning = true;
    startTime = millis();
  }
}

function touchStarted() {
  lastTouchTime = millis();
  if (touches.length > 0) {
    handlePress(touches[0].x, touches[0].y);
  } else {
    handlePress(mouseX, mouseY);
  }
  return false; // prevent scrolling / duplicate mouse event
}

function mousePressed() {
  // Ignore the emulated mouse event that follows a touch
  if (millis() - lastTouchTime < 500) return;
  handlePress(mouseX, mouseY);
}