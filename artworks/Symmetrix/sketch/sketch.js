// Symmetry Drawing Studio — p5.js conversion
// Responsive desktop sidebar / mobile top toolbar.
// Mouse, stylus and touch input are supported.

let symmetry = 12;
let angle = 0;
let hueValue = 180, satValue = 80, briValue = 100;
let rotationOffset = 0;
let autoSpin = true;
let explosionInProgress = false;
let paletteMode = 0;

const paletteNames = ["Rainbow", "Warm", "Cool", "Gold & Silver", "Ever-Changing", "NEON"];
let strokes = [];
let sparks = [];
let buttons = [];

const MAX_STROKES = 180;
const MAX_SPARKS = 55;
const BURST_AMOUNT = 6;

let panelWidth = 195;
let panelHeight = 0;
let mobileLayout = false;
let neonPulse = 0;
let drawingPointer = false;
let touchStartX = 0, touchStartY = 0, touchStartTime = 0;
let touchMovedEnough = false;

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(Math.min(2, displayDensity()));
  colorMode(HSB, 360, 100, 100, 100);
  strokeCap(ROUND);
  textFont("Arial");
  angle = TWO_PI / symmetry;
  calculateLayout();
  background(230, 45, 9);
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  calculateLayout();
}

function calculateLayout() {
  mobileLayout = width < 680 || (width < 850 && height > width);
  if (mobileLayout) {
    panelHeight = constrain(height * 0.30, 205, 255);
    panelWidth = width;
  } else {
    panelWidth = constrain(width * 0.195, 175, 220);
    panelHeight = height;
  }
  buildButtons();
}

function buildButtons() {
  buttons = [];
  if (mobileLayout) {
    const margin = 12, gap = 8;
    const usable = width - margin * 2;
    const colW = (usable - gap * 2) / 3;
    buttons.push(new SideButton("explode", "EXPLODE!", margin, 12, usable, 42, true));
    buttons.push(new SideButton("mirrors_down", "−", margin, 66, colW, 38, false));
    buttons.push(new SideButton("mirrors_up", "+", margin + colW + gap, 66, colW, 38, false));
    buttons.push(new SideButton("palette", "COLOUR MODE", margin + (colW + gap) * 2, 66, colW, 38, false));
    buttons.push(new SideButton("spin", "Spin: ON", margin, 114, colW, 38, false));
    buttons.push(new SideButton("clear", "Clear Canvas", margin + colW + gap, 114, colW * 2 + gap, 38, false));
  } else {
    const bx = 18, bw = panelWidth - 37;
    buttons.push(new SideButton("explode", "EXPLODE!", bx, 28, bw, 50, true));
    buttons.push(new SideButton("mirrors_down", "−", bx, 132, 44, 40, false));
    buttons.push(new SideButton("mirrors_up", "+", bx + bw - 44, 132, 44, 40, false));
    buttons.push(new SideButton("palette", "COLOUR MODE", bx, 198, bw, 46, false));
    buttons.push(new SideButton("spin", "Spin: ON", bx, 286, bw, 42, false));
    buttons.push(new SideButton("clear", "Clear Canvas", bx, 350, bw, 42, false));
  }
}

function draw() {
  neonPulse = (sin(frameCount * 0.09) + 1) * 0.5;

  noStroke();
  fill(230, 45, 9, 8);
  if (mobileLayout) rect(0, panelHeight, width, height - panelHeight);
  else rect(panelWidth, 0, width - panelWidth, height);

  if (autoSpin) rotationOffset += 0.003;
  updateBrushColor();

  const area = drawingArea();
  const centerX = area.x + area.w / 2;
  const centerY = area.y + area.h / 2;

  push();
  translate(centerX, centerY);
  rotate(rotationOffset);

  const px = pointerX(), py = pointerY();
  const ppx = previousPointerX(), ppy = previousPointerY();
  const rawMx = px - centerX, rawMy = py - centerY;
  const rawPmx = ppx - centerX, rawPmy = ppy - centerY;
  const mx = rawMx * cos(-rotationOffset) - rawMy * sin(-rotationOffset);
  const my = rawMx * sin(-rotationOffset) + rawMy * cos(-rotationOffset);
  const pmx = rawPmx * cos(-rotationOffset) - rawPmy * sin(-rotationOffset);
  const pmy = rawPmx * sin(-rotationOffset) + rawPmy * cos(-rotationOffset);

  const pointerInCanvas = isInDrawingArea(px, py);
  const pointerDown = mouseIsPressed || touches.length > 0;
  if (pointerDown && drawingPointer && pointerInCanvas && !explosionInProgress) {
    const speed = dist(mx, my, pmx, pmy);
    if (speed > 0.5) {
      const weight = constrain(map(speed, 0, 40, 9, 1.5), 1.5, 9);
      strokes.push(new StrokeSegment(mx, my, pmx, pmy, weight,
        hueValue, satValue, briValue, symmetry, paletteMode));
      if (strokes.length > MAX_STROKES) strokes.shift();

      if (speed > 3 && frameCount % 5 === 0 && sparks.length < MAX_SPARKS) {
        sparks.push(new Spark(mx, my, hueValue, satValue, false, paletteMode === 4));
      }
    }
  }

  updateStrokes();
  updateSparks();
  pop();

  drawSidePanel();
}

function drawingArea() {
  return mobileLayout
    ? { x: 0, y: panelHeight, w: width, h: height - panelHeight }
    : { x: panelWidth, y: 0, w: width - panelWidth, h: height };
}
function pointerX() { return touches.length ? touches[0].x : mouseX; }
function pointerY() { return touches.length ? touches[0].y : mouseY; }
function previousPointerX() { return touches.length ? (touches[0].x - (touches[0].x - pmouseX)) : pmouseX; }
function previousPointerY() { return touches.length ? (touches[0].y - (touches[0].y - pmouseY)) : pmouseY; }
function isInDrawingArea(x, y) {
  const a = drawingArea();
  return x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h;
}
function uiScale() { return constrain(min(width, height) / 700, 0.72, 1.15); }

function updateBrushColor() {
  const t = frameCount * 0.025;
  if (paletteMode === 0) {
    hueValue = (frameCount * 1.1) % 360; satValue = 85; briValue = 100;
  } else if (paletteMode === 1) {
    hueValue = map(sin(t), -1, 1, 0, 48); satValue = 88; briValue = 100;
  } else if (paletteMode === 2) {
    hueValue = map(sin(t), -1, 1, 175, 275); satValue = 82; briValue = 100;
  } else if (paletteMode === 3) {
    const wave = sin(t * 1.2);
    if (wave >= 0) {
      hueValue = map(wave, 0, 1, 38, 48);
      satValue = map(wave, 0, 1, 55, 85); briValue = 100;
    } else {
      hueValue = 215; satValue = map(wave, -1, 0, 14, 4); briValue = 98;
    }
  } else if (paletteMode === 4) {
    hueValue = (frameCount * 1.4) % 360; satValue = 85; briValue = 100;
  } else if (paletteMode === 5) {
    hueValue = (frameCount * 1.1) % 360; satValue = 100; briValue = 100;
  }
}

function drawSidePanel() {
  noStroke();
  fill(230, 40, 14, 96);
  if (mobileLayout) rect(0, 0, width, panelHeight);
  else rect(0, 0, panelWidth, height);

  stroke(230, 30, 30, 60); strokeWeight(1.5);
  if (mobileLayout) line(0, panelHeight, width, panelHeight);
  else line(panelWidth, 0, panelWidth, height);

  if (mobileLayout) {
    drawMobileStatus();
  } else {
    fill(0, 0, 100, 60); textAlign(CENTER, BOTTOM); textSize(12);
    text("MIRRORS", panelWidth / 2, 124);
    noStroke(); fill(230, 45, 10, 95); rect(70, 132, 54, 40, 8);
    fill(0, 0, 100, 95); textAlign(CENTER, CENTER); textSize(18);
    text(symmetry, panelWidth / 2, 151);
    fill(0, 0, 100, 85); textSize(11);
    text("CHOOSE YOUR COLOURS", panelWidth / 2, 185);
  }

  for (const b of buttons) {
    if (b.id === "spin") b.label = "Spin: " + (autoSpin ? "ON" : "OFF");
    b.display();
  }
  if (!mobileLayout) drawInstructions();
}

function drawMobileStatus() {
  const scale = uiScale();
  fill(0, 0, 100, 82); noStroke();
  textAlign(LEFT, CENTER); textSize(10 * scale);
  text("MIRRORS  " + symmetry, 14, 169);
  textAlign(RIGHT, CENTER);
  text(paletteNames[paletteMode].toUpperCase(), width - 14, 169);
  fill(0, 0, 100, 58); textAlign(CENTER, CENTER); textSize(9 * scale);
  text("Drag to draw  •  Tap canvas for a spark burst", width / 2, 190);
}

function drawInstructions() {
  noStroke(); fill(230, 38, 18, 98); rect(12, 455, panelWidth - 24, height - 467, 12);
  const s = uiScale();
  fill(0, 0, 100, 100); textAlign(LEFT, TOP); textSize(14 * s);
  text("HOW TO USE", 23, 469);
  stroke(210, 25, 75, 55); strokeWeight(1); line(23, 493, panelWidth - 23, 493); noStroke();
  fill(48, 85, 100, 100); textSize(11 * s); text("1. DRAW", 23, 505);
  fill(0, 0, 100, 92); textSize(10 * s);
  text("Hold LEFT mouse button or\ntouch and drag on the canvas.", 23, 522);
  fill(180, 65, 100, 100); textSize(11 * s); text("2. ADD A BURST", 23, 564);
  fill(0, 0, 100, 92); textSize(10 * s);
  text("RIGHT-CLICK or tap once on\nthe canvas without dragging.", 23, 581);
  fill(352, 65, 100, 100); textSize(11 * s); text("3. EXPLODE", 23, 637);
  fill(0, 0, 100, 92); textSize(10 * s);
  text("Click EXPLODE! or press E\nto send your artwork flying.", 23, 654);
  stroke(210, 25, 75, 55); line(23, 694, panelWidth - 23, 694); noStroke();
  fill(0, 0, 100, 95); textSize(10 * s); text("OTHER SHORTCUTS", 23, 706);
  fill(0, 0, 100, 78); textSize(9 * s);
  text("R = Toggle spin\nC = Change colours\nSPACE = Clear canvas", 23, 723);
}

function drawBurstAt(screenX, screenY) {
  if (explosionInProgress || !isInDrawingArea(screenX, screenY)) return;
  const area = drawingArea();
  const cx = area.x + area.w / 2, cy = area.y + area.h / 2;
  const rx = screenX - cx, ry = screenY - cy;
  const x = rx * cos(-rotationOffset) - ry * sin(-rotationOffset);
  const y = rx * sin(-rotationOffset) + ry * cos(-rotationOffset);
  for (let i = 0; i < BURST_AMOUNT && sparks.length < MAX_SPARKS; i++) {
    sparks.push(new Spark(x, y, hueValue, satValue, true, paletteMode === 4));
  }
}

function handleButtonAction(id) {
  if (id === "explode") explodeArtwork();
  else if (id === "mirrors_up") { symmetry = min(24, symmetry + 1); angle = TWO_PI / symmetry; }
  else if (id === "mirrors_down") { symmetry = max(3, symmetry - 1); angle = TWO_PI / symmetry; }
  else if (id === "palette") paletteMode = (paletteMode + 1) % paletteNames.length;
  else if (id === "spin") autoSpin = !autoSpin;
  else if (id === "clear") {
    strokes = []; sparks = []; explosionInProgress = false;
    background(230, 45, 9);
  }
}

function activateButtonAt(x, y) {
  for (const b of buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      handleButtonAction(b.id);
      return true;
    }
  }
  return false;
}

function mousePressed() {
  if (activateButtonAt(mouseX, mouseY)) { drawingPointer = false; return false; }
  if (isInDrawingArea(mouseX, mouseY)) {
    if (mouseButton === RIGHT) drawBurstAt(mouseX, mouseY);
    else drawingPointer = true;
  }
  return false;
}
function mouseReleased() { drawingPointer = false; return false; }

function touchStarted() {
  touchStartX = touches.length ? touches[0].x : mouseX;
  touchStartY = touches.length ? touches[0].y : mouseY;
  touchStartTime = millis();
  touchMovedEnough = false;
  if (activateButtonAt(touchStartX, touchStartY)) {
    drawingPointer = false;
    return false;
  }
  drawingPointer = isInDrawingArea(touchStartX, touchStartY);
  return false;
}
function touchMoved() {
  if (touches.length && dist(touchStartX, touchStartY, touches[0].x, touches[0].y) > 8) {
    touchMovedEnough = true;
  }
  return false;
}
function touchEnded() {
  if (!touchMovedEnough && drawingPointer && millis() - touchStartTime < 350) {
    drawBurstAt(touchStartX, touchStartY);
  }
  drawingPointer = false;
  return false;
}

function keyPressed() {
  if (key === "e" || key === "E") explodeArtwork();
  if (key === " ") handleButtonAction("clear");
  if (key === "r" || key === "R") handleButtonAction("spin");
  if (key === "c" || key === "C") handleButtonAction("palette");
  return false;
}

function updateStrokes() {
  for (let i = strokes.length - 1; i >= 0; i--) {
    const seg = strokes[i];
    seg.update();
    if (seg.isFullyOutside()) { strokes.splice(i, 1); continue; }
    const segAngle = TWO_PI / seg.sym;
    for (let j = 0; j < seg.sym; j++) {
      rotate(segAngle);
      seg.display();
      push(); scale(1, -1); seg.display(); pop();
    }
  }
  if (explosionInProgress && strokes.length === 0) {
    sparks = [];
    explosionInProgress = false;
  }
}

function explodeArtwork() {
  if (strokes.length === 0) {
    sparks = []; explosionInProgress = false; return;
  }
  explosionInProgress = true;
  for (const seg of strokes) seg.detonate();
  for (const s of sparks) {
    const a = atan2(s.y, s.x) + random(-0.4, 0.4);
    const force = random(6, 14);
    s.vx = cos(a) * force; s.vy = sin(a) * force;
  }
}

function updateSparks() {
  noStroke();
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i]; s.update();
    if (s.life <= 0) { sparks.splice(i, 1); continue; }
    for (let j = 0; j < symmetry; j++) {
      rotate(angle);
      fill(s.hue, s.sat, 100, s.life); circle(s.x, s.y, s.size);
      push(); scale(1, -1); circle(s.x, s.y, s.size); pop();
    }
  }
}

class SideButton {
  constructor(id, label, x, y, w, h, isAccent) {
    Object.assign(this, {id, label, x, y, w, h, isAccent});
  }
  isHovered() {
    return !("ontouchstart" in window) && mouseX >= this.x && mouseX <= this.x + this.w &&
      mouseY >= this.y && mouseY <= this.y + this.h;
  }
  display() {
    const hover = this.isHovered();
    if (this.id === "palette") {
      noStroke(); fill(230, 45, hover ? 38 : 27, 100); rect(this.x, this.y, this.w, this.h, 10);
      noFill(); stroke(210, 40, hover ? 100 : 65, 90); strokeWeight(1.5);
      rect(this.x + 4, this.y + 4, this.w - 8, this.h - 8, 8);
      noStroke(); fill(hueValue, satValue, briValue, 100);
      circle(this.x + 19, this.y + this.h / 2, 15);
      fill(0, 0, 100, 100); textAlign(CENTER, CENTER);
      textSize(mobileLayout ? 9 : 12);
      const label = mobileLayout ? paletteNames[paletteMode].toUpperCase() : "COLOUR MODE";
      text(label, this.x + this.w * 0.66, this.y + this.h / 2);
      return;
    }
    if (this.isAccent) {
      fill(352, hover ? 85 : 75, hover ? 100 : 88, 95);
      stroke(352, 50, 100, hover ? 100 : 60);
    } else {
      fill(230, 35, hover ? 32 : 22, 95);
      stroke(210, 40, hover ? 90 : 45, 70);
    }
    strokeWeight(1.5); rect(this.x, this.y, this.w, this.h, 10);
    fill(0, 0, 100, 95); textAlign(CENTER, CENTER);
    textSize(this.isAccent ? 15 : (this.id.startsWith("mirrors") ? 18 : 12));
    text(this.label, this.x + this.w / 2, this.y + this.h / 2 - 1);
  }
}

class StrokeSegment {
  constructor(x1, y1, x2, y2, weight, hue, sat, bri, sym, paletteAtCreation) {
    Object.assign(this, {x1,y1,x2,y2,weight,hue,sat,bri,sym});
    this.vx = 0; this.vy = 0; this.spin = 0; this.rot = 0; this.life = 100;
    this.neonStroke = paletteAtCreation === 5;
    this.everChanging = paletteAtCreation === 4;
    this.exploding = false;
  }
  detonate() {
    if (this.exploding) return;
    this.exploding = true;
    const midX = (this.x1 + this.x2) * 0.5, midY = (this.y1 + this.y2) * 0.5;
    const blastAngle = atan2(midY, midX) + random(-0.45, 0.45);
    const speed = random(4, 15);
    this.vx = cos(blastAngle) * speed; this.vy = sin(blastAngle) * speed;
    this.spin = random(-0.18, 0.18);
  }
  update() {
    if (this.everChanging) this.hue = (this.hue + 1.4) % 360;
    if (!this.exploding) return;
    this.x1 += this.vx; this.y1 += this.vy; this.x2 += this.vx; this.y2 += this.vy;
    this.vx *= 0.999; this.vy *= 0.999; this.rot += this.spin;
    const a = drawingArea(), cx = a.x + a.w / 2, cy = a.y + a.h / 2;
    const left = a.x - cx, right = a.x + a.w - cx;
    const top = a.y - cy, bottom = a.y + a.h - cy;
    const minX = min(this.x1,this.x2), maxX = max(this.x1,this.x2);
    const minY = min(this.y1,this.y2), maxY = max(this.y1,this.y2);
    const clearance = min(min(maxX-left,right-minX), min(maxY-top,bottom-minY));
    this.life = constrain(map(clearance,0,100,0,100),0,100);
  }
  isFullyOutside() {
    if (!this.exploding) return false;
    const a = drawingArea(), cx = a.x + a.w/2, cy = a.y + a.h/2;
    const left=a.x-cx, right=a.x+a.w-cx, top=a.y-cy, bottom=a.y+a.h-cy;
    return (this.x1<left&&this.x2<left)||(this.x1>right&&this.x2>right)||
      (this.y1<top&&this.y2<top)||(this.y1>bottom&&this.y2>bottom);
  }
  display() {
    push();
    if (this.exploding) {
      const cx=(this.x1+this.x2)*0.5, cy=(this.y1+this.y2)*0.5;
      translate(cx,cy); rotate(this.rot); translate(-cx,-cy);
    }
    if (this.neonStroke) {
      if (!this.exploding && this.life>30) {
        const glowSize=map(neonPulse,0,1,1.2,2.6), glowAlpha=map(neonPulse,0,1,2,17);
        const glowBrightness=map(neonPulse,0,1,30,82);
        stroke(this.hue,100,glowBrightness,glowAlpha*(this.life/100));
        strokeWeight(this.weight*glowSize); line(this.x1,this.y1,this.x2,this.y2);
      }
      stroke(this.hue,100,100,this.life); strokeWeight(this.weight*0.8);
      line(this.x1,this.y1,this.x2,this.y2);
    } else {
      stroke(this.hue,this.sat,this.bri,this.life*0.07);
      strokeWeight(this.weight*1.3); line(this.x1,this.y1,this.x2,this.y2);
      stroke((this.hue+15)%360,this.sat*0.3,100,this.life*0.95);
      strokeWeight(this.weight*0.6); line(this.x1,this.y1,this.x2,this.y2);
    }
    pop();
  }
}

class Spark {
  constructor(x,y,hue,sat,isBurst,everChanging) {
    Object.assign(this,{x,y,isBurst,everChanging});
    const a=random(TWO_PI), speed=isBurst?random(1.8,3.5):random(0.3,1.2);
    this.vx=cos(a)*speed; this.vy=sin(a)*speed;
    this.hue=(hue+random(-20,20)+360)%360; this.sat=sat;
    this.size=isBurst?random(2.5,5):random(1.5,3.8); this.life=90;
  }
  update() {
    if (this.everChanging) this.hue=(this.hue+1.8)%360;
    if (!this.isBurst) {
      const flow=sin(this.x*0.012+frameCount*0.025)+cos(this.y*0.012-frameCount*0.02);
      this.vx+=cos(flow)*0.025; this.vy+=sin(flow)*0.025;
      this.vx*=0.96; this.vy*=0.96;
    } else { this.vx*=0.95; this.vy*=0.95; }
    this.x+=this.vx; this.y+=this.vy; this.life-=1.3;
  }
}