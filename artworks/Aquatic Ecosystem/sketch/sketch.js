
/**
 * TIDELINE – DEEP BLUE EDITION
 * An interactive marine ecosystem.
 * Click or tap to release fish.
 *
 * Responsive p5.js conversion.
 */

const BASE_W = 800;
const BASE_H = 550;

let fish = [];
let jelly = [];
let sharks = [];
let turtles = [];
let bubbles = [];

let t = 0;
let jellyTimer = 0;

let canvasScale = 1;
let offsetX = 0;
let offsetY = 0;

function setup() {
  createCanvas(windowWidth, windowHeight);
  angleMode(RADIANS);
  textFont("Arial");

  for (let i = 0; i < 130; i++) {
    fish.push(new Fish());
  }

  for (let i = 0; i < 35; i++) {
    jelly.push(new Jelly());
  }

  for (let i = 0; i < 8; i++) {
    jelly[i].spawn(random(BASE_W), random(90, 380));
  }

  for (let i = 0; i < 3; i++) {
    sharks.push(new Shark(150 + i * 250, random(180, 350)));
  }

  for (let i = 0; i < 4; i++) {
    turtles.push(new Turtle(random(BASE_W), random(200, 420)));
  }

  for (let i = 0; i < 85; i++) {
    bubbles.push(new Bubble());
  }
}

function draw() {
  t += 0.025;

  // Responsive canvas scaling.
  canvasScale = min(width / BASE_W, height / BASE_H);

  offsetX = (width - BASE_W * canvasScale) / 2;
  offsetY = (height - BASE_H * canvasScale) / 2;

  background(10, 35, 50);

  push();
  translate(offsetX, offsetY);
  scale(canvasScale);

  drawOcean();
  drawLightRays();

  for (let b of bubbles) {
    b.display();
  }

  // Coral
  drawCoral(45, 490, 1.2, color(215, 125, 145));
  drawCoral(140, 490, 0.8, color(190, 155, 190));
  drawCoral(660, 490, 1.2, color(210, 140, 130));
  drawCoral(750, 490, 0.9, color(120, 180, 160));
  drawCoral(540, 490, 0.7, color(210, 180, 130));

  // Seaweed
  drawSeaweed(250);
  drawSeaweed(400);
  drawSeaweed(580);

  // Marine life
  for (let f of fish) {
    f.update();
  }

  for (let j of jelly) {
    j.update();
  }

  for (let s of sharks) {
    s.update();
  }

  for (let tr of turtles) {
    tr.update();
  }

  // Gradually reproduce jellyfish.
  jellyTimer++;

  if (jellyTimer > 180) {
    jellyTimer = 0;
    spawnNewJelly();
  }

  // Sand
  noStroke();
  fill(195, 185, 150);
  rect(0, 500, BASE_W, 50);

  // Title
  fill(240, 250, 245);
  textSize(22);
  text("T I D E L I N E", 25, 38);

  fill(220, 240, 235);
  textSize(12);
  text("TAP OR CLICK TO RELEASE A FISH", 27, 58);

  pop();
}

// ================= INTERACTION =================

function mousePressed() {
  // Convert screen coordinates to the original 800 x 550 space.
  let logicalX = (mouseX - offsetX) / canvasScale;
  let logicalY = (mouseY - offsetY) / canvasScale;

  // Ignore taps outside the ocean canvas.
  if (
    logicalX < 0 ||
    logicalX > BASE_W ||
    logicalY < 0 ||
    logicalY > BASE_H
  ) {
    return false;
  }

  releaseFish(logicalX, logicalY);

  return false;
}

function releaseFish(x, y) {
  for (let f of fish) {
    if (!f.active) {
      f.spawn(x, y);
      break;
    }
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

// ================= JELLYFISH SPAWNING =================

function spawnNewJelly() {
  for (let j of jelly) {
    if (!j.active) {
      j.spawn(
        random(40, BASE_W - 40),
        random(100, 400)
      );
      return;
    }
  }
}

// ================= OCEAN =================

function drawOcean() {
  background(105, 175, 190);

  for (let y = 0; y < BASE_H; y += 5) {
    let c = map(y, 0, BASE_H, 0, 1);

    stroke(
      lerpColor(
        color(125, 195, 210),
        color(45, 105, 130),
        c
      )
    );

    line(0, y, BASE_W, y);
  }

  noStroke();

  for (let i = 0; i < 5; i++) {
    let x = 100 + i * 150 + sin(t + i) * 25;

    fill(230, 245, 220, 22);
    triangle(x, 0, x - 55, BASE_H, x + 55, BASE_H);
  }
}

// ================= LIGHT RAYS =================

function drawLightRays() {
  noStroke();

  for (let i = 0; i < 7; i++) {
    let x = 70 + i * 120 + sin(t * 0.5 + i) * 20;

    fill(230, 250, 240, 10);
    triangle(x, 0, x - 30, 360, x + 45, 360);
  }
}

// ================= CORAL =================

function drawCoral(x, y, s, c) {
  stroke(c);
  strokeWeight(6 * s);
  strokeCap(ROUND);

  line(x, y, x, y - 70 * s);

  line(
    x, y - 30 * s,
    x - 25 * s, y - 50 * s
  );

  line(
    x - 25 * s, y - 50 * s,
    x - 35 * s, y - 75 * s
  );

  line(
    x, y - 45 * s,
    x + 25 * s, y - 60 * s
  );

  line(
    x + 25 * s, y - 60 * s,
    x + 35 * s, y - 85 * s
  );

  line(
    x, y - 20 * s,
    x - 15 * s, y - 10 * s
  );

  noStroke();
}

// ================= SEAWEED =================

function drawSeaweed(x) {
  stroke(70, 140, 110);
  strokeWeight(4);

  for (let i = 0; i < 3; i++) {
    let sway = sin(t + i + x) * 18;

    line(
      x + i * 8, 500,
      x + i * 8 + sway, 390
    );

    line(
      x + i * 8 + sway, 390,
      x + i * 8 + sin(t + i + x + 1) * 25, 320
    );
  }

  noStroke();
}

// ================= FISH =================

class Fish {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.active = false;
    this.c = color(255);
  }

  spawn(a, b) {
    this.x = a;
    this.y = b;

    this.vx = random(-2, 2);
    this.vy = random(-1, 1);

    this.c = color(
      random(170, 255),
      random(130, 220),
      random(100, 210)
    );

    this.active = true;
  }

  update() {
    if (!this.active) return;

    this.x += this.vx;
    this.y += this.vy + sin(t * 2 + this.x) * 0.35;

    if (this.x < 20 || this.x > BASE_W - 20) {
      this.vx *= -1;
    }

    if (this.y < 20 || this.y > 470) {
      this.vy *= -1;
    }

    // Jellyfish eat fish.
    for (let j of jelly) {
      if (
        j.active &&
        dist(this.x, this.y, j.x, j.y) < 19
      ) {
        this.active = false;
      }
    }

    // Sharks eat fish.
    for (let s of sharks) {
      if (dist(this.x, this.y, s.x, s.y) < 38) {
        this.active = false;
      }
    }

    if (!this.active) return;

    drawFishShape(this.x, this.y, this.c, this.vx);
  }
}

function drawFishShape(x, y, c, direction) {
  push();
  translate(x, y);

  if (direction < 0) {
    scale(-1, 1);
  }

  noStroke();

  fill(c);
  ellipse(0, 0, 28, 17);

  let tail = sin(t * 8 + x) * 4;

  triangle(
    -13, 0,
    -24, -9 + tail,
    -24, 9 + tail
  );

  triangle(-2, -6, 5, -12, 10, -5);
  triangle(-2, 6, 5, 12, 10, 5);

  fill(40, 60, 65);
  ellipse(8, -3, 3, 3);

  pop();
}

// ================= JELLYFISH =================

class Jelly {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.speed = 0;
    this.phase = 0;
    this.active = false;
    this.c = color(255);
  }

  spawn(a, b) {
    this.x = a;
    this.y = b;

    this.speed = random(1.5, 2.8);
    this.phase = random(TWO_PI);

    this.c = color(
      random(155, 220),
      random(165, 225),
      random(210, 255)
    );

    this.active = true;
  }

  update() {
    if (!this.active) return;

    // Chase nearby fish.
    let target = null;
    let nearest = 220;

    for (let f of fish) {
      if (f.active) {
        let d = dist(this.x, this.y, f.x, f.y);

        if (d < nearest) {
          nearest = d;
          target = f;
        }
      }
    }

    if (target !== null) {
      this.x += (target.x - this.x) * 0.025 * this.speed;
      this.y += (target.y - this.y) * 0.025 * this.speed;
    } else {
      this.x += sin(t * 2 + this.phase) * this.speed;
      this.y += sin(t * 2.5 + this.phase) * this.speed;
    }

    this.x = constrain(this.x, 30, BASE_W - 30);
    this.y = constrain(this.y, 70, 440);

    // Sharks eat jellyfish and trigger replacement.
    for (let s of sharks) {
      if (dist(this.x, this.y, s.x, s.y) < 48) {
        this.active = false;
        spawnNewJelly();
        return;
      }
    }

    drawJelly(this.x, this.y, this.c, this.phase);
  }
}

function drawJelly(x, y, c, phase) {
  push();
  translate(x, y);

  let pulse = sin(t * 5 + phase) * 3;

  // Outer glow
  noStroke();
  fill(red(c), green(c), blue(c), 18);
  ellipse(0, 0, 65 + pulse, 55 + pulse);

  // Jellyfish dome
  fill(red(c), green(c), blue(c), 75);
  arc(
    0, 0,
    46 + pulse, 36 + pulse,
    PI, TWO_PI
  );

  fill(red(c), green(c), blue(c), 115);
  ellipse(0, 0, 46 + pulse, 5);

  // Inner glow
  fill(245, 245, 255, 65);
  ellipse(0, -7, 22, 9);

  // Flowing tentacles
  stroke(red(c), green(c), blue(c), 155);
  strokeWeight(2);

  for (let k = 0; k < 6; k++) {
    let tx = -18 + k * 7;
    let wave = sin(t * 3 + k + phase) * 9;

    line(tx, 2, tx + wave, 22);

    line(
      tx + wave, 22,
      tx + wave * 1.5, 43
    );
  }

  noStroke();
  pop();
}

// ================= SHARK =================

class Shark {
  constructor(a, b) {
    this.x = a;
    this.y = b;
    this.phase = random(TWO_PI);
    this.speed = random(1.2, 2.0);
  }

  update() {
    this.x += sin(t * 1.5 + this.phase) * this.speed;
    this.y += cos(t * 1.2 + this.phase) * 1.0;

    this.x = constrain(this.x, 70, BASE_W - 70);
    this.y = constrain(this.y, 90, 430);

    drawShark(this.x, this.y, this.phase);
  }
}

function drawShark(x, y, phase) {
  push();
  translate(x, y);

  let tail = sin(t * 5 + phase) * 9;

  noStroke();
  fill(110, 150, 165);

  // Body
  ellipse(0, 0, 90, 38);

  // Tail
  triangle(
    -35, 0,
    -60, -18 + tail,
    -60, 18 + tail
  );

  // Fins
  triangle(-5, -15, 12, -38, 22, -15);
  triangle(0, 10, 18, 30, 30, 10);

  // Belly
  fill(210, 220, 205);
  ellipse(8, 9, 48, 15);

  // Eye
  fill(35, 50, 55);
  ellipse(30, -5, 5, 5);

  // Gills
  stroke(75, 110, 125);
  strokeWeight(1.5);

  line(15, -6, 15, 8);
  line(20, -6, 20, 8);
  line(25, -6, 25, 8);

  noStroke();
  pop();
}

// ================= TURTLES =================

class Turtle {
  constructor(a, b) {
    this.x = a;
    this.y = b;
    this.phase = random(TWO_PI);
  }

  update() {
    this.x += sin(t + this.phase) * 0.8;
    this.y += cos(t * 0.7 + this.phase) * 0.4;

    this.x = constrain(this.x, 50, BASE_W - 50);
    this.y = constrain(this.y, 100, 440);

    drawTurtle(this.x, this.y, this.phase);
  }
}

function drawTurtle(x, y, phase) {
  push();
  translate(x, y);

  let flap = sin(t * 4 + phase) * 5;

  noStroke();

  // Flippers
  fill(120, 155, 110);

  ellipse(-20, -14 + flap, 20, 10);
  ellipse(20, -14 - flap, 20, 10);
  ellipse(-20, 14 - flap, 20, 10);
  ellipse(20, 14 + flap, 20, 10);

  // Shell
  fill(115, 145, 95);
  ellipse(0, 0, 42, 34);

  fill(155, 175, 120);
  ellipse(0, 0, 30, 24);

  // Shell pattern
  stroke(110, 140, 90);
  strokeWeight(1);

  line(-10, -5, 10, -5);
  line(-10, 5, 10, 5);
  line(0, -10, 0, 10);

  noStroke();

  // Head
  fill(130, 175, 120);
  ellipse(26, 0, 18, 15);

  fill(40, 60, 50);
  ellipse(30, -3, 3, 3);

  pop();
}

// ================= BUBBLES =================

class Bubble {
  constructor() {
    this.x = random(BASE_W);
    this.y = random(BASE_H);
    this.size = random(3, 9);
    this.speed = random(0.3, 1.3);
  }

  display() {
    this.y -= this.speed;
    this.x += sin(t + this.y * 0.01) * 0.25;

    if (this.y < 0) {
      this.y = BASE_H;
      this.x = random(BASE_W);
    }

    noFill();
    stroke(230, 245, 245, 110);
    strokeWeight(1);

    ellipse(this.x, this.y, this.size, this.size);

    noStroke();
  }
}
