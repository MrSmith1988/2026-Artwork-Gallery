const MXCLRVL = 1000;
const TC = 250;

let xoff, yoff, r;
let z = 1;

function setup() {
  // random() and noise() must be called after p5 starts, so init here
  xoff = random(100);
  yoff = random(100);
  r = random(MXCLRVL);

  createCanvas(windowWidth, windowHeight, WEBGL); // fullScreen(P3D)
  colorMode(HSB, MXCLRVL);
  background(0);
  noStroke();
  fill(r, MXCLRVL, MXCLRVL, TC);
}

function draw() {
  xoff += 0.01;
  yoff += 0.02;
  z += 0.5;

  // WEBGL origin is the canvas centre, so shift by half the size
  let x = noise(xoff) * width - width / 2;
  let y = noise(yoff) * height - height / 2;

  translate(x, y, z);
  sphere(25);

  if (r > MXCLRVL) {
    r = 1.0;
  } else {
    fill(r, MXCLRVL, MXCLRVL, TC);
    r += 1;
  }
}

function mousePressed() {
  background(0);
  z = 0;
  r = random(MXCLRVL);
  fill(r, MXCLRVL, MXCLRVL, TC);
  xoff += random(10);
  yoff += random(10);
  noLoop();
}

function mouseReleased() {
  loop();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  background(0);
}