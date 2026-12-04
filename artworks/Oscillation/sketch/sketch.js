// Sine wave - p5.js version
// The wave fills the whole window and re-fits when the window is resized.

let xspacing = 16;       // How far apart should each horizontal location be spaced
let w;                   // Width of entire wave

let theta = 0.0;         // Start angle at 0
let amplitude = 75.0;    // Height of wave
let period = 500.0;      // How many pixels before the wave repeats
let dx;                  // Value for incrementing X, a function of period and xspacing
let yvalues = [];        // Using an array to store height values for the wave
let dotSize = 16;

function setup() {
  const cnv = createCanvas(windowWidth, windowHeight);
  cnv.style("touch-action", "none");
  layout();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  layout();
}

// Recalculate everything that depends on the window size.
// (The original 640x360 look is kept: amplitude follows the height,
// the period follows the width, and the dots scale with the smaller side.)
function layout() {
  const s = min(width / 640, height / 360);
  xspacing = 16 * s;
  dotSize = 16 * s;
  amplitude = height * (75 / 360);
  period = width * (500 / 640);
  w = width + xspacing;
  dx = (TWO_PI / period) * xspacing;
  yvalues = new Array(ceil(w / xspacing)).fill(0);
}

function draw() {
  background(0);
  calcWave();
  renderWave();
}

function calcWave() {
  // Increment theta (try different values for 'angular velocity' here)
  theta += 0.02;

  // For every x value, calculate a y value with sine function
  let x = theta;
  for (let i = 0; i < yvalues.length; i++) {
    yvalues[i] = sin(x) * amplitude;
    x += dx;
  }
}

function renderWave() {
  noStroke();
  fill(255);
  // A simple way to draw the wave with an ellipse at each location
  for (let x = 0; x < yvalues.length; x++) {
    ellipse(x * xspacing, height / 2 + yvalues[x], dotSize, dotSize);
  }
}