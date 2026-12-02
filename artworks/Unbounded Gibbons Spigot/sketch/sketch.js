// Gibbons Spigot Algorithm variables for infinite Pi digits (BigInt replaces Java's BigInteger)
let q = 1n;
let r = 0n;
let t = 1n;
let k = 1n;
let n = 3n;
let l = 3n;

// The sketch is designed on an 800x800 logical canvas, then scaled to fit the window
const W = 800;
const H = 800;
let viewScale = 1;
let offsetX = 0;
let offsetY = 0;

function updateLayout() {
  viewScale = min(windowWidth, windowHeight) / W;
  offsetX = (windowWidth - W * viewScale) / 2;
  offsetY = (windowHeight - H * viewScale) / 2;
}

// Off-screen layer so chord trails fade independently from crisp UI elements
let trailLayer;

// Digit tracking & animation
let prevDigit;
let currentDigit;
let progress = 0.0;
const flowSpeed = 0.022; // Lower = slower, smoother flow

let a1, a2;
let ctrlScale1, ctrlScale2;

// Smoothly animated ticker list
let ticker = [];
let digitCount = 1;
const maxVisibleChars = 42;
const charSpacing = 14.5;

function setup() {
  createCanvas(windowWidth, windowHeight);
  colorMode(HSB, 10, 100, 100, 100);
  updateLayout();
  makeTrailLayer();

  // Initialize the first two digits (3.1)
  prevDigit = nextPiDigit();
  addStreamChar(str(prevDigit), prevDigit);
  addStreamChar(".", -1);

  currentDigit = nextPiDigit();
  addStreamChar(str(currentDigit), currentDigit);
  digitCount = 2;

  // Initial setup for the first segment angles
  a1 = -HALF_PI + prevDigit * (TWO_PI / 10.0) + random(-0.14, 0.14);
  a2 = -HALF_PI + currentDigit * (TWO_PI / 10.0) + random(-0.14, 0.14);
  ctrlScale1 = random(0.18, 0.42);
  ctrlScale2 = random(0.18, 0.42);
}

function makeTrailLayer() {
  trailLayer = createGraphics(windowWidth, windowHeight);
  trailLayer.colorMode(HSB, 10, 100, 100, 100);
  trailLayer.background(0, 0, 4);
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  updateLayout();
  makeTrailLayer();
}

function draw() {
  background(0, 0, 4);

  let cx = W / 2.0;
  let cy = H / 2.0 - 25;
  let radius = 285;

  // Advance animation with gentle cubic easing
  progress += flowSpeed;
  let t0 = easeInOutCubic(constrain(progress - flowSpeed, 0, 1));
  let t1 = easeInOutCubic(constrain(progress, 0, 1));

  let x1 = cx + cos(a1) * radius;
  let y1 = cy + sin(a1) * radius;
  let x2 = cx + cos(a2) * radius;
  let y2 = cy + sin(a2) * radius;

  let cx1 = cx + cos(a1) * (radius * ctrlScale1);
  let cy1 = cy + sin(a1) * (radius * ctrlScale1);
  let cx2 = cx + cos(a2) * (radius * ctrlScale2);
  let cy2 = cy + sin(a2) * (radius * ctrlScale2);

  // Draw fading trails onto the dedicated graphics buffer
  trailLayer.push();
  trailLayer.translate(offsetX, offsetY);
  trailLayer.scale(viewScale);
  trailLayer.noStroke();
  trailLayer.fill(0, 0, 4, 2.2);
  trailLayer.rect(0, 0, W, H);

  trailLayer.noFill();
  trailLayer.strokeWeight(2.0);
  trailLayer.stroke(currentDigit, 75, 100, 75);

  trailLayer.beginShape();
  for (let i = 0; i <= 8; i++) {
    let stepT = lerp(t0, t1, i / 8.0);
    let bx = bezierPoint(x1, cx1, cx2, x2, stepT);
    let by = bezierPoint(y1, cy1, cy2, y2, stepT);
    trailLayer.vertex(bx, by);
  }
  trailLayer.endShape();
  trailLayer.pop();

  // Render the accumulated trails (already in screen space), then scale everything else
  image(trailLayer, 0, 0, width, height);

  push();
  translate(offsetX, offsetY);
  scale(viewScale);

  // Draw a soft glowing spark at the leading tip of the curve
  let tipX = bezierPoint(x1, cx1, cx2, x2, t1);
  let tipY = bezierPoint(y1, cy1, cy2, y2, t1);
  noStroke();
  fill(currentDigit, 60, 100, 30);
  ellipse(tipX, tipY, 14, 14);
  fill(currentDigit, 30, 100, 90);
  ellipse(tipX, tipY, 5, 5);

  // When the chord completes, generate the next digit of Pi
  if (progress >= 1.0) {
    progress = 0.0;
    prevDigit = currentDigit;
    currentDigit = nextPiDigit();
    digitCount++;

    addStreamChar(str(currentDigit), currentDigit);
    pickNewChordAngles();
  }

  // Render crisp foreground elements
  drawDialAndLabels(cx, cy, radius);
  drawCenterPiSymbol(cx, cy);
  drawSmoothTickerHUD();
  pop();
}

function pickNewChordAngles() {
  // Inherit previous endpoint values so the new curve starts seamlessly where the old one ended
  a1 = a2;
  ctrlScale1 = ctrlScale2;

  // Generate new destination angle and control scale for the new digit target
  let baseA2 = -HALF_PI + currentDigit * (TWO_PI / 10.0);
  a2 = baseA2 + random(-0.14, 0.14);
  ctrlScale2 = random(0.18, 0.42);
}

function drawDialAndLabels(cx, cy, radius) {
  noFill();
  stroke(0, 0, 100, 14);
  strokeWeight(1.2);
  ellipse(cx, cy, radius * 2, radius * 2);

  textAlign(CENTER, CENTER);
  textSize(17);

  for (let d = 0; d < 10; d++) {
    let angle = -HALF_PI + d * (TWO_PI / 10.0);
    let nx = cx + cos(angle) * radius;
    let ny = cy + sin(angle) * radius;

    let isActive = (d === currentDigit);

    // Soft halo for the active destination node
    if (isActive) {
      noStroke();
      fill(d, 75, 100, 22);
      ellipse(nx, ny, 24, 24);
    }

    fill(d, 75, isActive ? 100 : 55, isActive ? 100 : 65);
    noStroke();
    ellipse(nx, ny, isActive ? 9 : 5, isActive ? 9 : 5);

    let lx = cx + cos(angle) * (radius + 26);
    let ly = cy + sin(angle) * (radius + 26);
    fill(0, 0, isActive ? 100 : 60, isActive ? 100 : 75);
    text(d, lx, ly);
  }
}

function drawCenterPiSymbol(cx, cy) {
  noStroke();
  fill(0, 0, 4, 82);
  ellipse(cx, cy, 82, 82);

  stroke(0, 0, 100, 10);
  strokeWeight(1);
  ellipse(cx, cy, 82, 82);

  textAlign(CENTER, CENTER);
  textSize(44);
  noStroke();
  fill(currentDigit, 35, 100, 92);
  text("\u03C0", cx, cy - 4);
}

function drawSmoothTickerHUD() {
  // Subtle divider line above the ticker
  stroke(0, 0, 100, 8);
  strokeWeight(1);
  line(W * 0.15, H - 74, W * 0.85, H - 74);

  noStroke();
  textAlign(CENTER, CENTER);
  textSize(12);
  fill(0, 0, 50, 80);
  text("DIGIT #" + digitCount, W / 2.0, H - 56);

  // Update positions and draw each character with smooth horizontal glide and edge fades
  let total = ticker.length;
  let rightAnchor = W / 2.0 + (min(total, maxVisibleChars) * charSpacing) / 2.0 - charSpacing * 0.5;

  textSize(19);
  for (let i = 0; i < total; i++) {
    let sc = ticker[i];
    let indexFromRight = (total - 1) - i;

    sc.targetX = rightAnchor - indexFromRight * charSpacing;
    sc.x = lerp(sc.x, sc.targetX, 0.14);
    sc.alpha = lerp(sc.alpha, 100.0, 0.08);

    // Fade out older digits smoothly on the far left edge
    let edgeFade = 1.0;
    if (indexFromRight > maxVisibleChars - 7) {
      edgeFade = constrain(map(indexFromRight, maxVisibleChars - 7, maxVisibleChars, 1.0, 0.0), 0.0, 1.0);
    }

    let finalAlpha = sc.alpha * edgeFade;

    if (sc.digit >= 0) {
      // Highlight newest digit in its matching hue, older digits in clean soft white
      let sat = (indexFromRight === 0) ? 65 : 10;
      fill(sc.digit, sat, 98, finalAlpha);
    } else {
      fill(0, 0, 80, finalAlpha);
    }

    text(sc.ch, sc.x, H - 26);
  }

  // Remove characters once completely faded out on the left
  if (ticker.length > maxVisibleChars + 2) {
    ticker.shift();
  }
}

function addStreamChar(ch, digit) {
  let startX = W / 2.0 + (min(ticker.length + 1, maxVisibleChars) * charSpacing) / 2.0 + 10;
  ticker.push(new StreamChar(ch, digit, startX));
}

function easeInOutCubic(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - pow(-2 * x + 2, 3) / 2;
}

class StreamChar {
  constructor(ch, digit, startX) {
    this.ch = ch;
    this.digit = digit;
    this.x = startX;
    this.targetX = startX;
    this.alpha = 0;
  }
}

// Unbounded Gibbons Spigot Algorithm for infinite Pi digits
function nextPiDigit() {
  while (true) {
    if (4n * q + r - t < n * t) {
      let digit = Number(n);
      let nr = 10n * (r - n * t);
      n = (10n * (3n * q + r)) / t - 10n * n;
      q = q * 10n;
      r = nr;
      return digit;
    } else {
      let nr = (2n * q + r) * l;
      let nn = (q * (7n * k) + 2n + r * l) / (t * l);
      q = q * k;
      t = t * l;
      l = l + 2n;
      k = k + 1n;
      n = nn;
      r = nr;
    }
  }
}