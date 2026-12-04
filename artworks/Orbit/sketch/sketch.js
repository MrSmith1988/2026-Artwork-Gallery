let fadeAmount = 10;
let orbiters = [];

let maxOrbiters = 5;
let palette;

let scaleFactor;

function updateScale() {
  scaleFactor = min(width / 600, height / 600);
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  updateScale();   // <-- add this

  palette = [
    color(255, 100, 100),
    color(100, 255, 100),
    color(100, 100, 255),
    color(255, 255, 100),
    color(255, 100, 255)
  ];

  background(0);

  orbiters.push(
    new Orbiter(width / 2, height / 2, min(width, height) * 0.25, 0.02, 0)
  );
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  background(0);
  updateScale();

  // Keep the original orbiters centred
  if (orbiters.length > 0) {
    orbiters[0].px = width / 2;
    orbiters[0].py = height / 2;
    orbiters[0].radius = min(width, height) * 0.25;
  }
}

function draw() {
  // Fade previous frame
  noStroke();
  fill(0, fadeAmount);
  rect(0, 0, width, height);

  // Update all orbiters
  for (let o of orbiters) {
    o.update();
  }

  // Display all orbiters
  for (let o of orbiters) {
    o.display();
  }
}

class Orbiter {
  constructor(px, py, radius, speed, colorIndex) {
    this.px = px;
    this.py = py;
    this.radius = radius;
    this.speed = speed;
    this.angle = 0;
    this.canSplit = true;

    this.colorIndex = colorIndex;
    this.children = [];
  }

  update() {
    this.angle += this.speed;

    // Completed one revolution
    if (this.angle >= TWO_PI) {
      this.angle -= TWO_PI;

      // Only split if allowed and below maximum
      if (this.canSplit && orbiters.length < maxOrbiters) {
        let childRadius = this.radius * 0.5;
        let childSpeed = this.speed * 1.5;

        // Cycle colour index for child
        let childColor = (this.colorIndex + 1) % palette.length;

        let child = new Orbiter(
          this.getX(),
          this.getY(),
          childRadius,
          childSpeed,
          childColor
        );

        this.children.push(child);
        orbiters.push(child);

        this.canSplit = false;
      }
    } else {
      this.canSplit = true;
    }

    // Update children positions
    for (let c of this.children) {
      c.px = this.getX();
      c.py = this.getY();
    }
  }

  getX() {
    return this.px + cos(this.angle) * this.radius;
  }

  getY() {
    return this.py + sin(this.angle) * this.radius;
  }

  display() {
    fill(palette[this.colorIndex]);
    noStroke();

    let dotSize = 12 * scaleFactor;
    ellipse(this.getX(), this.getY(), dotSize, dotSize);
  }
}