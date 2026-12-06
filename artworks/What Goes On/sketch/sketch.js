// "BREATHE" - p5.js (responsive)

const bgText = "dont give up just give up  ";
let cx, cy, r;
let sc = 1;                 // scale relative to the original 700px-high sketch

function setup() {
  createCanvas(windowWidth, windowHeight);
  document.body.style.margin = '0';
  document.body.style.overflow = 'hidden';
  const c = document.querySelector('canvas');
  if (c) c.style.display = 'block';
  textFont('Georgia');
  layout();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  layout();
}

function layout() {
  sc = min(width, height) / 700;
  // middle right on landscape screens, centred on portrait ones
  cx = width > height ? width * 0.72 : width * 0.5;
  cy = height * 0.5;
  r = 170 * sc;
}

function draw() {
  drawOmbre();
  drawBackgroundText();
  drawCircle();
}

// circular ombre: light blue in the center fading to dark navy at the edges
// (one radial gradient instead of hundreds of stacked ellipses)
function drawOmbre() {
  const inner = color(30, 70, 140);
  const outer = color(5, 10, 40);
  const maxD = dist(0, 0, width, height);
  const R = maxD * 0.6;                       // radius of the biggest ellipse in the original

  const ctx = drawingContext;
  const g = ctx.createRadialGradient(width * 0.5, height * 0.5, 0, width * 0.5, height * 0.5, R);
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const c = lerpColor(inner, outer, pow(t, 0.7));
    g.addColorStop(t, c.toString());
  }
  ctx.save();
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

// repeating text rows that drift sideways, alternating direction
function drawBackgroundText() {
  noStroke();
  textSize(24 * sc);
  textAlign(LEFT, BASELINE);
  const w = textWidth(bgText);
  let row = 0;
  for (let y = 30 * sc; y < height + 30 * sc; y += 40 * sc) {
    const dir = (row % 2 === 0) ? 1 : -1;
    const offset = (frameCount * 0.8 * sc * dir) % w;
    fill(255, 255, 255, 90);
    for (let x = -w * 2; x < width + w; x += w) {
      text(bgText, x + offset, y);
    }
    row++;
  }
}

function drawCircle() {
  noStroke();
  fill(255);
  ellipse(cx, cy, r * 2, r * 2);

  fill(10, 20, 60);
  textAlign(CENTER, CENTER);
  textSize(30 * sc);
  text("BREATHE\nJUST BREATHE", cx, cy);
}