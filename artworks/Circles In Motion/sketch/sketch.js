
let particles = 500;
let angle = 0;
let time = 0;

let baseSize;
let energy;
let pointerX;
let pointerY;

function setup() {
  createCanvas(windowWidth, windowHeight);
  colorMode(HSB, 360, 100, 100, 100);

  baseSize = min(width, height) / 700;

  pointerX = width / 2;
  pointerY = height / 2;

  background(5, 5, 20);
}

function draw() {

  // Responsive scaling
  baseSize = min(width, height) / 700;

  // Create fading trails
  noStroke();
  fill(240, 80, 8, 15);
  rect(0, 0, width, height);

  push();

  translate(width / 2, height / 2);

  time += 0.015;
  angle += 0.01;

  // Mouse or touch changes the energy
  energy = 1 + dist(
    pointerX,
    pointerY,
    width / 2,
    height / 2
  ) / (250 * baseSize);

  // Central glowing circles
  for (let i = 0; i < 12; i++) {

    let pulse = sin(time * 2 + i * 0.4) * 20;

    let r = (70 + i * 24 + pulse * energy) * baseSize;

    noFill();

    stroke(
      (190 + i * 12 + frameCount * 0.3) % 360,
      85,
      100,
      65
    );

    strokeWeight(2 * baseSize);

    ellipse(0, 0, r * 2, r * 2);
  }

  // Flowing sound waves
  for (let j = 0; j < 8; j++) {

    noFill();

    stroke(
      (190 + j * 25 + frameCount * 0.5) % 360,
      90,
      100,
      55
    );

    strokeWeight(2 * baseSize);

    beginShape();

    for (let a = 0; a < TWO_PI; a += 0.025) {

      let wave =
        sin(a * 5 + time * 3 + j) * 35 +
        cos(a * 9 - time * 2) * 15;

      let r = (170 + wave * energy + j * 9) * baseSize;

      let x = cos(a + angle) * r;
      let y = sin(a + angle) * r;

      curveVertex(x, y);
    }

    endShape(CLOSE);
  }

  // Floating particles
  noStroke();

  for (let i = 0; i < particles; i++) {

    let a = i * 0.15 + time;

    let r = (
      100 + i % 200 +
      sin(time * 3 + i) * 30
    ) * baseSize;

    let x = cos(a) * r;
    let y = sin(a) * r;

    let size = (2 + sin(time * 4 + i) * 2) * baseSize;

    fill(
      (180 + i * 0.5 + frameCount * 0.4) % 360,
      90,
      100,
      85
    );

    ellipse(x, y, size, size);
  }

  // Bright centre
  noStroke();

  for (let i = 8; i > 0; i--) {

    fill(285, 80, 100, 10);

    ellipse(
      0,
      0,
      i * 12 * baseSize,
      i * 12 * baseSize
    );
  }

  fill(190, 30, 100);
  ellipse(0, 0, 12 * baseSize, 12 * baseSize);

  pop();

  // Instruction text
  fill(190, 20, 80);
  noStroke();

  textAlign(CENTER, CENTER);

  textSize(constrain(width * 0.012, 9, 11));

  text(
    "MOVE YOUR MOUSE OR FINGER TO DISTORT THE SOUND",
    width / 2,
    height - 25
  );
}

// Desktop interaction
function mouseMoved() {
  pointerX = mouseX;
  pointerY = mouseY;
}

// Desktop click and drag
function mouseDragged() {
  pointerX = mouseX;
  pointerY = mouseY;
}

// Mobile touch interaction
function touchMoved() {
  if (touches.length > 0) {
    pointerX = touches[0].x;
    pointerY = touches[0].y;
  }

  return false;
}

// Clear trails when clicked or tapped
function mousePressed() {
  background(5, 5, 20);
}

function touchStarted() {
  background(5, 5, 20);

  if (touches.length > 0) {
    pointerX = touches[0].x;
    pointerY = touches[0].y;
  }

  return false;
}

// Resize canvas
function windowResized() {
  resizeCanvas(windowWidth, windowHeight);

  baseSize = min(width, height) / 700;

  pointerX = width / 2;
  pointerY = height / 2;

  background(5, 5, 20);
}
