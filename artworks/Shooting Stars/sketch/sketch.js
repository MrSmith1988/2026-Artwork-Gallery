
let numDrops = 220;
let drops = [];

let numStars = 100;
let stars = [];

let bgCol;

let palette = [];

function setup() {
  createCanvas(windowWidth, windowHeight);

  strokeCap(ROUND);

  bgCol = color(0, 0, 0);

  palette = [
    color(255, 0, 0),
    color(0, 0, 255),
    color(255, 255, 0),
    color(0, 200, 0),
    color(255, 140, 0),
    color(150, 0, 255)
  ];

  // Create the stars
  for (let i = 0; i < numStars; i++) {
    stars.push({
      x: random(width),
      y: random(height),
      size: random(1.5, 4)
    });
  }

  // Create the rain drops
  for (let i = 0; i < numDrops; i++) {
    drops.push(new Drop());
  }
}

function draw() {
  background(bgCol);

  // Draw the stars
  noStroke();
  fill(255);

  for (let i = 0; i < stars.length; i++) {
    ellipse(
      stars[i].x,
      stars[i].y,
      stars[i].size,
      stars[i].size
    );
  }

  // Update and display the rain
  for (let i = 0; i < drops.length; i++) {
    drops[i].fall();
    drops[i].display();
  }
}


// ------------------------------------
// DROP CLASS
// ------------------------------------

class Drop {

  constructor() {
    this.reset(true);
  }

  reset(startOnScreen) {

    this.x = random(-100, width);

    if (startOnScreen) {
      this.y = random(-height, height);
    } else {
      this.y = random(-200, -20);
    }

    // Speed controls the length and thickness
    this.speed = random(12, 22);

    this.len = map(
      this.speed,
      12, 22,
      20, 48
    );

    this.thickness = map(
      this.speed,
      12, 22,
      1.5, 3
    );

    // Horizontal movement
    this.slant = this.speed * 0.12;

    // Select a random colour
    this.col = random(palette);
  }

  fall() {

    this.y += this.speed;
    this.x += this.slant;

    // Reset when the tail passes the bottom
    if (this.y - this.len > height) {
      this.reset(false);
    }
  }

  display() {

    stroke(this.col);
    strokeWeight(this.thickness);

    // Draw the rain streak
    line(
      this.x,
      this.y,
      this.x - this.slant * (this.len / this.speed),
      this.y - this.len
    );
  }
}


// ------------------------------------
// RESPONSIVE CANVAS
// ------------------------------------

function windowResized() {

  resizeCanvas(windowWidth, windowHeight);

  // Redistribute stars across the new canvas
  for (let i = 0; i < stars.length; i++) {
    stars[i].x = random(width);
    stars[i].y = random(height);
  }

  // Reset drops to fit the new canvas
  for (let i = 0; i < drops.length; i++) {
    drops[i].reset(true);
  }
}
