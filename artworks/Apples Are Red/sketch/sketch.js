
let timesPlayed = 0;
let drawing = false;

let submitButton;
let canvas;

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
  canvas = createCanvas(windowWidth, windowHeight);
  canvas.style("display", "block");

  background(255);

  stroke(0, 0, 255);
  strokeWeight(2);
  strokeCap(ROUND);

  textFont("Arial");

  // Mobile-friendly submit button
  submitButton = createButton("SUBMIT DRAWING");
  submitButton.position(0, 0);
  submitButton.mousePressed(submitDrawing);

  submitButton.style("font-size", "16px");
  submitButton.style("padding", "12px 24px");
  submitButton.style("background-color", "#2563eb");
  submitButton.style("color", "white");
  submitButton.style("border", "none");
  submitButton.style("border-radius", "8px");
  submitButton.style("cursor", "pointer");
  submitButton.style("touch-action", "manipulation");

  positionButton();
}

function draw() {
  // Display instructions and feedback
  noStroke();
  fill(0);

  let message;

  if (timesPlayed === 0) {
    message = "Draw an apple, press SPACE to submit";
  } else {
    message = feedbackMessages[
      min(timesPlayed - 1, feedbackMessages.length - 1)
    ];
  }

  let fontSize = constrain(width * 0.035, 16, 32);

  textSize(fontSize);
  textAlign(CENTER, CENTER);

  text(
    message,
    width / 2,
    height - max(60, height * 0.15),
    width * 0.9
  );

  positionButton();
}

function mousePressed() {
  if (!isOverButton(mouseX, mouseY)) {
    drawing = true;
    return false;
  }
}

function mouseReleased() {
  drawing = false;
}

function mouseDragged() {
  if (drawing && !isOverButton(mouseX, mouseY)) {
    stroke(0, 0, 255);
    strokeWeight(2);
    line(pmouseX, pmouseY, mouseX, mouseY);
  }

  return false;
}

// Touch drawing support
function touchStarted() {
  if (isOverButton(mouseX, mouseY)) {
    return true;
  }

  drawing = true;
  return false;
}

function touchMoved() {
  if (drawing) {
    stroke(0, 0, 255);
    strokeWeight(2);
    line(pmouseX, pmouseY, mouseX, mouseY);
  }

  return false;
}

function touchEnded() {
  drawing = false;
  return false;
}

// Submit using SPACE or button
function keyPressed() {
  if (key === " ") {
    submitDrawing();
    return false;
  }
}

function submitDrawing() {
  timesPlayed++;

  background(255);
  drawing = false;
}

// Check whether pointer is over submit button
function isOverButton(x, y) {
  let buttonX = width / 2 - 85;
  let buttonY = height - 45;

  return (
    x >= buttonX &&
    x <= buttonX + 170 &&
    y >= buttonY &&
    y <= buttonY + 40
  );
}

// Responsive button positioning
function positionButton() {
  let buttonWidth = 170;
  let buttonHeight = 40;

  submitButton.position(
    width / 2 - buttonWidth / 2,
    height - buttonHeight - 10
  );
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  background(255);
  positionButton();
}
