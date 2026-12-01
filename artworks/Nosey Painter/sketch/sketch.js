// Nose Painter: paint on screen with your nose.
// Faster movement = bigger, wider brush. Press C to clear, S to save.
// Needs p5.js and ml5.js (for face tracking) loaded before this file.

const W = 640, H = 480;
const NOSE_TIP = 4;     // nose tip index in the face mesh
const BRISTLES = 40;    // more bristles = smoother, denser stroke

let video, faceMesh, faces = [];
let modelReady = false;
let paint;              // persistent painting layer
let prev = null;        // previous smoothed nose position
let pos = null;         // current smoothed nose position
let brush = 10;         // smoothed brush width
let prevBrush = 10;
let dir = null;         // smoothed direction of travel (unit vector)
let prevPerp = null;    // brush orientation last frame

let bristles = [];      // fixed per-bristle offset, shade and opacity
let curCol, targetCol;  // paint colour drifts slowly towards a target

function setup() {
  createCanvas(W, H);
  pixelDensity(1);

  paint = createGraphics(W, H);
  paint.pixelDensity(1);
  paint.strokeCap(ROUND);

  // Each bristle keeps its own position across the brush, shade and opacity,
  // which is what gives the stroke its streaky, painted look
  for (let i = 0; i < BRISTLES; i++) {
    bristles.push({
      offset: map(i, 0, BRISTLES - 1, -1, 1) + random(-0.03, 0.03),
      shade: random(0.82, 1.12),
      alpha: random(190, 255)
    });
  }

  curCol = randomPaintColour();
  targetCol = randomPaintColour();

  video = createCapture({ video: { width: W, height: H }, audio: false });
  video.size(W, H);
  video.hide();

  // flipped: true makes keypoints match a mirrored (selfie) view
  faceMesh = ml5.faceMesh({ maxFaces: 1, flipped: true }, () => {
    modelReady = true;
    faceMesh.detectStart(video, results => { faces = results; });
  });
}

function draw() {
  background(255);

  // Faded, mirrored camera feed
  push();
  translate(width, 0);
  scale(-1, 1);
  tint(255, 70);
  image(video, 0, 0, width, height);
  pop();

  // Colour drifts slowly; a new target is picked every ~6 seconds.
  // Lower the 0.004 for an even slower change.
  curCol = lerpColor(curCol, targetCol, 0.004);
  if (frameCount % 360 === 0) targetCol = randomPaintColour();

  updateBrush();

  image(paint, 0, 0);

  // Ring showing the nose position and brush width
  if (pos) {
    noFill();
    stroke(0, 120);
    strokeWeight(1.5);
    circle(pos.x, pos.y, brush);
  }

  // On-canvas status text
  noStroke();
  fill(0, 150);
  textAlign(CENTER, CENTER);
  textSize(16);
  if (!modelReady) {
    text('Loading face model… allow camera access if asked', width / 2, 24);
  } else if (faces.length === 0) {
    text('Move your face into view', width / 2, 24);
  }
}

function randomPaintColour() {
  push();
  colorMode(HSB, 360, 100, 100);
  const c = color(random(360), 70, 95);
  pop();
  return c;
}

function updateBrush() {
  if (faces.length === 0) {
    prev = null; pos = null; dir = null; prevPerp = null;
    return;
  }

  const k = faces[0].keypoints[NOSE_TIP];
  const target = createVector(k.x, k.y);

  // Smooth the tracking to reduce jitter
  pos = pos ? p5.Vector.lerp(pos, target, 0.5) : target;

  if (prev) {
    const speed = pos.dist(prev);                        // pixels moved this frame
    const targetWidth = map(speed, 0, 40, 8, 110, true); // faster = bigger
    brush = lerp(brush, targetWidth, 0.25);

    // Only paint when actually moving, so the brush doesn't pool into blobs
    if (speed > 0.8) {
      const d = p5.Vector.sub(pos, prev).normalize();

      // Smooth the direction; snap if the nose reverses sharply
      if (!dir || dir.dot(d) < -0.2) {
        dir = d.copy();
        prevPerp = null;
      } else {
        dir = p5.Vector.lerp(dir, d, 0.3).normalize();
      }

      // The flat brush sits perpendicular to the direction of travel
      const perp = createVector(-dir.y, dir.x);
      if (!prevPerp) prevPerp = perp.copy();

      paintStroke(prev, pos, prevPerp, perp, prevBrush, brush);
      prevPerp = perp;
      prevBrush = brush;
    }
  }
  prev = pos.copy();
}

// Draws one segment of the stroke as many thin parallel bristle lines
function paintStroke(a, b, perpA, perpB, widthA, widthB) {
  const r = red(curCol), g = green(curCol), bl = blue(curCol);
  paint.strokeWeight(max(1.5, (widthB / BRISTLES) * 2.4));

  for (const br of bristles) {
    const oA = br.offset * widthA / 2;
    const oB = br.offset * widthB / 2;
    paint.stroke(r * br.shade, g * br.shade, bl * br.shade, br.alpha);
    paint.line(
      a.x + perpA.x * oA, a.y + perpA.y * oA,
      b.x + perpB.x * oB, b.y + perpB.y * oB
    );
  }
}

function keyPressed() {
  if (key === 'c' || key === 'C') paint.clear();
  if (key === 's' || key === 'S') saveCanvas('nose-painting', 'png');
}