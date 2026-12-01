// Nose Painter: paint on screen with your nose.
// Faster movement = bigger brush. Press C to clear, S to save.
// Needs p5.js and ml5.js (for face tracking) loaded before this file.

const W = 640, H = 480;
const NOSE_TIP = 4; // nose tip index in the face mesh

let video, faceMesh, faces = [];
let modelReady = false;
let paint;          // persistent painting layer
let prev = null;    // previous smoothed nose position
let pos = null;     // current smoothed nose position
let brush = 10;     // smoothed brush size

function setup() {
  createCanvas(W, H);
  pixelDensity(1);

  paint = createGraphics(W, H);
  paint.pixelDensity(1);
  paint.noStroke();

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

  updateBrush();

  image(paint, 0, 0);

  // Ring showing the nose position and brush size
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

function updateBrush() {
  if (faces.length === 0) { prev = null; pos = null; return; }

  const k = faces[0].keypoints[NOSE_TIP];
  const target = createVector(k.x, k.y);

  // Smooth the tracking to reduce jitter
  pos = pos ? p5.Vector.lerp(pos, target, 0.5) : target;

  if (prev) {
    const speed = pos.dist(prev);                        // pixels moved this frame
    const targetSize = map(speed, 0, 40, 6, 110, true);  // faster = bigger
    brush = lerp(brush, targetSize, 0.25);

    // Stamp along the path so fast movement leaves no gaps
    const steps = max(1, ceil(speed / (brush * 0.25)));
    for (let i = 1; i <= steps; i++) {
      const p = p5.Vector.lerp(prev, pos, i / steps);
      paint.fill(random(255), random(255), random(255), 200);
      paint.circle(p.x, p.y, brush);
    }
  }
  prev = pos.copy();
}

function keyPressed() {
  if (key === 'c' || key === 'C') paint.clear();
  if (key === 's' || key === 'S') saveCanvas('nose-painting', 'png');
}