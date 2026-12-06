// WANDERING, HOPPING TOP-HAT SQUARES - p5.js (responsive)

let squares = [];
let scene;

// The world is laid out like the original 750x750 sketch, but scaled so it fills
// any window: the shorter side of the screen is always 750 world units.
let sc = 1;
let VW = 750, VH = 750;   // world width / height (replace width / height in the original)

function layout() {
  sc = min(windowWidth, windowHeight) / 750;
  VW = windowWidth / sc;
  VH = windowHeight / sc;
}

function setup() {
  layout();
  createCanvas(windowWidth, windowHeight);
  document.body.style.margin = '0';
  document.body.style.overflow = 'hidden';
  const c = document.querySelector('canvas');
  if (c) c.style.display = 'block';

  const cols = [
    color(92, 126, 177),   // blue
    color(255, 0, 0),      // red
    color(0, 255, 0),      // green
    color(150, 150, 0),    // olive
    color(0, 150, 150)     // teal
  ];
  for (const col of cols) {
    squares.push(new Square(col, random(VW * 0.2, VW * 0.8), random(30, VH - 30), 3, random(15, 120)));
  }
  scene = new Scene();
  frameRate(30);
}

function windowResized() {
  const oldGround = VH * 0.75;
  layout();
  resizeCanvas(windowWidth, windowHeight);
  const shift = VH * 0.75 - oldGround;       // keep the squares standing on the (moved) floor
  for (const s of squares) {
    s.ypos += shift;
    s.xpos = constrain(s.xpos, 0, VW);
  }
}

function draw() {
  background(255);
  push();
  scale(sc);
  scene.display();
  for (const s of squares) {
    s.move();
    s.display();
  }
  pop();
}

class Square {
  constructor(tempc, tempXpos, tempYpos, tempSpeed, tempSize) {
    this.c = tempc;
    this.xpos = tempXpos;
    this.ypos = tempYpos;
    this.speed = tempSpeed;
    this.size = tempSize;
    this.yvel = 0;
    this.moveTime = random(30, 200);
    this.moveDir = random(-1, 1);
    this.speed = random(1, 5);
  }

  display() {
    noStroke();
    fill(this.c);
    rectMode(CENTER);
    rect(this.xpos, this.ypos, this.size, this.size);
    fill(0);
    rect(this.xpos, this.ypos - (this.size / 2), this.size * 1.5, this.size / 2);
    fill(0);
    rect(this.xpos, this.ypos - (this.size * 0.8), this.size, this.size * 0.8);
    fill(255, 0, 0);
    rect(this.xpos, this.ypos - (this.size * 0.7), this.size, this.size / 5);
  }

  newWalk() {
    this.moveTime = random(30, 200);
    this.moveDir = random(-1, 1);
    this.speed = random(1, 5);
  }

  move() {
    if (this.moveTime > 0) {
      this.xpos = this.xpos + (this.speed * this.moveDir);
      this.moveTime = this.moveTime - 1;
    } else {
      this.newWalk();
    }
    if (this.xpos < 0) {
      this.xpos = 0;
      this.newWalk();
    }
    if (this.xpos > VW) {
      this.xpos = VW;
      this.newWalk();
    }

    this.yvel = this.yvel - 1;
    this.ypos = this.ypos - this.yvel;
    if (this.ypos > VH * 0.75 - this.size / 2) {
      this.ypos = this.ypos - (this.ypos - VH * 0.75 + this.size / 2);
      this.yvel = 0;
    }
    if (this.ypos > VH * 0.75 - this.size / 2 - 10) {
      if (random(0, 100) < 6) {
        this.yvel = 15;
      }
    }
  }
}

class Scene {
  display() {
    noStroke();
    fill(140);
    rectMode(CORNER);
    rect(0, VH * 0.75, VW, VH * 0.25);
  }
}