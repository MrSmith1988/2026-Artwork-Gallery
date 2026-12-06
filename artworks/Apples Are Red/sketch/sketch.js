// Draw an apple - p5.js (responsive + touch/mouse)

let timesPlayed = 0;
let drawing = false;
let lastX = 0, lastY = 0;
let lastTouchTime = -10000;

let submitButton;
let layer; // holds the drawing so the text can be redrawn cleanly every frame

const BTN_W = 190;
const BTN_H = 44;
const FOOTER_H = 130; // reserved strip at the bottom for text + button

let feedbackMessages = [
  "Maybe try to make it more circular",
  "I think that's too much go back",
  "try adding more leaves",
  "add texture",
  "That's not good at all, change it",
  "Less of that, it's not that hard",
  "Is that even an apple?",
  "Stop, just give up"
];

function setup() {
  let canvas = createCanvas(windowWidth, windowHeight);
  canvas.style("display", "block");
  canvas.style("touch-action", "none");

  // Stop the page itself from scrolling or showing margins
  document.body.style.margin = "0";
  document.body.style.overflow = "hidden";

  textFont("Arial");

  makeLayer(width, height);

  submitButton = createButton("SUBMIT DRAWING");
  submitButton.style("font-size", "16px");
  submitButton.style("padding", "0");
  submitButton.style("width", BTN_W + "px");
  submitButton.style("height", BTN_H + "px");
  submitButton.style("background-color", "#2563eb");
  submitButton.style("color", "white");
  submitButton.style("border", "none");
  submitButton.style("border-radius", "8px");
  submitButton.style("cursor", "pointer");
  submitButton.style("touch-action", "manipulation");
  submitButton.elt.addEventListener("click", submitDrawing);

  positionButton();
}

function makeLayer(w, h) {
  let newLayer = createGraphics(w, h);
  newLayer.background(255);
  newLayer.stroke(0, 0, 255);
  newLayer.strokeWeight(2);
  newLayer.strokeCap(ROUND);

  // Keep the existing drawing when the window is resized
  if (layer) {
    newLayer.image(layer, 0, 0);
    layer.remove();
  }
  layer = newLayer;
}

function draw() {
  background(255);
  image(layer, 0, 0, width, height);

  // Footer strip so text never overlaps the drawing
  noStroke();
  fill(255);
  rect(0, height - FOOTER_H, width, FOOTER_H);
  stroke(220);
  strokeWeight(1);
  line(0, height - FOOTER_H, width, height - FOOTER_H);

  // Message
  let message;
  if (timesPlayed === 0) {
    message = isTouchDevice()
      ? "Draw an apple, then press SUBMIT"
      : "Draw an apple, press SPACE to submit";
  } else {
    message = feedbackMessages[min(timesPlayed - 1, feedbackMessages.length - 1)];
  }

  let fontSize = constrain(width * 0.04, 16, 32);
  noStroke();
  fill(0);
  textSize(fontSize);
  textLeading(fontSize * 1.25);
  textAlign(CENTER, CENTER);

  // Box starts at the left padding (not the centre), so wrapped text stays on screen
  let padX = width * 0.05;
  let boxY = height - FOOTER_H + 6;
  let boxH = FOOTER_H - BTN_H - 30;
  text(message, padX, boxY, width - padX * 2, boxH);
}

// ---------- Drawing ----------

function inDrawArea(x, y) {
  return y < height - FOOTER_H && !isOverButton(x, y);
}

function startStroke(x, y) {
  if (!inDrawArea(x, y)) return false;
  drawing = true;
  lastX = x;
  lastY = y;
  layer.stroke(0, 0, 255);
  layer.strokeWeight(2);
  layer.point(x, y); // so a simple tap leaves a dot
  return true;
}

function moveStroke(x, y) {
  if (!drawing) return;
  if (y >= height - FOOTER_H) {
    // Pointer wandered into the footer: stop drawing the line there
    lastX = x;
    lastY = y;
    return;
  }
  layer.stroke(0, 0, 255);
  layer.strokeWeight(2);
  layer.line(lastX, lastY, x, y);
  lastX = x;
  lastY = y;
}

function endStroke() {
  drawing = false;
}

// Mouse
function mousePressed() {
  if (millis() - lastTouchTime < 500) return; // ignore emulated mouse after touch
  if (startStroke(mouseX, mouseY)) return false;
}

function mouseDragged() {
  if (millis() - lastTouchTime < 500) return;
  moveStroke(mouseX, mouseY);
  return false;
}

function mouseReleased() {
  if (millis() - lastTouchTime < 500) return;
  endStroke();
}

// Touch
function touchStarted() {
  lastTouchTime = millis();
  if (touches.length === 0) return true;
  let t = touches[0];
  if (isOverButton(t.x, t.y)) return true; // let the button receive the tap
  startStroke(t.x, t.y);
  return false;
}

function touchMoved() {
  lastTouchTime = millis();
  if (touches.length > 0) moveStroke(touches[0].x, touches[0].y);
  return false;
}

function touchEnded() {
  lastTouchTime = millis();
  endStroke();
  return false;
}

// ---------- Submit ----------

function keyPressed() {
  if (key === " ") {
    submitDrawing();
    return false;
  }
}

function submitDrawing() {
  timesPlayed++;
  layer.background(255);
  drawing = false;
}

// ---------- Layout helpers ----------

function isOverButton(x, y) {
  let bx = width / 2 - BTN_W / 2;
  let by = height - BTN_H - 12;
  return x >= bx && x <= bx + BTN_W && y >= by && y <= by + BTN_H;
}

function positionButton() {
  submitButton.position(width / 2 - BTN_W / 2, height - BTN_H - 12);
}

function isTouchDevice() {
  return "ontouchstart" in window || navigator.maxTouchPoints > 0;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  makeLayer(windowWidth, windowHeight);
  positionButton();
}