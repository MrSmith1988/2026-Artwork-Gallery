
// Colour Click - click/tap the ball that matches the colour in the top bar!

const colours = [
  '#FF4D4D',
  '#4DA6FF',
  '#4DFF88',
  '#FFD24D'
];

let x = [];
let y = [];
let vx = [];
let vy = [];

let target;
let score = 0;
let lives = 3;

let r;
let headerHeight;

function setup() {
  createCanvas(windowWidth, windowHeight);
  textAlign(CENTER, CENTER);
  noStroke();

  calculateSizes();
  newRound();
}

function calculateSizes() {
  // Adapt ball size and header to screen dimensions
  r = constrain(min(width, height) * 0.05, 15, 40);
  headerHeight = max(50, height * 0.07);
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  calculateSizes();

  // Keep existing balls within the resized canvas
  for (let i = 0; i < 4; i++) {
    x[i] = constrain(x[i], r, width - r);
    y[i] = constrain(y[i], headerHeight + r, height - r);
  }
}

function newRound() {
  let speed = 2 + score * 0.3;

  for (let i = 0; i < 4; i++) {
    x[i] = random(r, max(r + 1, width - r));
    y[i] = random(
      headerHeight + r,
      max(headerHeight + r + 1, height - r)
    );

    vx[i] = random(-speed, speed);
    vy[i] = random(-speed, speed);

    // Prevent a ball from remaining completely stationary
    if (abs(vx[i]) < 0.5) vx[i] = 0.5;
    if (abs(vy[i]) < 0.5) vy[i] = 0.5;
  }

  target = floor(random(4));
}

function draw() {
  background(30);
  noStroke();

  // Target colour bar
  fill(colours[target]);
  rect(0, 0, width, headerHeight);

  fill(0);
  textSize(constrain(width * 0.016, 13, 20));

  text(
    "Tap this colour!   Score: " + score + "   Lives: " + lives,
    width / 2,
    headerHeight / 2
  );

  // Game over screen
  if (lives <= 0) {
    fill(255);

    textSize(constrain(width * 0.04, 25, 40));
    text("GAME OVER", width / 2, height / 2);

    textSize(constrain(width * 0.018, 14, 18));
    text(
      "Tap anywhere or press a key to restart",
      width / 2,
      height / 2 + 40
    );

    return;
  }

  // Move, bounce and draw balls
  for (let i = 0; i < 4; i++) {

    x[i] += vx[i];
    y[i] += vy[i];

    // Horizontal bouncing
    if (x[i] < r) {
      x[i] = r;
      vx[i] = abs(vx[i]);
    }

    if (x[i] > width - r) {
      x[i] = width - r;
      vx[i] = -abs(vx[i]);
    }

    // Vertical bouncing
    if (y[i] < headerHeight + r) {
      y[i] = headerHeight + r;
      vy[i] = abs(vy[i]);
    }

    if (y[i] > height - r) {
      y[i] = height - r;
      vy[i] = -abs(vy[i]);
    }

    // Draw ball
    fill(colours[i]);
    ellipse(x[i], y[i], r * 2, r * 2);
  }
}

// Shared input handling for mouse and touch
function handleInput(px, py) {

  if (lives <= 0) {
    score = 0;
    lives = 3;
    newRound();
    return;
  }

  for (let i = 0; i < 4; i++) {

    if (dist(px, py, x[i], y[i]) < r) {

      if (i === target) {
        score++;
      } else {
        lives--;
      }

      newRound();
      return;
    }
  }
}

function mousePressed() {
  handleInput(mouseX, mouseY);
  return false;
}

function touchStarted() {
  if (touches.length > 0) {
    handleInput(touches[0].x, touches[0].y);
  }

  return false;
}

function keyPressed() {
  if (lives <= 0) {
    score = 0;
    lives = 3;
    newRound();
  }
}
