// =====================================================================
//  "In this town..." animated story generator  (p5.js)
//
//  Each story types itself out at the top while an animated scene plays
//  underneath. Stories play in a shuffled order, so all 15 show before
//  any of them repeats.
//
//  Tap, click, or press SPACE to skip to the next story.
// =====================================================================

const stories = [
  ["In this town everyone goes out partying, except for me. Huss huss", "*as he wraps a burger*"],
  ["In this town everybody sleeps at night, but not me", "*as he alphabetises his spice rack at 3am*"],
  ["In this town everybody goes to the gym, but not me grr grr", "*as he lifts a single Tim Tam*"],
  ["In this town everybody drives a car, but not me vroom vroom", "*as he rides a shopping trolley down the highway*"],
  ["In this town everybody loves summer, but not me", "*as he moves into the supermarket freezer*"],
  ["In this town everybody has a pet dog, but not me", "*as he walks a potato on a tiny leash*"],
  ["In this town everybody is afraid of seagulls, but not me", "*as he becomes the seagull*"],
  ["In this town everybody wakes up early, but not me snore snore", "*as he sleeps through all 47 alarms*"],
  ["In this town everybody knows how to swim, but not me splash splash", "*as he wears 9 floaties in the shower*"],
  ["In this town everybody touches grass, but not me", "*as he touches a picture of grass on his screen*"],
  ["In this town everybody is a villain, but not me mwahaha", "*as he returns his shopping trolley to the bay*"],
  ["In this town everybody can sing, but not me la la la", "*as every window in the street shatters*"],
  ["In this town everybody goes to the beach, but not me", "*as he fills his bathtub with sand and turns on a fan*"],
  ["In this town everybody does their homework, but not me", "*as he feeds it to the printer one page at a time*"],
  ["In this town everybody believes in ghosts, but not me", "*as he politely asks the chair to stop moving*"]
];

// ---------- virtual stage & responsive layout ----------
const BASE_W = 1000;
const BASE_H = 720;
let stageScale = 1;
let stageX = 0;
let stageY = 0;
let lastInputTime = 0;

// ---------- timing settings ----------
const OPENER = "In this town...";
const openerPause = 800;     // ms pause after "In this town..."
const typeSpeed = 0.55;      // characters typed per frame
const holdTime = 7000;       // ms the finished story stays on screen

// ---------- story state ----------
const TYPING = 0, ACTION = 1, HOLD = 2, FADE = 3;
let state;
let current = -1;
let mainLine = "";
let actionLine = "";
let charsShown = 0;
let actionAlpha = 0;
let actionScale = 2.5;
let holdStart = 0;
let pauseStart = -1;
let fadeOverlay = 0;
let deck = [];

// ---------- animation helpers ----------
let t = 0;                   // seconds since the current story started
let storyStart = 0;
let hLx = 0, hLy = 0, hRx = 0, hRy = 0;  // hand positions of the last guy drawn
let eLx = 0, eLy = 0, eRx = 0, eRy = 0;  // elbow positions
let headX = 0, headY = 0;                // head centre of the last guy/head drawn
let SKIN, HAIR;

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(min(window.devicePixelRatio || 1, 2));
  textFont("sans-serif");
  textStyle(BOLD);
  SKIN = color(245, 200, 160);
  HAIR = color(70, 45, 30);
  updateStageTransform();
  nextStory();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  updateStageTransform();
}

function updateStageTransform() {
  stageScale = min(width / BASE_W, height / BASE_H);
  stageX = (width - BASE_W * stageScale) * 0.5;
  stageY = (height - BASE_H * stageScale) * 0.5;
}

function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = floor(random(i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
}

function nextStory() {
  if (deck.length === 0) {
    for (let i = 0; i < stories.length; i++) deck.push(i);
    shuffleArray(deck);
    if (deck[0] === current && deck.length > 1) {
      deck.shift();
      deck.push(current);
    }
  }
  current = deck.shift();

  let rest = stories[current][0];
  const prefix = "In this town ";
  if (rest.startsWith(prefix)) rest = rest.slice(prefix.length);
  mainLine = `${OPENER} ${rest}`;
  actionLine = stories[current][1];

  state = TYPING;
  charsShown = 0;
  actionAlpha = 0;
  actionScale = 2.5;
  pauseStart = -1;
  fadeOverlay = 0;
  storyStart = millis();
}

function draw() {
  t = (millis() - storyStart) / 1000.0;

  // Full-bleed outer backdrop so mobile / ultrawide screens have no harsh seams
  background(18, 18, 26);

  push();
  translate(stageX, stageY);
  scale(stageScale);

  // Clip stage contents to the 1000x720 virtual frame
  rectMode(CORNER);
  textAlign(CENTER, CENTER);
  noStroke();

  // Scene, with a gentle zoom-in at the start
  push();
  const z = 1 + 0.06 * max(0, 1 - t / 0.8);
  translate(BASE_W / 2, BASE_H / 2);
  scale(z);
  translate(-BASE_W / 2, -BASE_H / 2);
  drawScene(current);
  pop();

  drawTextPanel();

  // Fade in / fade out
  const intro = max(0, 1 - t / 0.6) * 255;
  const overlay = max(intro, fadeOverlay);
  if (overlay > 0) {
    noStroke();
    fill(0, overlay);
    rect(0, 0, BASE_W, BASE_H);
  }

  updateState();

  fill(0, 135);
  textSize(14);
  textAlign(RIGHT, BOTTOM);
  text("tap, click, or SPACE to skip", BASE_W - 14, BASE_H - 9);
  fill(255, 215);
  text("tap, click, or SPACE to skip", BASE_W - 15, BASE_H - 10);

  pop();
}

function drawScene(i) {
  switch (i) {
    case 0:  sceneBurger();    break;
    case 1:  sceneSpices();    break;
    case 2:  sceneGym();       break;
    case 3:  sceneTrolley();   break;
    case 4:  sceneFreezer();   break;
    case 5:  scenePotato();    break;
    case 6:  sceneSeagull();   break;
    case 7:  sceneAlarms();    break;
    case 8:  sceneShower();    break;
    case 9:  sceneGrass();     break;
    case 10: sceneVillain();   break;
    case 11: sceneSinging();   break;
    case 12: sceneBathBeach(); break;
    case 13: scenePrinter();   break;
    case 14: sceneGhost();     break;
  }
}

function drawTextPanel() {
  noStroke();
  fill(0, 175);
  rect(30, 15, BASE_W - 60, 165, 18);

  let shown = mainLine.slice(0, min(floor(charsShown), mainLine.length));
  if (state === TYPING && frameCount % 30 < 15) shown += "|";
  fill(255);
  textSize(30);
  textAlign(CENTER, CENTER);
  text(shown, 60, 22, BASE_W - 120, 100);

  if (state >= ACTION) {
    push();
    translate(BASE_W / 2, 145);
    scale(actionScale);
    fill(255, 215, 60, actionAlpha);
    textSize(24);
    text(actionLine, 0, 0);
    pop();
  }
}

function updateState() {
  switch (state) {
    case TYPING:
      if (charsShown >= OPENER.length && pauseStart === -1) pauseStart = millis();
      if (pauseStart !== -1 && millis() - pauseStart < openerPause && charsShown < OPENER.length + 1) break;
      charsShown += typeSpeed;
      if (charsShown >= mainLine.length) {
        charsShown = mainLine.length;
        state = ACTION;
      }
      break;
    case ACTION:
      actionAlpha = min(255, actionAlpha + 15);
      actionScale += (1 - actionScale) * 0.15;
      if (abs(actionScale - 1) < 0.01 && actionAlpha >= 255) {
        actionScale = 1;
        state = HOLD;
        holdStart = millis();
      }
      break;
    case HOLD:
      if (millis() - holdStart > holdTime) state = FADE;
      break;
    case FADE:
      fadeOverlay += 10;
      if (fadeOverlay >= 255) nextStory();
      break;
  }
}

function isInsideStage(px, py) {
  return px >= stageX && px <= stageX + BASE_W * stageScale &&
         py >= stageY && py <= stageY + BASE_H * stageScale;
}

function triggerSkipOnce() {
  const now = millis();
  if (now - lastInputTime < 220) return;
  lastInputTime = now;
  skip();
}

function touchStarted() {
  if (touches && touches.length > 0) {
    const tx = touches[0].x;
    const ty = touches[0].y;
    if (isInsideStage(tx, ty)) {
      triggerSkipOnce();
      return false;
    }
  }
  triggerSkipOnce();
  return false;
}

function mousePressed() {
  if (touches && touches.length > 0) return;
  triggerSkipOnce();
}

function keyPressed() {
  if (key === " " || keyCode === 32) {
    triggerSkipOnce();
    return false;
  }
}

function skip() {
  if (state === TYPING) {
    charsShown = mainLine.length;
  } else if (state !== FADE) {
    state = FADE;
  }
}

// =====================================================================
//  SCENES
// =====================================================================

// ---------- 0: partying vs wrapping burgers ----------
function sceneBurger() {
  noStroke();
  fill(252, 226, 180);
  rect(0, 0, BASE_W, BASE_H);
  for (let ix = 0; ix < BASE_W; ix += 40) {
    for (let iy = 440; iy < 610; iy += 40) {
      fill(((ix + iy) / 40) % 2 === 0 ? color(220, 60, 50) : color(245, 240, 230));
      rect(ix, iy, 40, 40);
    }
  }

  // window: the party everyone else is at
  const wx = 40, wy = 195, ww = 360, wh = 230;
  fill(25, 10, 45);
  rect(wx, wy, ww, wh);
  const beams = [
    color(255, 60, 180, 70),
    color(60, 200, 255, 70),
    color(255, 230, 60, 70),
    color(120, 255, 120, 70)
  ];
  for (let i = 0; i < 4; i++) {
    const a = sin(t * 2 + i * 1.7) * 0.6;
    const bx = wx + ww / 2;
    fill(beams[i]);
    triangle(bx, wy + 25, bx + sin(a) * 260 - 45, wy + wh, bx + sin(a) * 260 + 45, wy + wh);
  }
  for (let i = 0; i < 6; i++) {
    const dx = wx + 35 + i * 55;
    const bounce = abs(sin(t * 7 + i)) * 18;
    const dy = wy + wh - 10 - bounce;
    const arm = sin(t * 7 + i);
    fill(10, 0, 20);
    ellipse(dx, dy - 52, 22, 22);
    rect(dx - 9, dy - 42, 18, 42, 5);
    stroke(10, 0, 20);
    strokeWeight(5);
    line(dx - 8, dy - 36, dx - 22, dy - 60 + arm * 10);
    line(dx + 8, dy - 36, dx + 22, dy - 60 - arm * 10);
    noStroke();
  }
  fill(210);
  ellipse(wx + ww / 2, wy + 25, 34, 34);
  for (let i = 0; i < 6; i++) {
    fill(255, 150 + 105 * sin(t * 10 + i));
    ellipse(wx + ww / 2 - 10 + (i % 3) * 10, wy + 18 + floor(i / 3) * 12, 5, 5);
  }
  for (let i = 0; i < 3; i++) floatNote(wx + 70 + i * 110, wy + 140, 2, i * 0.7, 90, color(255), 22);
  fill(255, 60, 180, 150 + 105 * sin(t * 6));
  textSize(22);
  text("PARTY!!", wx + 70, wy + 30);
  noFill();
  stroke(120, 70, 40);
  strokeWeight(10);
  rect(wx, wy, ww, wh);
  strokeWeight(5);
  line(wx + ww / 2, wy, wx + ww / 2, wy + wh);
  noStroke();

  // shop sign + order tickets
  fill(200, 30, 30);
  rect(600, 195, 360, 80, 14);
  fill(255, 205, 40);
  textSize(46);
  text("BURGERS", 780, 233);
  stroke(150);
  strokeWeight(3);
  line(610, 300, 950, 300);
  noStroke();
  for (let i = 0; i < 6; i++) {
    push();
    translate(630 + i * 55, 300);
    rotate(sin(t * 2 + i) * 0.08);
    fill(255);
    rect(-18, 0, 36, 50);
    fill(150);
    rect(-12, 10, 24, 3);
    rect(-12, 20, 18, 3);
    rect(-12, 30, 22, 3);
    pop();
  }

  // heat lamp
  fill(90);
  rect(470, 400, 180, 18, 6);
  fill(255, 150, 50, 35);
  quad(480, 418, 640, 418, 700, 610, 420, 610);

  // the guy
  const gx = 560, gy = 715, s = 1.2;
  const w = sin(t * 7);
  drawGuy(gx, gy, s, -0.5, 1.45 + w * 0.25, 0.5, -1.45 + sin(t * 7 + 0.8) * 0.25, 0, 0, 6, color(220, 40, 40), color(40), false);
  fill(250);
  rect(gx - 20 * s, gy - 118 * s, 40 * s, 55 * s, 5);
  fill(255);
  rect(gx + 6 * s, gy - 140 * s, 16 * s, 8 * s, 2);
  // cap
  fill(200, 30, 30);
  arc(headX, headY - 12 * s, 66 * s, 50 * s, PI, TWO_PI);
  ellipse(headX, headY - 12 * s, 76 * s, 12 * s);
  fill(255, 205, 40);
  ellipse(headX, headY - 24 * s, 14 * s, 14 * s);
  // tear sliding down
  fill(120, 180, 255);
  ellipse(headX + 15 * s, headY + 4 * s + wrap(t * 25, 25), 6, 9);

  // counter
  fill(205, 210, 215);
  rect(0, 605, BASE_W, 32);
  fill(150, 155, 160);
  rect(0, 637, BASE_W, 83);
  fill(220, 60, 50);
  rect(0, 662, BASE_W, 12);

  // the burger-wrapping cycle
  const cyc = 2.6;
  const done = floor(t / cyc);
  const p = wrap(t, cyc) / cyc;
  const bx = 560, by = 625;
  for (let i = 0; i < min(done, 10); i++) {
    drawWrapped(700 + (i % 5) * 48, 622 - floor(i / 5) * 24, 1);
  }
  if (p < 0.6) {
    const pop = constrain(p / 0.12, 0, 1);
    fill(245, 235, 210);
    quad(bx - 75, by + 6, bx + 75, by + 6, bx + 65, by - 6, bx - 65, by - 6);
    fill(220, 60, 50);
    rect(bx - 70, by - 1, 140, 3);
    drawBurger(bx, by, 0.5 + 0.5 * pop);
    const f = constrain((p - 0.25) / 0.35, 0, 1);
    if (f > 0) {
      fill(245, 235, 210);
      stroke(210, 190, 160);
      strokeWeight(1);
      triangle(bx - 70, by + 4, bx - 30, by + 4, lerp(bx - 115, bx + 10, f), lerp(by + 8, by - 45, f));
      triangle(bx + 70, by + 4, bx + 30, by + 4, lerp(bx + 115, bx - 10, f), lerp(by + 8, by - 42, f));
      noStroke();
    }
  } else if (p < 0.85) {
    const sq = (p - 0.6) / 0.25;
    drawWrapped(bx, by, 1.5 - 0.5 * sq);
  } else {
    const sl = (p - 0.85) / 0.15;
    const slot = min(done, 9);
    const tx = 700 + (slot % 5) * 48, ty = 622 - floor(slot / 5) * 24;
    drawWrapped(lerp(bx, tx, sl), lerp(by, ty, sl) - sin(sl * PI) * 40, 1);
  }

  // steam
  noFill();
  stroke(255, 160);
  strokeWeight(3);
  for (let i = 0; i < 3; i++) {
    const lt = wrap(t + i * 0.5, 1.5) / 1.5;
    const sx = bx - 20 + i * 20;
    stroke(255, 200 * (1 - lt));
    bezier(sx, by - 45, sx - 10, by - 60 - lt * 20, sx + 10, by - 70 - lt * 20, sx, by - 85 - lt * 30);
  }
  noStroke();

  // huss huss
  floatText("huss", headX + 75, headY - 10, 2.0, 0, 60, color(90, 60, 60), 28);
  floatText("huss", headX + 105, headY + 15, 2.0, 1.0, 60, color(90, 60, 60), 24);
}

function drawBurger(x, y, sc) {
  push();
  translate(x, y);
  scale(sc);
  noStroke();
  fill(215, 150, 70);
  rect(-32, -10, 64, 10, 0, 0, 6, 6);
  fill(110, 60, 30);
  rect(-35, -19, 70, 10, 5);
  fill(255, 200, 40);
  triangle(-30, -19, 30, -19, 10, -11);
  fill(80, 180, 60);
  for (let i = -30; i < 30; i += 10) ellipse(i + 5, -21, 14, 7);
  fill(225, 155, 70);
  arc(0, -22, 68, 40, PI, TWO_PI);
  fill(255, 240, 200);
  for (let i = 0; i < 5; i++) ellipse(-18 + i * 9, -33 + (i % 2) * 5, 4, 2.5);
  pop();
}

function drawWrapped(x, y, sc) {
  push();
  translate(x, y);
  scale(sc);
  noStroke();
  fill(245, 235, 210);
  rect(-22, -22, 44, 22, 6);
  fill(220, 60, 50);
  rect(-22, -14, 44, 5);
  stroke(200, 185, 150);
  strokeWeight(1);
  line(-10, -22, 0, -12);
  line(10, -22, 0, -12);
  noStroke();
  pop();
}

// ---------- 1: spice rack at 3am ----------
function sceneSpices() {
  noStroke();
  fill(35, 40, 80);
  rect(0, 0, BASE_W, BASE_H);
  fill(60, 50, 75);
  rect(0, 650, BASE_W, 70);

  // window with moon
  fill(15, 15, 40);
  rect(50, 200, 220, 200);
  for (let i = 0; i < 14; i++) {
    fill(255, 100 + 155 * abs(sin(t * 2 + i)));
    ellipse(60 + ((i * 53) % 200), 215 + ((i * 37) % 170), 3, 3);
  }
  fill(255, 250, 200);
  ellipse(200, 255, 50, 50);
  fill(15, 15, 40);
  ellipse(213, 247, 44, 44);
  noFill();
  stroke(90, 70, 60);
  strokeWeight(8);
  rect(50, 200, 220, 200);
  strokeWeight(5);
  line(160, 200, 160, 400);
  noStroke();

  // wall clock
  const cx = 390, cy = 260;
  fill(240);
  ellipse(cx, cy, 90, 90);
  stroke(30);
  strokeWeight(5);
  line(cx, cy, cx + 22, cy);
  strokeWeight(3);
  line(cx, cy, cx, cy - 34);
  stroke(220, 40, 40);
  strokeWeight(2);
  const sa = (wrap(t, 60) / 60) * TWO_PI;
  line(cx, cy, cx + sin(sa) * 38, cy - cos(sa) * 38);
  noStroke();
  fill(255, 90, 90);
  textSize(20);
  text("3:00 AM", cx, cy + 62);

  // little lamp glow
  for (let r = 0; r < 8; r++) {
    fill(255, 220, 130, 10);
    ellipse(700, 430, 700 - r * 70, 520 - r * 50);
  }

  // spice rack
  fill(130, 80, 45);
  rect(590, 195, 14, 340);
  rect(936, 195, 14, 340);
  const shelfY = [300, 410, 520];
  for (const sy of shelfY) rect(590, sy, 360, 14);
  const letters = "ABCDEFGHIJKLMNOPQRSTU";
  const lids = [color(220, 60, 50), color(60, 160, 80), color(240, 190, 40), color(80, 120, 220), color(200, 100, 200)];
  let k = 0;
  for (let row = 0; row < 3; row++) {
    for (let c = 0; c < 7; c++) {
      if (!(row === 2 && c === 1)) drawJar(622 + c * 47, shelfY[row], letters.charAt(k), lids[k % lids.length]);
      k++;
    }
  }

  // the guy in pyjamas
  const p = (sin(t * 1.4) + 1) / 2;
  const gx = 560, gy = 690, s = 1.15;
  drawGuy(gx, gy, s, 0.3, 3.0, lerp(1.0, 1.9, p), lerp(1.6, 2.4, p), -0.08, 0.08, 4, color(150, 190, 240), color(150, 190, 240), true);
  fill(255, 180);
  for (let i = 0; i < 5; i++) ellipse(gx - 15 * s + (i % 3) * 14 * s, gy - 130 * s + i * 13 * s, 6, 6);
  // eye bags
  noFill();
  stroke(130, 90, 150);
  strokeWeight(2);
  arc(headX - 12 * s, headY + 4 * s, 14 * s, 8 * s, 0, PI);
  arc(headX + 12 * s, headY + 4 * s, 14 * s, 8 * s, 0, PI);
  noStroke();
  // jar "P" in hand, hovering over its slot
  drawJar(hRx + 12, hRy + 22, "P", lids[15 % lids.length]);

  floatText("hmm... P goes after O...", headX + 20, headY - 60, 3.5, 0, 40, color(255, 240, 200), 24);
  floatText("*yawn*", headX - 90, headY - 20, 3.5, 1.8, 40, color(200, 200, 255), 22);
}

function drawJar(x, by, ch, lid) {
  noStroke();
  fill(230, 230, 240, 220);
  rect(x - 15, by - 42, 30, 42, 5);
  fill(lid);
  rect(x - 16, by - 50, 32, 10, 3);
  fill(190, 90, 40);
  rect(x - 13, by - 30, 26, 26, 3);
  fill(255);
  rect(x - 11, by - 27, 22, 15, 2);
  fill(30);
  textSize(12);
  textAlign(CENTER, CENTER);
  text(ch, x, by - 20);
}

// ---------- 2: gym, lifting one Tim Tam ----------
function sceneGym() {
  noStroke();
  fill(95, 105, 125);
  rect(0, 0, BASE_W, BASE_H);
  fill(70, 75, 90);
  rect(0, 600, BASE_W, 120);
  fill(45);
  rect(330, 650, 340, 30, 6);

  // mirror with a big lifter in it
  fill(170, 200, 220);
  rect(40, 200, 280, 330);
  const b = sin(t * 3) * 0.35;
  drawGuy(180, 505, 0.75, -2.5 - b, -2.9 - b, 2.5 + b, 2.9 + b, -0.2, 0.2, 1, color(60), color(30), true);
  stroke(80);
  strokeWeight(5);
  line(hLx - 35, hLy, hRx + 35, hRy);
  noStroke();
  fill(30);
  rect(hLx - 40, hLy - 22, 12, 44, 3);
  rect(hRx + 28, hRy - 22, 12, 44, 3);
  stroke(255, 90);
  strokeWeight(6);
  line(60, 300, 120, 220);
  line(80, 360, 170, 240);
  noStroke();
  noFill();
  stroke(60);
  strokeWeight(8);
  rect(40, 200, 280, 330);
  noStroke();

  // poster
  fill(20);
  rect(700, 200, 250, 120, 6);
  fill(230, 50, 50);
  textSize(30);
  text("NO PAIN", 825, 240);
  fill(255);
  text("NO GAIN", 825, 285);

  // dumbbell rack
  fill(40);
  rect(690, 520, 280, 14);
  rect(700, 534, 10, 70);
  rect(950, 534, 10, 70);
  for (let i = 0; i < 5; i++) {
    const x = 715 + i * 52;
    const sz = 18 + i * 4;
    fill(70);
    rect(x, 510, 34, 6);
    fill(30);
    rect(x - 4, 513 - sz / 2, 10, sz, 3);
    rect(x + 28, 513 - sz / 2, 10, sz, 3);
  }

  // the guy lifting a single biscuit
  const p = (1 - cos(t * 1.6)) / 2;
  const j = random(-0.04, 0.04) * (0.5 + p);
  const gx = 500, gy = 690, s = 1.3;
  drawGuy(gx, gy, s, -0.8, 0.9, 0.35 + j, lerp(0.35, 2.85, p) + j, -0.15, 0.15, 1, color(230, 50, 50), color(40, 40, 60), true);
  fill(255, 60, 60);
  rect(headX - 31 * s, headY - 18 * s, 62 * s, 9 * s, 3);
  push();
  translate(hRx, hRy - 14);
  rotate(j * 3);
  fill(80, 45, 25);
  rect(-15, -6, 30, 12, 3);
  stroke(60, 30, 15);
  strokeWeight(1);
  for (let i = -10; i <= 10; i += 5) line(i, -4, i + 3, 4);
  noStroke();
  pop();

  // sweat drops
  for (let i = 0; i < 4; i++) {
    const lt = wrap(t + i * 0.4, 1.6) / 1.6;
    const dir = (i % 2 === 0) ? -1 : 1;
    fill(120, 190, 255, 255 * (1 - lt));
    ellipse(headX + dir * (30 + lt * 60), headY - 10 - sin(lt * PI) * 40 + lt * 40, 8, 12);
  }
  if (p > 0.75) {
    fill(255, 80, 80);
    textSize(34);
    text("HNNNNGG!", headX + 150 + random(-3, 3), headY - 40 + random(-3, 3));
  }
  fill(255, 220);
  textSize(18);
  text("weight: 18 g", gx, 700);
}

// ---------- 3: shopping trolley down the highway ----------
function sceneTrolley() {
  gradientRect(0, 0, BASE_W, 520, color(110, 180, 250), color(210, 235, 255));
  fill(255, 230, 120);
  ellipse(850, 260, 90, 90);
  for (let i = 0; i < 6; i++) {
    fill(130, 195, 125);
    ellipse(wrap(i * 300 - t * 30, 1800) - 300, 520, 420, 200);
  }
  for (let i = 0; i < 6; i++) {
    fill(85, 165, 95);
    ellipse(wrap(i * 260 + 120 - t * 80, 1560) - 260, 530, 300, 120);
  }
  fill(90, 170, 80);
  rect(0, 500, BASE_W, 30);

  // speed sign
  const sx = BASE_W + 100 - wrap(t * 250, BASE_W + 300);
  stroke(120);
  strokeWeight(6);
  line(sx, 525, sx, 440);
  noStroke();
  fill(220, 40, 40);
  ellipse(sx, 420, 64, 64);
  fill(255);
  ellipse(sx, 420, 48, 48);
  fill(20);
  textSize(18);
  text("110", sx, 419);

  // road
  fill(70);
  rect(0, 525, BASE_W, 195);
  fill(255);
  rect(0, 530, BASE_W, 5);
  rect(0, 710, BASE_W, 5);
  fill(255, 220, 0);
  const off = wrap(t * 700, 120);
  for (let x = -off; x < BASE_W; x += 120) rect(x, 600, 60, 8);

  // oncoming cars
  const cc = [color(220, 50, 50), color(50, 100, 220), color(240, 200, 40)];
  for (let i = 0; i < 3; i++) {
    const x = BASE_W + 200 - wrap(t * 900 + i * 500, BASE_W + 600);
    drawCar(x, 590, cc[i], true);
  }

  // speed lines
  stroke(255, 200);
  strokeWeight(3);
  for (let i = 0; i < 6; i++) {
    const x = 330 - wrap(t * 800 + i * 90, 330);
    const y = 560 + i * 25;
    line(x, y, x - 80, y);
  }
  noStroke();

  // the guy in a trolley
  const by = 700 + sin(t * 30) * 2;
  const wave = sin(t * 8) * 0.3;
  drawGuy(420, by - 30, 1.0, -2.7, -2.9 + wave, 2.7, 2.9 - wave, 0, 0, 3, color(60, 170, 230), color(40), false);
  fill(20);
  rect(headX - 26, headY - 8, 22, 12, 3);
  rect(headX + 4, headY - 8, 22, 12, 3);
  drawTrolley(420, by, 1.3);
  for (let i = 0; i < 4; i++) {
    fill(255, random(120, 220), 0);
    ellipse(420 - 60 - random(0, 30), by - random(0, 8), 4, 4);
  }
  floatText("WHEEEE!", 560, 440, 1.5, 0, 50, color(255), 34);
}

function drawTrolley(x, y, sc) {
  push();
  translate(x, y);
  scale(sc);
  stroke(165, 170, 180);
  strokeWeight(3);
  noFill();
  quad(-70, -110, 80, -110, 65, -30, -55, -30);
  for (let i = -55; i <= 65; i += 15) line(i, -110, i * 0.92, -30);
  line(-66, -83, 75, -83);
  line(-61, -57, 70, -57);
  line(-70, -110, -92, -126);
  line(-55, -30, -50, -12);
  line(65, -30, 60, -12);
  line(-50, -12, 60, -12);
  noStroke();
  fill(220, 40, 40);
  rect(-100, -131, 16, 9, 3);
  fill(40);
  ellipse(-45, -6, 14, 14);
  ellipse(55, -6, 14, 14);
  pop();
}

function drawCar(x, y, c, faceLeft) {
  push();
  translate(x, y);
  if (faceLeft) scale(-1, 1);
  noStroke();
  fill(c);
  rect(-70, -45, 140, 32, 8);
  rect(-40, -72, 75, 32, 10);
  fill(180, 220, 255);
  rect(-33, -66, 28, 20, 4);
  rect(0, -66, 28, 20, 4);
  fill(30);
  ellipse(-40, -12, 26, 26);
  ellipse(40, -12, 26, 26);
  fill(150);
  ellipse(-40, -12, 10, 10);
  ellipse(40, -12, 10, 10);
  fill(255, 240, 150);
  rect(62, -40, 8, 8);
  pop();
}

// ---------- 4: living in the supermarket freezer ----------
function sceneFreezer() {
  noStroke();
  fill(236, 236, 226);
  rect(0, 0, BASE_W, BASE_H);
  for (let ix = 0; ix < BASE_W; ix += 50) {
    fill((ix / 50) % 2 === 0 ? color(210) : color(225));
    rect(ix, 650, 50, 70);
  }
  fill(255, 255, 240);
  for (let i = 0; i < 4; i++) rect(60 + i * 250, 188, 160, 8, 4);

  drawShelf(20, 260);
  drawShelf(720, 260);

  // heatwave sign
  fill(255, 140, 40);
  rect(30, 200, 260, 48, 8);
  fill(255);
  textSize(22);
  text("HEATWAVE: 46°C", 160, 223);

  // freezer
  fill(40, 110, 200);
  rect(340, 205, 320, 45, 6);
  fill(255);
  textSize(28);
  text("FROZEN", 500, 226);
  fill(215, 225, 235);
  rect(340, 250, 320, 400);
  fill(185, 225, 245);
  rect(355, 265, 290, 370);
  fill(255);
  rect(355, 390, 75, 8);
  rect(570, 390, 75, 8);
  rect(355, 520, 290, 8);
  const tubs = [color(250, 180, 200), color(160, 110, 70), color(250, 240, 200)];
  for (let i = 0; i < 2; i++) {
    fill(tubs[i]);
    rect(365 + i * 32, 355, 28, 35, 4);
    fill(tubs[(i + 1) % 3]);
    rect(580 + i * 32, 355, 28, 35, 4);
  }
  for (let i = 0; i < 4; i++) {
    fill(70, 170, 70);
    rect(370 + i * 70, 590, 55, 45, 8);
    fill(140, 210, 110);
    ellipse(397 + i * 70, 612, 20, 20);
  }

  // the guy, happily chilling on the shelf
  const shiver = sin(t * 45) * 2;
  const gx = 500 + shiver, gy = 585, s = 0.95;
  drawGuy(gx, gy, s, -0.5, 1.2, 0.5, -1.2, -0.1, 0.1, 0, color(100, 150, 220), color(60, 60, 90), true);
  fill(140, 190, 255, 60);
  ellipse(headX, headY, 62 * s, 62 * s);
  fill(255);
  for (let i = 0; i < 5; i++) triangle(headX - 24 + i * 12, headY - 24, headX - 18 + i * 12, headY - 24, headX - 21 + i * 12, headY - 14);
  for (let i = 0; i < 3; i++) {
    const lt = wrap(t + i * 0.7, 2.1) / 2.1;
    fill(255, 200 * (1 - lt));
    ellipse(headX + 20 + lt * 30, headY + 12 - lt * 40, 12 + lt * 25, 10 + lt * 20);
  }

  // snow, frost, glass
  fill(255);
  for (let i = 0; i < 30; i++) {
    const x = 360 + ((i * 67) % 280);
    const y = 270 + wrap(t * 40 + i * 41, 360);
    ellipse(x + sin(t * 2 + i) * 4, y, 4, 4);
  }
  fill(220, 240, 255, 50);
  rect(355, 265, 290, 370);
  stroke(255, 120);
  strokeWeight(6);
  line(380, 620, 470, 280);
  line(410, 620, 500, 280);
  noStroke();
  fill(160);
  rect(636, 400, 8, 80, 3);
  fill(230, 245, 255);
  for (let i = 0; i < 16; i++) triangle(345 + i * 20, 250, 357 + i * 20, 250, 351 + i * 20, 262 + (i % 3) * 8);

  floatText("ahhhh... perfect", headX + 110, headY - 40, 2.8, 0, 40, color(40, 90, 180), 24);
}

function drawShelf(x, y) {
  const cs = [color(230, 70, 60), color(60, 140, 220), color(250, 200, 50), color(90, 180, 90), color(240, 140, 40), color(170, 90, 200)];
  fill(170);
  rect(x, y, 260, 390);
  fill(205);
  rect(x + 8, y + 8, 244, 374);
  for (let r = 0; r < 3; r++) {
    const sy = y + 120 + r * 130;
    for (let c = 0; c < 6; c++) {
      const bh = 60 + ((c + r) % 3) * 12;
      fill(cs[(c + r * 2) % cs.length]);
      rect(x + 12 + c * 41, sy - bh, 34, bh, 3);
      fill(255, 150);
      rect(x + 17 + c * 41, sy - bh + 10, 24, 10);
    }
    fill(140);
    rect(x, sy, 260, 10);
  }
}

// ---------- 5: walking a potato ----------
function scenePotato() {
  gradientRect(0, 0, BASE_W, 600, color(140, 200, 255), color(220, 240, 255));
  fill(255, 235, 120);
  ellipse(880, 240, 80, 80);
  for (let i = 0; i < 4; i++) drawCloud(wrap(i * 320 - t * 20, 1300) - 150, 235 + (i % 2) * 50);
  for (let i = 0; i < 6; i++) drawTree(wrap(i * 240 - t * 90, 1440) - 200, 600, 0.9 + (i % 3) * 0.15);
  fill(110, 190, 90);
  rect(0, 590, BASE_W, 130);
  fill(225, 205, 160);
  rect(0, 650, BASE_W, 50);

  // confused real dog by a bench
  const bx = wrap(900 - t * 90, 1500) - 250;
  drawBench(bx, 650);
  drawDog(bx + 90, 650);
  fill(40);
  textSize(40);
  text("?", bx + 100, 565 + sin(t * 4) * 5);

  // guy walking
  const w = t * 6;
  const gx = 380, gy = 690 - abs(sin(w)) * 4, s = 1.1;
  drawGuy(gx, gy, s, -0.15 - sin(w) * 0.25, -0.1 - sin(w) * 0.25, 0.7, 1.0, sin(w) * 0.45, -sin(w) * 0.45, 0, color(80, 170, 90), color(60, 70, 120), true);

  // potato companion
  const px = 610 + sin(t * 2) * 10;
  const py = 690 - abs(sin(w + 1)) * 12;
  noFill();
  stroke(220, 40, 40);
  strokeWeight(3);
  bezier(hRx, hRy, hRx + 60, hRy + 70, px - 70, py - 10, px - 28, py - 22);
  noStroke();
  push();
  translate(px, py);
  rotate(sin(w) * 0.15);
  fill(190, 140, 80);
  ellipse(0, -20, 66, 44);
  fill(150, 100, 55);
  ellipse(-15, -14, 6, 4);
  ellipse(12, -28, 5, 4);
  ellipse(18, -10, 4, 3);
  fill(255);
  ellipse(-8, -26, 12, 12);
  ellipse(8, -26, 12, 12);
  fill(20);
  ellipse(-6 + sin(t * 3) * 2, -26, 5, 5);
  ellipse(10 + sin(t * 3) * 2, -26, 5, 5);
  fill(255, 120, 170);
  triangle(-4, -42, -16, -50, -16, -36);
  triangle(4, -42, 16, -50, 16, -36);
  ellipse(0, -42, 7, 7);
  fill(220, 40, 40);
  rect(-28, -24, 6, 10, 2);
  pop();

  // dust puffs
  for (let i = 0; i < 3; i++) {
    const lt = wrap(t + i * 0.3, 0.9) / 0.9;
    fill(200, 180, 140, 150 * (1 - lt));
    ellipse(px + 30 + lt * 40, 692 - lt * 10, 10 + lt * 14, 8 + lt * 10);
  }
  floatText("good boy!", gx + 70, headY - 40, 3, 0, 40, color(40, 90, 40), 26);
}

function drawCloud(x, y) {
  fill(255, 240);
  ellipse(x, y, 90, 50);
  ellipse(x + 40, y - 15, 80, 60);
  ellipse(x + 80, y, 90, 50);
}

function drawTree(x, gy, sc) {
  fill(120, 80, 45);
  rect(x - 10 * sc, gy - 100 * sc, 20 * sc, 100 * sc);
  fill(60, 150, 70);
  ellipse(x, gy - 150 * sc, 130 * sc, 120 * sc);
  fill(75, 170, 80);
  ellipse(x - 30 * sc, gy - 120 * sc, 90 * sc, 80 * sc);
  ellipse(x + 30 * sc, gy - 125 * sc, 90 * sc, 80 * sc);
}

function drawBench(x, gy) {
  fill(130, 85, 50);
  rect(x - 60, gy - 45, 120, 10, 3);
  rect(x - 60, gy - 85, 120, 10, 3);
  fill(60);
  rect(x - 52, gy - 85, 6, 85);
  rect(x + 46, gy - 85, 6, 85);
}

function drawDog(x, gy) {
  fill(200, 150, 90);
  ellipse(x, gy - 25, 46, 44);
  ellipse(x + 12, gy - 58, 36, 32);
  fill(130, 85, 50);
  ellipse(x - 2, gy - 62, 12, 24);
  ellipse(x + 26, gy - 62, 12, 24);
  fill(20);
  ellipse(x + 8, gy - 60, 5, 5);
  ellipse(x + 18, gy - 60, 5, 5);
  ellipse(x + 14, gy - 50, 8, 6);
  stroke(200, 150, 90);
  strokeWeight(6);
  line(x - 20, gy - 15, x - 38, gy - 30 + sin(t * 10) * 6);
  noStroke();
}

// ---------- 6: becoming the seagull ----------
function sceneSeagull() {
  gradientRect(0, 0, BASE_W, 440, color(120, 200, 255), color(230, 245, 255));
  fill(255, 230, 120);
  ellipse(150, 270, 100, 100);
  fill(40, 130, 200);
  rect(0, 430, BASE_W, 140);
  noFill();
  strokeWeight(3);
  for (let r = 0; r < 4; r++) {
    stroke(255, 160);
    beginShape();
    for (let x = 0; x <= BASE_W; x += 20) vertex(x, 450 + r * 30 + sin(x * 0.03 + t * 2 + r) * 5);
    endShape();
  }
  noStroke();
  fill(240, 215, 150);
  rect(0, 555, BASE_W, 165);
  fill(255, 255, 255, 150);
  beginShape();
  vertex(0, 552);
  for (let x = 0; x <= BASE_W; x += 20) vertex(x, 562 + sin(x * 0.02 + t * 1.5) * 6);
  vertex(BASE_W, 552);
  endShape(CLOSE);

  for (let i = 0; i < 5; i++) {
    const x = wrap(i * 260 + t * 90, 1300) - 150;
    const y = 240 + i * 30 + sin(t * 1.5 + i) * 15;
    drawFlyingGull(x, y, sin(t * 8 + i));
  }

  drawChips(770, 685);
  drawStandingGull(690, 688, 1, t);
  drawStandingGull(870, 695, -1, t + 1);

  // the guy, now a seagull
  const hop = abs(sin(t * 5)) * 35;
  const gx = 460, gy = 690 - hop, s = 1.1;
  const f = sin(t * 14) * 0.45;
  fill(0, 40);
  ellipse(gx, 695, 90 - hop, 14);
  drawGuy(gx, gy, s, -1.7 + f, -1.8 + f * 1.3, 1.7 - f, 1.8 - f * 1.3, -0.25 * hop / 35, 0.25 * hop / 35, 0, color(250), color(120, 120, 130), true);
  const sLx = gx - 20 * s, sLy = gy - 135 * s, sRx = gx + 20 * s;
  fill(255, 235);
  stroke(170);
  strokeWeight(2);
  triangle(sLx, sLy, hLx, hLy, sLx - 8, sLy + 55);
  triangle(sRx, sLy, hRx, hRy, sRx + 8, sLy + 55);
  noStroke();
  fill(120);
  triangle(hLx, hLy, hLx + 12, hLy + 14, hLx - 6, hLy + 16);
  triangle(hRx, hRy, hRx - 12, hRy + 14, hRx + 6, hRy + 16);
  fill(255, 160, 40);
  triangle(headX - 12 * s, headY + 4 * s, headX + 12 * s, headY + 4 * s, headX, headY + 26 * s);

  floatText("SQUAWK!", gx + 130, headY - 20, 1.6, 0, 50, color(60), 34);
  floatText("MINE!!", 770, 570, 2.2, 1.0, 40, color(220, 50, 50), 30);
}

function drawFlyingGull(x, y, f) {
  noFill();
  stroke(80);
  strokeWeight(4);
  line(x - 25, y - 8 - f * 8, x, y);
  line(x, y, x + 25, y - 8 - f * 8);
  noStroke();
}

function drawStandingGull(x, gy, dir, tt) {
  push();
  translate(x, gy);
  scale(dir, 1);
  stroke(240, 150, 40);
  strokeWeight(3);
  line(-5, -18, -7, 0);
  line(5, -18, 7, 0);
  noStroke();
  fill(250);
  ellipse(0, -30, 50, 30);
  fill(160);
  ellipse(-6, -32, 34, 16);
  const bob = sin(tt * 4) * 3;
  fill(250);
  ellipse(20, -48 + bob, 22, 20);
  fill(255, 170, 40);
  triangle(29, -50 + bob, 29, -44 + bob, 42, -47 + bob);
  fill(20);
  ellipse(23, -51 + bob, 4, 4);
  pop();
}

function drawChips(x, gy) {
  fill(250, 210, 60);
  for (let i = 0; i < 6; i++) rect(x - 24 + i * 9, gy - 62 - (i % 2) * 8, 7, 34, 2);
  fill(220, 40, 40);
  quad(x - 30, gy - 40, x + 30, gy - 40, x + 22, gy, x - 22, gy);
}

// ---------- 7: sleeping through 47 alarms ----------
function sceneAlarms() {
  noStroke();
  fill(190, 170, 220);
  rect(0, 0, BASE_W, BASE_H);
  fill(130, 95, 70);
  rect(0, 640, BASE_W, 80);

  // sunrise window
  gradientRect(620, 200, 260, 180, color(255, 170, 90), color(255, 230, 150));
  fill(255, 240, 120);
  ellipse(750, 380, 120, 120);
  noFill();
  stroke(255);
  strokeWeight(8);
  rect(620, 200, 260, 180);
  line(750, 200, 750, 380);
  noStroke();
  fill(255);
  rect(605, 380, 290, 14);
  fill(120, 80, 170);
  rect(590, 190, 40, 230, 8);
  fill(120, 80, 170);
  rect(870, 190, 40, 230, 8);

  // wall sign
  fill(255);
  rect(330, 215, 200, 50, 6);
  fill(220, 40, 40);
  textSize(22);
  text("ALARM 47/47", 430, 238);

  // shelf
  fill(130, 90, 60);
  rect(80, 300, 230, 12);

  // bed
  fill(130, 85, 50);
  rect(120, 450, 40, 200, 6);
  rect(120, 560, 560, 30);
  rect(640, 510, 30, 140, 6);
  fill(250);
  rect(150, 500, 500, 60, 10);
  fill(255);
  ellipse(235, 498, 140, 55);
  drawHead(232, 476, 1.1, 2);
  fill(80, 110, 200);
  triangle(headX - 33, headY - 14, headX + 33, headY - 14, headX + 60, headY - 55);
  fill(255);
  ellipse(headX + 62, headY - 57, 16, 16);
  const br = sin(t * 1.6) * 5;
  fill(90, 120, 210);
  rect(270, 470 - br, 400, 95, 30, 30, 8, 8);
  fill(110, 140, 230);
  for (let i = 0; i < 5; i++) rect(290 + i * 75, 475 - br, 30, 85, 8);

  // drool bubble + Zzz
  const bs = 8 + (wrap(t, 3) / 3) * 30;
  fill(200, 230, 255, 160);
  ellipse(headX + 30, headY + 16, bs, bs);
  for (let i = 0; i < 3; i++) floatText("Z", headX + 50 + i * 25, headY - 40, 3, i * 1.0, 110, color(255), 26 + i * 10);

  // alarm clocks everywhere
  const al = [
    [130, 300], [200, 300], [275, 300], [560, 468], [400, 462], [180, 640],
    [300, 640], [450, 640], [720, 640], [860, 640], [950, 640], [660, 380]
  ];
  for (let i = 0; i < al.length; i++) drawAlarm(al[i][0], al[i][1], 0.9, i);
  floatText("RING!", 330, 580, 1.2, 0, 30, color(220, 30, 30), 24);
  floatText("BEEP!", 800, 580, 1.2, 0.4, 30, color(220, 30, 30), 24);
  floatText("RING!", 200, 250, 1.2, 0.8, 30, color(220, 30, 30), 22);
}

function drawAlarm(x, by, sc, i) {
  const cols = [color(230, 60, 60), color(60, 160, 230), color(250, 200, 40), color(100, 200, 120)];
  push();
  translate(x + sin(t * 45 + i) * 2, by);
  scale(sc);
  rotate(sin(t * 40 + i * 1.3) * 0.12);
  noStroke();
  fill(40);
  ellipse(-12, -3, 8, 6);
  ellipse(12, -3, 8, 6);
  fill(cols[i % 4]);
  ellipse(-16, -48, 18, 14);
  ellipse(16, -48, 18, 14);
  ellipse(0, -26, 44, 44);
  fill(255);
  ellipse(0, -26, 32, 32);
  stroke(30);
  strokeWeight(2);
  line(0, -26, 0, -38);
  line(0, -26, 8, -26);
  noFill();
  stroke(255, 80, 80, 200);
  strokeWeight(3);
  arc(0, -26, 66, 66, -PI * 0.95, -PI * 0.65);
  arc(0, -26, 66, 66, -PI * 0.35, -PI * 0.05);
  noStroke();
  pop();
}

// ---------- 8: nine floaties in the shower ----------
function sceneShower() {
  noStroke();
  fill(200, 230, 240);
  rect(0, 0, BASE_W, BASE_H);
  stroke(170, 205, 220);
  strokeWeight(2);
  for (let x = 0; x < BASE_W; x += 50) line(x, 190, x, 640);
  for (let y = 190; y < 640; y += 50) line(0, y, BASE_W, y);
  noStroke();
  fill(240);
  rect(0, 640, BASE_W, 80);

  // pipe + shower head
  noFill();
  stroke(160);
  strokeWeight(10);
  line(760, 180, 760, 240);
  line(760, 240, 640, 240);
  noStroke();
  fill(170);
  ellipse(620, 250, 70, 26);

  // curtain
  stroke(150);
  strokeWeight(6);
  line(180, 200, 900, 200);
  noStroke();
  fill(240, 120, 160, 230);
  beginShape();
  vertex(190, 200);
  for (let y = 200; y <= 640; y += 20) vertex(320 + sin(y * 0.05 + t * 2) * 10, y);
  vertex(190, 640);
  endShape(CLOSE);
  stroke(210, 90, 130);
  strokeWeight(3);
  for (let i = 0; i < 4; i++) line(215 + i * 28, 205, 215 + i * 28 + sin(t * 2 + i) * 5, 635);
  noStroke();

  // the guy, bobbing nervously
  const bob = sin(t * 3) * 5;
  const gx = 600, gy = 700, s = 1.1;
  fill(150, 200, 255, 150);
  ellipse(gx, 705, 240, 28);
  drawGuy(gx, gy + bob * 0.3, s, -0.9, -1.0 + sin(t * 3) * 0.1, 0.9, 1.0 - sin(t * 3) * 0.1, -0.1, 0.1, 4, SKIN, SKIN, true);
  const sy = gy + bob * 0.3;
  fill(40, 90, 200);
  rect(gx - 25 * s, sy - 82 * s, 50 * s, 22 * s, 4);
  // floaties: 4 arm bands
  const sLx = gx - 20 * s, sLy = sy - 135 * s, sRx = gx + 20 * s;
  fill(255, 140, 30);
  stroke(255, 190, 100);
  strokeWeight(3);
  ellipse((sLx + eLx) / 2, (sLy + eLy) / 2, 28, 28);
  ellipse((eLx + hLx) / 2, (eLy + hLy) / 2, 26, 26);
  ellipse((sRx + eRx) / 2, (sLy + eRy) / 2, 28, 28);
  ellipse((eRx + hRx) / 2, (eRy + hRy) / 2, 26, 26);
  // 3 waist rings, 1 neck ring, 1 head ring
  const rings = [color(250, 220, 40), color(250, 110, 170), color(90, 210, 120)];
  for (let k = 0; k < 3; k++) {
    fill(rings[k]);
    ellipse(gx, sy - (72 + k * 18) * s, 120 * s, 30 * s);
  }
  fill(80, 170, 250);
  ellipse(gx, sy - 148 * s, 84 * s, 20 * s);
  noStroke();
  // goggles
  stroke(60);
  strokeWeight(3);
  line(headX - 31 * s, headY - 2 * s, headX + 31 * s, headY - 2 * s);
  fill(150, 220, 255, 190);
  ellipse(headX - 12 * s, headY - 2 * s, 20 * s, 16 * s);
  ellipse(headX + 12 * s, headY - 2 * s, 20 * s, 16 * s);
  noStroke();
  fill(250, 220, 40);
  stroke(255, 240, 150);
  strokeWeight(3);
  ellipse(headX, headY - 32 * s, 70 * s, 18 * s);
  noStroke();

  // water
  stroke(120, 180, 255, 190);
  strokeWeight(3);
  for (let i = 0; i < 45; i++) {
    const x0 = 590 + ((i * 13) % 60);
    const y = 262 + wrap(t * 500 + i * 61, 420);
    const x = x0 + (y - 262) * ((i % 7) - 3) * 0.06;
    line(x, y, x, y + 12);
  }
  noStroke();
  drawDuck(820, 700, 1.2);
  floatText("splash splash", gx + 170, headY, 2.5, 0, 50, color(40, 110, 200), 28);
  floatText("is it safe??", gx - 180, headY + 20, 2.5, 1.2, 40, color(40, 110, 200), 24);
}

function drawDuck(x, gy, sc) {
  push();
  translate(x, gy);
  scale(sc);
  noStroke();
  fill(255, 215, 40);
  ellipse(0, -14, 42, 26);
  ellipse(14, -34, 24, 22);
  fill(255, 140, 30);
  triangle(24, -36, 24, -29, 36, -32);
  fill(20);
  ellipse(17, -37, 4, 4);
  pop();
}

// ---------- 9: touching grass (on a screen) ----------
function sceneGrass() {
  noStroke();
  fill(30, 30, 48);
  rect(0, 0, BASE_W, BASE_H);
  fill(45, 40, 55);
  rect(0, 650, BASE_W, 70);

  // real grass outside
  const wx = 680, wy = 200, ww = 270, wh = 200;
  gradientRect(wx, wy, ww, wh * 0.6, color(120, 200, 255), color(200, 235, 255));
  fill(255, 230, 90);
  ellipse(wx + 210, wy + 40, 50, 50);
  fill(80, 190, 70);
  rect(wx, wy + wh * 0.6, ww, wh * 0.4);
  stroke(50, 150, 50);
  strokeWeight(2);
  for (let i = 0; i < 29; i++) {
    const x = wx + 6 + i * 9;
    line(x, wy + wh, x + sin(t * 2 + i) * 3, wy + wh * 0.6 + 8);
  }
  noFill();
  stroke(80, 70, 90);
  strokeWeight(10);
  rect(wx, wy, ww, wh);
  noStroke();
  fill(255, 240, 180, 22);
  quad(wx, wy + wh, wx + ww, wy + wh, wx + ww - 60, 720, wx - 160, 720);
  fill(255, 200);
  textSize(16);
  text("(real grass)", wx + ww / 2, wy + wh + 22);

  // monitor glow
  for (let r = 0; r < 6; r++) {
    fill(150, 255, 150, 12);
    ellipse(345, 450, 600 - r * 80, 420 - r * 55);
  }
  // desk
  fill(110, 75, 50);
  rect(100, 560, 480, 18);
  rect(115, 578, 16, 72);
  rect(550, 578, 16, 72);
  fill(70);
  rect(330, 530, 20, 30);
  rect(290, 552, 100, 8);
  fill(20);
  rect(180, 350, 320, 180, 8);
  gradientRect(192, 362, 296, 90, color(130, 200, 255), color(210, 240, 255));
  fill(90, 200, 80);
  rect(192, 452, 296, 66);
  stroke(60, 160, 60);
  strokeWeight(2);
  for (let i = 0; i < 36; i++) {
    const x = 196 + i * 8;
    line(x, 518, x + sin(t * 2 + i * 0.7) * 4, 465 + (i % 3) * 6);
  }
  noStroke();
  fill(60);
  rect(225, 548, 180, 10, 3);
  drawCan(140, 560);
  drawCan(165, 560);
  drawCan(520, 560);

  // the guy, lit up by the screen
  const gx = 585, gy = 690, s = 1.15;
  drawGuy(gx, gy, s, -2.0, -1.9 + sin(t * 3) * 0.08, 0.2, 0.1, -0.08, 0.08, 0, color(110), color(50, 50, 70), true);
  noFill();
  stroke(110);
  strokeWeight(10);
  arc(headX, headY, 76 * s, 76 * s, PI * 0.8, PI * 2.2);
  noStroke();
  fill(150, 255, 150, 45);
  ellipse(headX, headY, 62 * s, 62 * s);
  noFill();
  for (let i = 0; i < 2; i++) {
    const r = wrap(t + i * 0.5, 1) * 50;
    stroke(255, 255 * (1 - r / 50));
    strokeWeight(2);
    ellipse(hLx - 6, hLy, r, r);
  }
  noStroke();
  floatText("ahh... nature", gx + 100, headY - 40, 3, 0, 40, color(180, 255, 180), 28);
}

function drawCan(x, by) {
  fill(60, 200, 90);
  rect(x - 8, by - 30, 16, 30, 3);
  fill(200);
  rect(x - 8, by - 33, 16, 4, 2);
}

// ---------- 10: villain returns the trolley ----------
function sceneVillain() {
  gradientRect(0, 0, BASE_W, 560, color(50, 15, 60), color(210, 90, 60));
  fill(30, 10, 40);
  for (let i = 0; i < 12; i++) {
    const h = 60 + ((i * 53) % 110);
    rect(i * 90, 560 - h, 80, h);
  }
  fill(255, 220, 120, 150);
  for (let i = 0; i < 12; i++) rect(i * 90 + 20, 520 - ((i * 53) % 90), 10, 10);

  const p = wrap(t, 5) / 5;
  const laughing = p >= 0.6;
  const flash = wrap(t, 5) > 3.0 && wrap(t, 5) < 3.15;
  if (flash) {
    stroke(255, 255, 200);
    strokeWeight(4);
    line(700, 190, 670, 280);
    line(670, 280, 710, 320);
    line(710, 320, 660, 450);
    noStroke();
  }

  // car park
  fill(65, 65, 70);
  rect(0, 555, BASE_W, 165);
  stroke(240, 240, 200);
  strokeWeight(4);
  for (let x = 40; x < BASE_W; x += 150) line(x, 575, x - 40, 700);
  noStroke();
  drawCar(110, 640, color(80, 80, 120), false);

  // trolley bay
  fill(90);
  rect(760, 370, 200, 12);
  fill(40, 140, 70);
  rect(760, 382, 200, 40, 6);
  fill(255);
  textSize(20);
  text("TROLLEY BAY", 860, 401);
  fill(120);
  rect(770, 422, 10, 250);
  rect(940, 422, 10, 250);
  for (let i = 0; i < 3; i++) drawTrolley(830 + i * 25, 690, 0.8);

  // the villain
  const gx = laughing ? 500 : lerp(120, 500, p / 0.6);
  const gy = 690, s = 1.2;
  const w = t * 7;
  const leg = laughing ? 0 : sin(w) * 0.4;
  const flap = sin(t * 4) * 15;
  fill(20, 10, 25);
  quad(gx - 24 * s, gy - 150 * s, gx + 24 * s, gy - 150 * s, gx + 60 * s + flap, gy - 8, gx - 60 * s + flap, gy - 8);
  fill(170, 20, 40);
  quad(gx - 18 * s, gy - 145 * s, gx + 18 * s, gy - 145 * s, gx + 50 * s + flap, gy - 14, gx - 50 * s + flap, gy - 14);
  if (laughing) {
    drawGuy(gx, gy, s, -2.6 + sin(t * 10) * 0.2, -2.9, 2.6 - sin(t * 10) * 0.2, 2.9, 0, 0, 5, color(30), color(30), true);
  } else {
    drawGuy(gx, gy, s, 0.9, 1.5, 1.1, 1.6, leg, -leg, 5, color(30), color(30), true);
  }
  fill(20);
  rect(headX - 22 * s, headY - 78 * s, 44 * s, 52 * s);
  rect(headX - 34 * s, headY - 30 * s, 68 * s, 8 * s);
  fill(170, 20, 40);
  rect(headX - 22 * s, headY - 40 * s, 44 * s, 8 * s);
  noFill();
  stroke(30);
  strokeWeight(4);
  arc(headX - 10 * s, headY + 6 * s, 20 * s, 12 * s, PI, TWO_PI);
  arc(headX + 10 * s, headY + 6 * s, 20 * s, 12 * s, PI, TWO_PI);
  noStroke();

  const tx = laughing ? lerp(650, 870, min(1, (p - 0.6) / 0.25)) : gx + 150;
  drawTrolley(tx, 690, 1.1);

  if (laughing) {
    fill(255, 60, 60);
    textSize(44);
    text("MWAHAHAHA!", gx + random(-3, 3), headY - 110 + random(-3, 3));
  } else {
    floatText("*evil footsteps*", gx, headY - 100, 2, 0, 20, color(255, 200, 200), 22);
  }
  if (flash) {
    fill(255, 255, 255, 80);
    rect(0, 0, BASE_W, BASE_H);
  }
}

// ---------- 11: singing so badly the windows shatter ----------
function sceneSinging() {
  gradientRect(0, 0, BASE_W, 600, color(130, 190, 250), color(220, 240, 255));
  fill(110, 190, 90);
  rect(0, 600, BASE_W, 120);
  fill(170);
  rect(0, 650, BASE_W, 40);

  const level = (wrap(t, 9) / 9) * 10;
  const broken = floor(level);
  const shake = (level - broken < 0.12) ? 4 : 0;
  push();
  translate(random(-shake, shake), random(-shake, shake));
  drawHouse(170, 600, color(230, 120, 90), 0, broken, level);
  drawHouse(830, 600, color(120, 160, 220), 4, broken, level);
  pop();

  // stage crate
  fill(160, 110, 60);
  rect(430, 600, 140, 60, 4);
  stroke(120, 80, 40);
  strokeWeight(3);
  line(430, 600, 570, 660);
  line(570, 600, 430, 660);
  noStroke();

  const gx = 500, gy = 605, s = 1.15;
  drawGuy(gx, gy, s, -1.9 + sin(t * 2) * 0.3, -2.2 + sin(t * 2) * 0.3, 0.3, -2.6, -0.12, 0.12, 3, color(250, 200, 60), color(60, 60, 90), true);
  stroke(40);
  strokeWeight(5);
  line(hRx, hRy, hRx - 8, hRy - 22);
  noStroke();
  fill(60);
  ellipse(hRx - 9, hRy - 26, 14, 14);

  // sound waves + notes
  noFill();
  strokeWeight(4);
  for (let i = 0; i < 4; i++) {
    const r = wrap(t * 120 + i * 60, 240);
    stroke(255, 80, 80, 255 * (1 - r / 240));
    arc(headX, headY + 15, r * 2, r * 2, -PI / 4, PI / 4);
    arc(headX, headY + 15, r * 2, r * 2, (PI * 3) / 4, (PI * 5) / 4);
  }
  noStroke();
  floatNote(headX + 60, headY, 2, 0, 120, color(60, 40, 120), 24);
  floatNote(headX - 70, headY + 10, 2, 0.7, 120, color(60, 40, 120), 22);
  floatNote(headX + 20, headY - 20, 2, 1.4, 120, color(60, 40, 120), 26);
  floatText("la la LAAAA", headX, headY - 80, 2.5, 0, 30, color(200, 40, 80), 30);
  floatText("AWOOOO", 830, 250, 3, 0.5, 40, color(90, 50, 20), 26);
}

function drawHouse(cx, gy, col, startIdx, broken, level) {
  fill(col);
  rect(cx - 130, gy - 220, 260, 220);
  fill(140, 50, 40);
  triangle(cx - 150, gy - 220, cx + 150, gy - 220, cx, gy - 320);
  fill(110, 70, 40);
  rect(cx - 25, gy - 90, 50, 90, 4);
  const wins = [
    [cx - 105, gy - 195],
    [cx + 45, gy - 195],
    [cx - 105, gy - 105],
    [cx + 45, gy - 105]
  ];
  for (let j = 0; j < 4; j++) {
    const idx = startIdx + j;
    const x = wins[j][0], y = wins[j][1];
    if (idx < broken) {
      fill(40, 40, 60);
      rect(x, y, 60, 50);
      stroke(220, 240, 255);
      strokeWeight(2);
      for (let k = 0; k < 7; k++) {
        const a = (k * TWO_PI) / 7 + idx;
        line(x + 30, y + 25, x + 30 + cos(a) * 34, y + 25 + sin(a) * 28);
      }
      noStroke();
      const tt = level - idx;
      if (tt < 1.5) {
        fill(200, 230, 255);
        for (let k = 0; k < 5; k++) {
          const fx = x + 8 + k * 11;
          const fy = y + 50 + tt * 140 + (k % 2) * 10;
          triangle(fx, fy, fx + 7, fy + 3, fx + 2, fy + 10);
        }
      }
    } else {
      fill(170, 220, 255);
      rect(x, y, 60, 50);
      stroke(255, 200);
      strokeWeight(3);
      line(x + 10, y + 40, x + 25, y + 10);
      noStroke();
    }
    noFill();
    stroke(255);
    strokeWeight(4);
    rect(x, y, 60, 50);
    noStroke();
  }
}

// ---------- 12: beach in the bathtub ----------
function sceneBathBeach() {
  noStroke();
  fill(250, 220, 225);
  rect(0, 0, BASE_W, BASE_H);
  stroke(235, 195, 205);
  strokeWeight(2);
  for (let x = 0; x < BASE_W; x += 50) line(x, 190, x, 620);
  for (let y = 190; y < 620; y += 50) line(0, y, BASE_W, y);
  noStroke();
  fill(235);
  rect(0, 620, BASE_W, 100);

  // heat lamp "sun"
  fill(60);
  rect(380, 188, 10, 50);
  quad(335, 238, 435, 238, 415, 262, 355, 262);
  fill(255, 230, 120, 40 + 15 * sin(t * 3));
  quad(355, 262, 415, 262, 640, 500, 150, 500);

  // umbrella
  stroke(120);
  strokeWeight(5);
  line(640, 500, 600, 300);
  noStroke();
  for (let k = 0; k < 6; k++) {
    fill(k % 2 === 0 ? color(230, 60, 60) : color(255));
    arc(600, 300, 240, 140, PI + (k * PI) / 6, PI + ((k + 1) * PI) / 6, PIE);
  }

  // tub back, guy's head, sand, tub front
  fill(255);
  rect(230, 455, 520, 165, 40);
  drawHead(330, 448, 1.0, 0);
  fill(20);
  rect(headX - 27, headY - 9, 23, 13, 3);
  rect(headX + 4, headY - 9, 23, 13, 3);
  stroke(20);
  strokeWeight(3);
  line(headX - 4, headY - 4, headX + 4, headY - 4);
  noStroke();
  fill(240, 210, 140);
  beginShape();
  vertex(250, 500);
  for (let x = 250; x <= 730; x += 20) vertex(x, 474 + sin(x * 0.05) * 6);
  vertex(730, 500);
  endShape(CLOSE);
  fill(SKIN);
  ellipse(680, 470, 14, 18);
  ellipse(694, 472, 12, 15);
  drawDuck(560, 478, 0.8);
  fill(255);
  rect(230, 495, 520, 125, 10, 10, 40, 40);
  fill(220, 180, 60);
  ellipse(275, 625, 30, 18);
  ellipse(705, 625, 30, 18);

  // arm holding a drink
  stroke(SKIN);
  strokeWeight(11);
  line(375, 490, 420, 440);
  noStroke();
  fill(SKIN);
  ellipse(420, 440, 16, 16);
  fill(200, 230, 255, 200);
  rect(410, 398, 22, 38, 3);
  fill(255, 150, 50);
  rect(412, 410, 18, 24, 2);
  stroke(255, 80, 120);
  strokeWeight(3);
  line(425, 400, 432, 382);
  noStroke();

  // bucket and spade
  fill(60, 140, 230);
  quad(125, 645, 175, 645, 168, 690, 132, 690);
  stroke(60, 140, 230);
  strokeWeight(2);
  noFill();
  arc(150, 645, 50, 40, PI, TWO_PI);
  noStroke();
  fill(250, 200, 40);
  rect(190, 640, 6, 40);
  ellipse(193, 685, 18, 14);

  // fan
  fill(130, 100, 80);
  rect(820, 600, 90, 10);
  rect(828, 610, 8, 70);
  rect(894, 610, 8, 70);
  fill(80);
  rect(857, 520, 16, 80);
  push();
  translate(865, 500);
  rotate(t * 25);
  fill(180, 220, 255);
  for (let k = 0; k < 3; k++) {
    rotate(TWO_PI / 3);
    ellipse(24, 0, 48, 18);
  }
  pop();
  noFill();
  stroke(80);
  strokeWeight(3);
  ellipse(865, 500, 110, 110);
  noStroke();
  fill(80);
  ellipse(865, 500, 16, 16);

  // wind + blowing sand
  stroke(255, 160);
  strokeWeight(3);
  for (let i = 0; i < 7; i++) {
    const x = 800 - wrap(t * 350 + i * 70, 500);
    const y = 400 + i * 22;
    line(x, y, x - 40, y);
  }
  noStroke();
  fill(220, 190, 120);
  for (let i = 0; i < 20; i++) {
    const x = 740 - wrap(t * 200 + i * 37, 500);
    ellipse(x, 470 - (i % 5) * 12 - sin(x * 0.05) * 5, 4, 4);
  }
  floatText("ahh... the beach", 470, 360, 3, 0, 40, color(200, 100, 60), 28);
  floatText("fwoooosh", 860, 410, 2, 0.6, 30, color(90, 120, 160), 22);
}

// ---------- 13: feeding homework to the printer ----------
function scenePrinter() {
  noStroke();
  fill(200, 225, 195);
  rect(0, 0, BASE_W, BASE_H);
  fill(150, 120, 90);
  rect(0, 650, BASE_W, 70);

  fill(255);
  rect(80, 210, 170, 120, 6);
  fill(220, 60, 60);
  textSize(20);
  text("SCHOOL\nIS\nOPTIONAL", 165, 270);

  const cyc = 2.2;
  const p = wrap(t, cyc) / cyc;
  const page = floor(t / cyc) + 1;
  fill(40);
  textSize(24);
  text(`page ${page} of 47`, 860, 230);

  // desk + homework stack
  fill(140, 95, 60);
  rect(300, 520, 560, 18);
  rect(320, 538, 18, 112);
  rect(822, 538, 18, 112);
  for (let i = 0; i < 8; i++) {
    fill(i % 2 === 0 ? 255 : 240);
    rect(700, 514 - i * 5, 110, 6);
  }
  fill(30);
  textSize(14);
  text("HOMEWORK", 755, 466);

  // printer
  const munching = p > 0.45 && p < 0.75;
  const shake = munching ? random(-3, 3) : 0;
  push();
  translate(shake, 0);
  fill(235);
  quad(495, 430, 645, 430, 630, 385, 510, 385);
  fill(90);
  rect(470, 430, 200, 90, 10);
  fill(60);
  rect(490, 482, 160, 10, 3);
  fill(floor(frameCount / 10) % 2 === 0 ? color(80, 255, 80) : color(255, 80, 80));
  ellipse(650, 450, 8, 8);
  pop();

  // the guy
  const gx = 380, gy = 690, s = 1.15;
  drawGuy(gx, gy, s, -0.4, 0.9, 1.9 + sin(p * TWO_PI) * 0.2, 2.2 + sin(p * TWO_PI) * 0.2, -0.1, 0.1, 5, color(240, 140, 40), color(50, 60, 90), true);

  if (p < 0.45) {
    let q = p / 0.45;
    q = q * q * (3 - 2 * q);
    const px = lerp(hRx + 10, 570, q);
    const py = lerp(hRy - 10, 400, q);
    push();
    translate(px, py);
    rotate(lerp(-0.3, 0.1, q));
    fill(255);
    rect(-25, -32, 50, 64);
    fill(150);
    for (let i = 0; i < 5; i++) rect(-18, -22 + i * 10, 36, 3);
    pop();
  } else if (munching) {
    fill(60);
    textSize(26);
    text("nom nom", 570 + random(-2, 2), 350 + random(-2, 2));
  } else {
    const q = (p - 0.75) / 0.25;
    const x = lerp(600, 1050, q);
    const y = lerp(488, 280, q) + sin(q * 10) * 10;
    fill(255);
    triangle(x + 22, y, x - 25, y - 12, x - 15, y + 2);
    fill(220);
    triangle(x + 22, y, x - 15, y + 2, x - 25, y + 12);
  }
}

// ---------- 14: politely asking the chair to stop ----------
function sceneGhost() {
  noStroke();
  fill(28, 26, 45);
  rect(0, 0, BASE_W, BASE_H);
  for (let x = 0; x < BASE_W; x += 60) {
    fill(34, 31, 54);
    rect(x, 0, 30, 640);
  }
  fill(60, 40, 35);
  rect(0, 640, BASE_W, 80);
  stroke(45, 30, 25);
  strokeWeight(2);
  for (let x = 0; x < BASE_W; x += 120) line(x, 640, x, 720);
  noStroke();

  // moonlit window
  fill(20, 25, 60);
  rect(780, 210, 160, 180);
  fill(240, 240, 210);
  ellipse(870, 270, 50, 50);
  noFill();
  stroke(70, 60, 80);
  strokeWeight(8);
  rect(780, 210, 160, 180);
  line(860, 210, 860, 390);
  noStroke();
  fill(200, 210, 255, 25);
  quad(780, 390, 940, 390, 800, 720, 520, 720);

  // cobwebs
  stroke(160, 160, 180, 150);
  strokeWeight(1.5);
  for (let i = 0; i <= 5; i++) line(0, 190, i * 24, 190 + (5 - i) * 24);
  noFill();
  for (let r = 1; r <= 3; r++) arc(0, 190, r * 70, r * 70, 0, HALF_PI);
  noStroke();

  // haunted chair
  const hop = abs(sin(t * 5)) * 25;
  fill(0, 80);
  ellipse(650, 702, 140 - hop, 18);
  push();
  translate(650, 700 - hop);
  rotate(sin(t * 5) * 0.18);
  drawChair();
  drawGhost(0, -150, 70 + 50 * sin(t * 1.3));
  pop();

  // the polite guy
  const jit = sin(t * 40) * 1.5;
  const gx = 320 + jit, gy = 690, s = 1.15;
  drawGuy(gx, gy, s, -0.5, 0.9, 2.5, 2.9, -0.08, 0.08, 4, color(200, 170, 120), color(80, 70, 60), true);
  stroke(SKIN);
  strokeWeight(5);
  line(hRx, hRy, hRx + 2, hRy - 14);
  noStroke();
  const rattle = sin(t * 40) * 1.5;
  fill(255);
  ellipse(hLx, hLy - 2, 34, 8);
  rect(hLx - 11 + rattle, hLy - 20, 22, 18, 0, 0, 6, 6);
  fill(150, 90, 50);
  rect(hLx - 9 + rattle, hLy - 19, 18, 4);
  fill(120, 190, 255);
  ellipse(headX + 28, headY - 10 + wrap(t * 20, 20), 8, 12);

  // speech bubble
  fill(255);
  rect(130, 270, 350, 80, 16);
  triangle(270, 348, 300, 348, headX + 5, headY - 40);
  fill(30);
  textSize(19);
  text("Excuse me, would you kindly\nstop doing that? Thank you.", 305, 309);
}

function drawChair() {
  fill(130, 85, 50);
  rect(-45, -80, 10, 80);
  rect(35, -80, 10, 80);
  rect(-55, -95, 110, 16, 4);
  rect(-50, -215, 10, 125);
  rect(40, -215, 10, 125);
  rect(-50, -205, 100, 14, 3);
  rect(-50, -165, 100, 14, 3);
}

function drawGhost(x, y, a) {
  fill(240, 240, 255, a);
  ellipse(x, y - 30, 90, 100);
  rect(x - 45, y - 30, 90, 60);
  for (let i = 0; i < 4; i++) ellipse(x - 34 + i * 22.5, y + 30 + sin(t * 4 + i) * 4, 24, 24);
  fill(20, 20, 40, min(255, a * 1.8));
  ellipse(x - 15, y - 40, 14, 20);
  ellipse(x + 15, y - 40, 14, 20);
  ellipse(x, y - 10, 16, 18);
}

// =====================================================================
//  CHARACTER + HELPERS
// =====================================================================

function drawGuy(x, y, s, lA1, lA2, rA1, rA2, legL, legR, mood, shirt, pants, showLegs) {
  push();
  strokeCap(ROUND);
  const hipY = y - 70 * s;
  if (showLegs) {
    stroke(pants);
    strokeWeight(14 * s);
    const fLx = x - 10 * s + sin(legL) * 70 * s, fLy = hipY + cos(legL) * 70 * s;
    const fRx = x + 10 * s + sin(legR) * 70 * s, fRy = hipY + cos(legR) * 70 * s;
    line(x - 10 * s, hipY, fLx, fLy);
    line(x + 10 * s, hipY, fRx, fRy);
    noStroke();
    fill(40);
    ellipse(fLx - 4 * s, fLy, 24 * s, 12 * s);
    ellipse(fRx + 4 * s, fRy, 24 * s, 12 * s);
  }
  noStroke();
  fill(shirt);
  rect(x - 25 * s, y - 145 * s, 50 * s, 80 * s, 14 * s);

  const sLx = x - 20 * s, sRx = x + 20 * s, sY = y - 135 * s;
  eLx = sLx + sin(lA1) * 40 * s;
  eLy = sY + cos(lA1) * 40 * s;
  hLx = eLx + sin(lA2) * 38 * s;
  hLy = eLy + cos(lA2) * 38 * s;
  eRx = sRx + sin(rA1) * 40 * s;
  eRy = sY + cos(rA1) * 40 * s;
  hRx = eRx + sin(rA2) * 38 * s;
  hRy = eRy + cos(rA2) * 38 * s;

  stroke(shirt);
  strokeWeight(12 * s);
  line(sLx, sY, eLx, eLy);
  line(sRx, sY, eRx, eRy);
  stroke(SKIN);
  strokeWeight(11 * s);
  line(eLx, eLy, hLx, hLy);
  line(eRx, eRy, hRx, hRy);
  noStroke();
  fill(SKIN);
  ellipse(hLx, hLy, 16 * s, 16 * s);
  ellipse(hRx, hRy, 16 * s, 16 * s);

  drawHead(x, y - 178 * s, s, mood);
  pop();
}

function drawHead(x, y, s, mood) {
  headX = x;
  headY = y;
  noStroke();
  fill(SKIN);
  ellipse(x, y, 62 * s, 62 * s);
  fill(HAIR);
  arc(x, y - 6 * s, 64 * s, 56 * s, PI, TWO_PI);

  const ey = y - 2 * s;
  if (mood === 1) {
    stroke(30);
    strokeWeight(3 * s);
    line(x - 17 * s, ey - 4 * s, x - 8 * s, ey);
    line(x - 17 * s, ey + 4 * s, x - 8 * s, ey);
    line(x + 17 * s, ey - 4 * s, x + 8 * s, ey);
    line(x + 17 * s, ey + 4 * s, x + 8 * s, ey);
    noStroke();
  } else if (mood === 2) {
    noFill();
    stroke(30);
    strokeWeight(3 * s);
    arc(x - 12 * s, ey, 12 * s, 8 * s, 0, PI);
    arc(x + 12 * s, ey, 12 * s, 8 * s, 0, PI);
    noStroke();
  } else {
    fill(30);
    const eh = (mood === 4) ? 11 : 8;
    ellipse(x - 12 * s, ey, 7 * s, eh * s);
    ellipse(x + 12 * s, ey, 7 * s, eh * s);
  }

  fill(255, 130, 130, 120);
  ellipse(x - 20 * s, y + 10 * s, 10 * s, 6 * s);
  ellipse(x + 20 * s, y + 10 * s, 10 * s, 6 * s);

  noFill();
  stroke(70, 25, 25);
  strokeWeight(3 * s);
  switch (mood) {
    case 0:
      arc(x, y + 10 * s, 22 * s, 14 * s, 0, PI);
      break;
    case 1:
      noStroke();
      fill(255);
      rect(x - 11 * s, y + 10 * s, 22 * s, 9 * s, 2 * s);
      stroke(70, 25, 25);
      strokeWeight(1.5 * s);
      line(x - 11 * s, y + 14.5 * s, x + 11 * s, y + 14.5 * s);
      break;
    case 2:
      line(x - 6 * s, y + 15 * s, x + 6 * s, y + 15 * s);
      break;
    case 3:
      noStroke();
      fill(90, 20, 30);
      ellipse(x, y + 15 * s, 15 * s, 17 * s);
      break;
    case 4:
      beginShape();
      for (let i = 0; i <= 6; i++) vertex(x - 12 * s + i * 4 * s, y + 15 * s + ((i % 2 === 0) ? -2 : 2) * s);
      endShape();
      break;
    case 5:
      noStroke();
      fill(90, 20, 30);
      arc(x, y + 9 * s, 34 * s, 22 * s, 0, PI);
      fill(255);
      rect(x - 14 * s, y + 9 * s, 28 * s, 4 * s);
      break;
    case 6:
      arc(x, y + 19 * s, 20 * s, 12 * s, PI, TWO_PI);
      break;
  }
  noStroke();
}

function floatText(str, x, y, period, offset, rise, c, sz) {
  const lt = wrap(t + offset, period) / period;
  fill(red(c), green(c), blue(c), 255 * (1 - lt));
  textSize(sz);
  textAlign(CENTER, CENTER);
  text(str, x, y - lt * rise);
}

function drawNote(x, y, sz, c, a) {
  noStroke();
  fill(red(c), green(c), blue(c), a);
  ellipse(x, y, sz * 0.8, sz * 0.6);
  stroke(red(c), green(c), blue(c), a);
  strokeWeight(sz * 0.12);
  line(x + sz * 0.38, y, x + sz * 0.38, y - sz * 1.1);
  line(x + sz * 0.38, y - sz * 1.1, x + sz * 0.7, y - sz * 0.8);
  noStroke();
}

function floatNote(x, y, period, offset, rise, c, sz) {
  const lt = wrap(t + offset, period) / period;
  drawNote(x + sin(lt * TWO_PI * 2) * 10, y - lt * rise, sz, c, 255 * (1 - lt));
}

function gradientRect(x, y, w, h, c1, c2) {
  strokeWeight(1);
  for (let i = 0; i < h; i++) {
    stroke(lerpColor(c1, c2, i / h));
    line(x, y + i, x + w, y + i);
  }
  noStroke();
}

function wrap(v, m) {
  return ((v % m) + m) % m;
}