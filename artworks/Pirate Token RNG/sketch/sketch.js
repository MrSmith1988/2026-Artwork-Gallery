// Treasure chest animation - p5.js version
// Keys: N skip, U force ultimate prize, R simulate 1000 opens, S save image
// On touch screens: tap to skip to the next chest.
//
// Everything is drawn on a fixed 1000x600 stage which is scaled to fit the window.

const W = 1000;
const H = 600;

const GY = 470;
const LOOP = 11.2;

const WALK_END = 1.4;
const SWING_START = 1.15;
const SWING_LEN = 0.7;
const HITS = 5;
const TK = 4.9;
const TO = 5.5;
const TR = 6.0;
const TL = 7.0;
const TC = 7.4;
const TS = 7.8;
const TB = 8.2;

const SAND0 = [214, 172, 112];
const SAND1 = [150, 110, 70];

let T = 0;
let prevT = 0;
let tokX = 0, tokY = 0;
let timeOffset = 0;
let hitT = [];

const names = ["Sprite Gizmos", "Loading Screen", "Jam Track", "Back Bling",
               "Gold Car Decal", "Pirate Token", "Solid Gold Outfit"];
const odds = [2, 5, 10, 20, 40, 100, 250];
let pcol = [];
let counts = [0, 0, 0, 0, 0, 0, 0];
let opens = 0;
let prize = 0;
let lastCycle = -1;
let counted = false;
let forceUltimate = false;
let saveCount = 0;

let sparks = [];
let confetti = [];
let dust = [];

// Stage placement (updated every frame)
let stageScale = 1, stageX = 0, stageY = 0;

function setup() {
  const cnv = createCanvas(windowWidth, windowHeight);
  cnv.style("touch-action", "none"); // no page scrolling / zooming on touch screens
  strokeCap(ROUND);
  textFont("Arial");
  pcol = [
    color(80, 210, 230),
    color(120, 230, 140),
    color(190, 110, 240),
    color(240, 130, 40),
    color(235, 190, 50),
    color(230, 180, 50),
    color(255, 205, 60)
  ];
  for (let i = 0; i < HITS; i++) {
    hitT[i] = SWING_START + 0.62 * SWING_LEN + SWING_LEN * i;
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

function rollRandom() {
  for (let i = odds.length - 1; i >= 1; i--) {
    if (random(1) < 1.0 / odds[i]) return i;
  }
  return 0;
}

function rollPrize() {
  if (forceUltimate) {
    forceUltimate = false;
    return random(1) < 0.5 ? 5 : 6;
  }
  return rollRandom();
}

function draw() {
  background(0);

  stageScale = min(width / W, height / H);
  stageX = (width - W * stageScale) / 2;
  stageY = (height - H * stageScale) / 2;

  push();
  translate(stageX, stageY);
  scale(stageScale);
  // Clip to the stage (the clip is undone by pop())
  drawingContext.beginPath();
  drawingContext.rect(0, 0, W, H);
  drawingContext.clip();

  drawStage();

  pop();
}

function drawStage() {
  const clock = millis() / 1000.0 + timeOffset;
  const cycle = floor(clock / LOOP);
  T = clock % LOOP;

  if (cycle !== lastCycle) {
    lastCycle = cycle;
    prize = rollPrize();
    counted = false;
    sparks = [];
    confetti = [];
    dust = [];
    prevT = -1;
  }
  if (!counted && T > TC) {
    counted = true;
    counts[prize]++;
    opens++;
  }
  const ultimate = prize >= 5;

  const px = (T < TK) ? lerp(100, 560, sm(T / WALK_END)) : lerp(560, 600, sm((T - TK) / 0.6));
  const walkPhase = (T < WALK_END) ? T * 13 : 0;
  const kneel = sm((T - TK) / 0.6) * (1 - sm((T - TL) / 1.0));
  const open = sm((T - TO) / 0.7);
  const lift = sm((T - TL) / 1.0);
  const dig = digAt();

  for (let i = 0; i < HITS; i++) {
    if (prevT < hitT[i] && T >= hitT[i]) {
      const qy = moundTop(640, dig);
      for (let k = 0; k < 16; k++) {
        dust.push(new Dust(640 + random(-8, 8), qy, random(-3.2, 1.6), random(-4.2, -1.0)));
      }
    }
  }

  let shk = 0;
  for (let i = 0; i < HITS; i++) {
    const dt = T - hitT[i];
    if (dt > 0 && dt < 0.3) shk = max(shk, 4 * (1 - dt / 0.3));
  }

  push();
  translate(random(-shk, shk), random(-shk, shk));

  drawScene();

  const sink = 62 * (1 - dig);
  push();
  translate(0, sink);
  chestBack(open);
  chestFront();
  pop();
  drawMound(dig);

  if (T > 4.85) drawPick(481, 450, -1.75, 86);

  drawPerson(px, kneel, walkPhase, lift, dig);

  for (let i = dust.length - 1; i >= 0; i--) {
    const d = dust[i];
    d.update();
    d.show();
    if (d.life <= 0) dust.splice(i, 1);
  }

  const pc = pcol[prize];
  if (open > 0.3 && T < TL + 1.0 && frameCount % 2 === 0) {
    sparks.push(new Spark(random(700, 810), 392, random(-0.6, 0.6), random(-2.4, -0.8), color(255, 210, 90)));
  }
  if (T > TS) {
    const n = ultimate ? 3 : (frameCount % 2 === 0 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      sparks.push(new Spark(tokX + random(-24, 24), tokY + random(-24, 24), random(-0.8, 0.8), random(-1.4, -0.2), pc));
    }
  }
  blendMode(ADD);
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.update();
    s.show();
    if (s.life <= 0) sparks.splice(i, 1);
  }
  blendMode(BLEND);
  pop();

  if (ultimate && T > TS && T < TS + 3.0) {
    for (let i = 0; i < 4; i++) confetti.push(new Confetti());
  }
  for (let i = confetti.length - 1; i >= 0; i--) {
    const c = confetti[i];
    c.update();
    c.show();
    if (c.dead()) confetti.splice(i, 1);
  }

  if (T > TB) {
    const a = sm((T - TB) / 0.5) * 255;
    textAlign(CENTER);
    if (ultimate) {
      const flick = 0.5 + 0.5 * sin(T * 8);
      textSize(30);
      shadowText("CONGRATS! YOU GOT THE ULTIMATE PRIZE!", W / 2.0, 58,
                 color(255, 220 + 35 * flick, 90 + 140 * flick), a);
      textSize(26);
      shadowText(names[prize], W / 2.0, 96, pc, a);
      textSize(15);
      shadowText("1 in " + odds[prize] + " chance", W / 2.0, 122, color(255, 235, 190), a);
    } else {
      textSize(30);
      shadowText(names[prize], W / 2.0, 80, pc, a);
      textSize(15);
      shadowText("1 in " + odds[prize] + " chance", W / 2.0, 108, color(255, 235, 190), a);
    }
    textAlign(LEFT);
  }

  if (ultimate && T > TS && T < TS + 0.6) {
    noStroke();
    fill(255, 240, 200, 200 * (1 - (T - TS) / 0.6));
    rect(0, 0, W, H);
  }

  drawStats();

  let fade = 0;
  if (T < 0.5) fade = 1 - T / 0.5;
  if (T > LOOP - 0.8) fade = (T - (LOOP - 0.8)) / 0.8;
  if (fade > 0) {
    noStroke();
    fill(0, 255 * constrain(fade, 0, 1));
    rect(0, 0, W, H);
  }

  prevT = T;
}

function shadowText(s, x, y, c, a) {
  noStroke();
  fill(0, a * 0.5);
  text(s, x + 2, y + 2);
  fill(red(c), green(c), blue(c), a);
  text(s, x, y);
}

function drawStats() {
  noStroke();
  fill(0, 130);
  rect(12, 482, 250, 106, 8);
  textAlign(LEFT);
  textSize(12);
  fill(255, 230);
  text("Opens: " + opens, 22, 500);
  textSize(11);
  for (let i = 0; i < names.length; i++) {
    fill(red(pcol[i]), green(pcol[i]), blue(pcol[i]));
    text(names[i] + "  x" + counts[i] + "   (1 in " + odds[i] + ")", 22, 516 + i * 10.5);
  }
  fill(255, 140);
  textSize(11);
  text("N skip   U ultimate   R sim 1000   S save", 640, 592);
}

function sm(x) {
  x = constrain(x, 0, 1);
  return x * x * (3 - 2 * x);
}

function rnd(n) {
  return abs(sin(n * 127.1) * 43758.5453) % 1.0;
}

function digAt() {
  let d = 0;
  for (let i = 0; i < HITS; i++) {
    d += sm((T - hitT[i]) / 0.45) / HITS;
  }
  return d;
}

function swingH() {
  const rel = T - SWING_START;
  if (rel < 0) return 1;
  if (rel >= HITS * SWING_LEN) return 0;
  const c = floor(rel / SWING_LEN);
  const p = (rel % SWING_LEN) / SWING_LEN;
  if (p < 0.5) return (c === 0) ? 1 : sm(p / 0.5);
  if (p < 0.62) {
    const q = (p - 0.5) / 0.12;
    return 1 - q * q;
  }
  return 0;
}

function moundTop(x, dig) {
  const hb = 6 + 48 * (1 - dig);
  const dx = (x - 751) / 150.0;
  return GY - hb * exp(-dx * dx);
}

// Vertical gradient rectangle using the canvas gradient API (fast, no seams)
function gradRect(x, y, w, h, c0, c1) {
  const ctx = drawingContext;
  ctx.save();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "rgb(" + c0[0] + "," + c0[1] + "," + c0[2] + ")");
  g.addColorStop(1, "rgb(" + c1[0] + "," + c1[1] + "," + c1[2] + ")");
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

function drawScene() {
  // Sky, water, sand
  gradRect(0, 0, W, 330, [30, 20, 70], [255, 140, 90]);
  noStroke();
  fill(255, 220, 150);
  ellipse(300, 322, 120, 120);

  gradRect(0, 330, W, 115, [70, 70, 130], [30, 100, 130]);

  blendMode(ADD);
  noStroke();
  for (let k = 0; k < 10; k++) {
    fill(255, 200, 120, 60);
    rect(300 - (70 - k * 5) / 2.0, 336 + k * 10, 70 - k * 5, 3);
  }
  blendMode(BLEND);
  stroke(255, 60);
  strokeWeight(2);
  for (let i = 0; i < 10; i++) {
    const x = (i * 110 + T * 20) % W;
    const y = 350 + (i % 5) * 18;
    line(x, y, x + 40, y);
  }

  gradRect(0, 440, W, 160, SAND0, SAND1);

  stroke(255, 130);
  strokeWeight(3);
  noFill();
  beginShape();
  for (let x = 0; x <= W; x += 20) {
    vertex(x, 442 + sin(x * 0.03 + T * 1.5) * 4);
  }
  endShape();

  drawPalm(90, GY);
}

function drawPalm(bx, by) {
  noFill();
  stroke(90, 55, 30);
  strokeWeight(14);
  bezier(bx, by, bx + 10, by - 80, bx + 40, by - 150, bx + 30, by - 210);
  const tx = bx + 30;
  const ty = by - 210;
  noStroke();
  fill(20, 90, 50);
  for (let i = 0; i < 6; i++) {
    push();
    translate(tx, ty);
    rotate((i - 2.5) * 0.65 + sin(T * 1.5 + i) * 0.04);
    beginShape();
    vertex(0, 0);
    bezierVertex(-14, -30, -12, -70, 0, -100);
    bezierVertex(12, -70, 14, -30, 0, 0);
    endShape();
    pop();
  }
}

function drawMound(dig) {
  // Filled body, with the same vertical sand gradient as the beach
  const ctx = drawingContext;
  ctx.save();
  const g = ctx.createLinearGradient(0, 440, 0, 600);
  g.addColorStop(0, "rgb(" + SAND0.join(",") + ")");
  g.addColorStop(1, "rgb(" + SAND1.join(",") + ")");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(440, 600);
  for (let x = 440; x <= 1000; x += 4) {
    ctx.lineTo(x, moundTop(x, dig));
  }
  ctx.lineTo(1000, 600);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  noFill();
  stroke(236, 200, 140, 170);
  strokeWeight(2);
  beginShape();
  for (let x = 440; x <= 1000; x += 4) {
    vertex(x, moundTop(x, dig));
  }
  endShape();
}

function chestBack(open) {
  noStroke();
  fill(34, 18, 10);
  quad(660, 412, 820, 412, 842, 382, 682, 382);

  fill(255, 200, 60);
  for (let i = 0; i < 14; i++) {
    ellipse(700 + rnd(i * 2.1) * 120, 392 + rnd(i * 5.3) * 14, 16, 8);
  }

  blendMode(ADD);
  for (let i = 6; i > 0; i--) {
    fill(255, 190, 70, 12 * open);
    ellipse(751, 390, i * 60, i * 34);
  }
  blendMode(BLEND);

  push();
  translate(842, 412);
  rotate(1.9 * open);
  fill(120, 70, 34);
  stroke(40, 20, 10);
  strokeWeight(3);
  rect(-182, -44, 182, 44, 22, 22, 2, 2);
  fill(70, 72, 80);
  stroke(20);
  strokeWeight(2);
  rect(-150, -44, 14, 44);
  rect(-60, -44, 14, 44);
  fill(230, 190, 70);
  rect(-188, -30, 10, 18, 2);
  pop();
}

function chestFront() {
  fill(140, 84, 40);
  stroke(40, 20, 10);
  strokeWeight(3);
  rect(660, 412, 160, 58, 2, 2, 6, 6);
  stroke(90, 50, 24);
  strokeWeight(2);
  line(660, 432, 820, 432);
  line(660, 451, 820, 451);
  fill(70, 72, 80);
  stroke(20);
  rect(690, 412, 14, 58);
  rect(776, 412, 14, 58);
  fill(230, 190, 70);
  stroke(90, 60, 20);
  rect(733, 412, 22, 24, 3);
  noStroke();
  fill(60, 40, 10);
  ellipse(744, 426, 6, 6);
  fill(110, 64, 30);
  stroke(40, 20, 10);
  strokeWeight(3);
  quad(820, 412, 842, 382, 842, 440, 820, 470);
}

function drawPick(gx, gy, phi, L) {
  const ux = cos(phi);
  const uy = sin(phi);
  const nx = -uy;
  const ny = ux;
  const hx = gx + ux * L;
  const hy = gy + uy * L;

  stroke(110, 70, 36);
  strokeWeight(7);
  line(gx - ux * 20, gy - uy * 20, hx, hy);

  noFill();
  stroke(150, 156, 172);
  strokeWeight(8);
  bezier(hx + nx * 34 - ux * 6, hy + ny * 34 - uy * 6,
         hx + nx * 14 + ux * 12, hy + ny * 14 + uy * 12,
         hx - nx * 14 + ux * 12, hy - ny * 14 + uy * 12,
         hx - nx * 34 - ux * 6, hy - ny * 34 - uy * 6);
  stroke(70, 76, 90);
  strokeWeight(11);
  line(hx - ux * 3, hy - uy * 3, hx + ux * 3, hy + uy * 3);
}

function legPair(hx, hy, kx, ky, fx, fy) {
  stroke(48, 56, 92);
  strokeWeight(17);
  line(hx, hy, kx, ky);
  line(kx, ky, fx, fy);
  stroke(45, 28, 16);
  strokeWeight(14);
  line(fx, fy, fx + 14, fy);
}

function drawPerson(px, kneel, walkPhase, lift, dig) {
  const digging = T < 4.85;
  const hh = digging ? swingH() : 0;
  const lean = digging ? lerp(0.35, -0.05, hh) : lerp(0.06, 0.55, kneel);
  const hipX = px;
  const hipY = GY - lerp(80, 38, kneel) + (digging ? 6 * (1 - hh) : 0);

  noStroke();
  fill(0, 80);
  ellipse(px, GY + 4, 120, 14);

  const sw = sin(walkPhase) * 22 * (1 - kneel);
  const bkx = lerp(px - sw, px - 60, kneel);
  const bky = lerp(GY - 6, GY - 10, kneel);
  const bnx = lerp(px - sw * 0.5, px - 26, kneel);
  const bny = lerp(GY - 40, GY - 8, kneel);
  legPair(hipX, hipY, bnx, bny, bkx, bky);

  const fkx = lerp(px + sw, px + 38, kneel);
  const fky = GY - 6;
  const fnx = lerp(px + sw * 0.5, px + 32, kneel);
  const fny = lerp(GY - 40, GY - 46, kneel);
  legPair(hipX, hipY, fnx, fny, fkx, fky);

  const sx = hipX + sin(lean) * 52;
  const sy = hipY - cos(lean) * 52;
  stroke(236, 236, 230);
  strokeWeight(30);
  line(hipX, hipY, sx, sy);
  const pxv = cos(lean);
  const pyv = sin(lean);
  stroke(200, 40, 40);
  strokeWeight(5);
  for (let f = 0.2; f < 0.95; f += 0.25) {
    const qx = lerp(hipX, sx, f);
    const qy = lerp(hipY, sy, f);
    line(qx - pxv * 13, qy - pyv * 13, qx + pxv * 13, qy + pyv * 13);
  }
  stroke(60, 40, 20);
  strokeWeight(6);
  line(hipX - pxv * 15, hipY - pyv * 15, hipX + pxv * 15, hipY + pyv * 15);

  const hcx = sx + sin(lean) * 24 + 3;
  const hcy = sy - cos(lean) * 24 - 2;
  noStroke();
  fill(240, 200, 160);
  ellipse(hcx, hcy, 42, 42);
  fill(200, 30, 40);
  arc(hcx, hcy - 2, 44, 44, PI + 0.1, TWO_PI - 0.1, CHORD);
  triangle(hcx - 20, hcy - 10, hcx - 42, hcy - 2 + sin(T * 5) * 3, hcx - 30, hcy + 8);
  fill(20);
  ellipse(hcx + 9, hcy + 1, 5, 6);
  stroke(120, 60, 40);
  strokeWeight(2);
  line(hcx + 4, hcy + 10, hcx + 12, hcy + 9);

  let hx;
  let hy;
  let reach = 0;
  if (digging) {
    hx = sx + 28 - 18 * hh;
    hy = sy + 26 - 56 * hh;

    const shx = px + sin(0.35) * 52;
    const shy = (GY - 80 + 6) - cos(0.35) * 52;
    const qx = 640;
    const qy = moundTop(qx, dig);
    const phiHit = atan2(qy - (shy + 26), qx - (shx + 28));
    const phi = lerp(phiHit, -2.2, hh);
    drawPick(hx, hy, phi, 86);
  } else {
    hx = sx - sw * 0.8 + 6;
    hy = sy + 62;
    reach = sm((T - TR) / 0.3) * (1 - lift);
    const dip = 0.5 + 0.5 * sin(T * 6);
    hx = lerp(hx, 705 + sin(T * 9) * 7, reach);
    hy = lerp(hy, 392 + dip * 14, reach);
    hx = lerp(hx, px + 28, lift);
    hy = lerp(hy, 270, lift);
  }

  const l1 = 40;
  const l2 = 38;
  const dx = hx - sx;
  const dy = hy - sy;
  const d = constrain(sqrt(dx * dx + dy * dy), 10, l1 + l2 - 1);
  const a = atan2(dy, dx);
  const off = acos(constrain((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const e1x = sx + cos(a + off) * l1;
  const e1y = sy + sin(a + off) * l1;
  const e2x = sx + cos(a - off) * l1;
  const e2y = sy + sin(a - off) * l1;
  const w = reach * (1 - lift);
  const ex = lerp(e1x, e2x, w);
  const ey = lerp(e1y, e2y, w);
  hx = sx + cos(a) * d;
  hy = sy + sin(a) * d;

  stroke(236, 236, 230);
  strokeWeight(14);
  line(sx, sy, ex, ey);
  stroke(240, 200, 160);
  strokeWeight(11);
  line(ex, ey, hx, hy);
  noStroke();
  fill(240, 200, 160);
  ellipse(hx, hy, 13, 13);

  tokX = hx;
  tokY = hy - 18;
  if (T > TL) drawPrize(tokX, tokY, 1.0 + 0.5 * lift, prize);
}

function drawPrize(x, y, s, idx) {
  const pc = pcol[idx];
  const gs = (idx >= 5) ? 1.7 : 1.0;
  push();
  translate(x, y);

  blendMode(ADD);
  noStroke();
  for (let i = 4; i > 0; i--) {
    fill(red(pc), green(pc), blue(pc), 22);
    ellipse(0, 0, i * 22 * s * gs, i * 22 * s * gs);
  }
  blendMode(BLEND);

  if (idx !== 5) rotate(sin(T * 3) * 0.12);
  switch (idx) {
    case 0: iconGizmo(s); break;
    case 1: iconScreen(s); break;
    case 2: iconTrack(s); break;
    case 3: iconPack(s); break;
    case 4: iconDecal(s); break;
    case 5: iconCoin(s); break;
    default: iconOutfit(s * 1.15); break;
  }
  pop();
}

function iconGizmo(s) {
  push();
  rotate(T * 1.5);
  fill(80, 210, 230);
  stroke(20, 80, 100);
  strokeWeight(2);
  for (let i = 0; i < 8; i++) {
    push();
    rotate(TWO_PI * i / 8);
    rect(-3 * s, -20 * s, 6 * s, 8 * s);
    pop();
  }
  ellipse(0, 0, 28 * s, 28 * s);
  fill(30, 60, 80);
  ellipse(0, 0, 10 * s, 10 * s);
  pop();
}

function iconScreen(s) {
  fill(25, 30, 50);
  stroke(120, 200, 255);
  strokeWeight(2);
  rect(-22 * s, -15 * s, 44 * s, 30 * s, 3);
  noStroke();
  fill(255, 200, 90);
  ellipse(-8 * s, -5 * s, 8 * s, 8 * s);
  fill(90, 120, 200);
  triangle(-4 * s, 3 * s, 8 * s, -8 * s, 18 * s, 3 * s);
  fill(60, 70, 100);
  rect(-16 * s, 7 * s, 32 * s, 4 * s);
  fill(120, 255, 160);
  rect(-16 * s, 7 * s, 32 * s * (0.5 + 0.5 * sin(T * 2)), 4 * s);
}

function iconTrack(s) {
  fill(20, 18, 30);
  stroke(190, 110, 240);
  strokeWeight(2);
  ellipse(0, 0, 40 * s, 40 * s);
  noFill();
  stroke(90, 70, 120);
  strokeWeight(1);
  ellipse(0, 0, 30 * s, 30 * s);
  ellipse(0, 0, 22 * s, 22 * s);
  noStroke();
  fill(190, 110, 240);
  ellipse(0, 0, 14 * s, 14 * s);
  stroke(255);
  strokeWeight(2);
  line(2 * s, 4 * s, 2 * s, -8 * s);
  line(2 * s, -8 * s, 8 * s, -5 * s);
  noStroke();
  fill(255);
  ellipse(-1 * s, 5 * s, 7 * s, 5 * s);
}

function iconPack(s) {
  stroke(110, 50, 10);
  strokeWeight(2);
  noFill();
  arc(0, -16 * s, 12 * s, 10 * s, PI, TWO_PI);
  fill(240, 130, 40);
  rect(-13 * s, -16 * s, 26 * s, 34 * s, 9);
  fill(200, 95, 25);
  rect(-9 * s, 4 * s, 18 * s, 11 * s, 3);
  stroke(70, 30, 10);
  strokeWeight(3);
  line(-13 * s, -10 * s, -18 * s, 4 * s);
  line(13 * s, -10 * s, 18 * s, 4 * s);
  stroke(255, 200, 120, 160);
  strokeWeight(2);
  line(-8 * s, -10 * s, -8 * s, -2 * s);
}

function iconDecal(s) {
  fill(235, 190, 50);
  stroke(120, 80, 10);
  strokeWeight(2);
  rect(-18 * s, -18 * s, 36 * s, 36 * s, 6);
  stroke(255, 240, 170);
  strokeWeight(3);
  line(-12 * s, 12 * s, 10 * s, -12 * s);
  line(-6 * s, 14 * s, 14 * s, -6 * s);
  noStroke();
  fill(120, 80, 10);
  rect(-10 * s, -1 * s, 20 * s, 7 * s, 3);
  rect(-5 * s, -6 * s, 10 * s, 6 * s, 2);
  fill(40);
  ellipse(-6 * s, 6 * s, 5 * s, 5 * s);
  ellipse(6 * s, 6 * s, 5 * s, 5 * s);
}

function iconCoin(s) {
  const spin = abs(cos(T * 4)) * 0.85 + 0.15;
  push();
  scale(spin, 1);
  fill(230, 180, 50);
  stroke(120, 80, 10);
  strokeWeight(2);
  ellipse(0, 0, 36 * s, 36 * s);
  noFill();
  stroke(255, 230, 140);
  strokeWeight(1.5);
  ellipse(0, 0, 28 * s, 28 * s);
  stroke(60, 40, 10);
  strokeWeight(2);
  line(-9 * s, 6 * s, 9 * s, 12 * s);
  line(-9 * s, 12 * s, 9 * s, 6 * s);
  noStroke();
  fill(60, 40, 10);
  ellipse(0, -2 * s, 14 * s, 13 * s);
  rect(-3 * s, 3 * s, 6 * s, 5 * s, 1);
  fill(230, 180, 50);
  ellipse(-3 * s, -2 * s, 4 * s, 4 * s);
  ellipse(3 * s, -2 * s, 4 * s, 4 * s);
  pop();
}

function iconOutfit(s) {
  fill(255, 205, 60);
  stroke(150, 100, 10);
  strokeWeight(2);
  ellipse(0, -16 * s, 12 * s, 12 * s);
  rect(-7 * s, -9 * s, 14 * s, 18 * s, 4);
  stroke(255, 205, 60);
  strokeWeight(5 * s);
  line(-7 * s, -6 * s, -13 * s, 6 * s);
  line(7 * s, -6 * s, 13 * s, 6 * s);
  line(-3 * s, 9 * s, -5 * s, 20 * s);
  line(3 * s, 9 * s, 5 * s, 20 * s);
  stroke(255, 250, 200, 200);
  strokeWeight(2);
  line(-3 * s, -8 * s, -3 * s, 2 * s);
  line(-3 * s, -18 * s, -1 * s, -15 * s);
}

class Spark {
  constructor(x, y, vx, vy, col) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.col = col;
    this.life = 1;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.vy += 0.02;
    this.life -= 0.016;
  }

  show() {
    noStroke();
    fill(red(this.col), green(this.col), blue(this.col), 220 * this.life);
    ellipse(this.x, this.y, 5 * this.life + 1, 5 * this.life + 1);
    fill(red(this.col), green(this.col), blue(this.col), 40 * this.life);
    ellipse(this.x, this.y, 16 * this.life, 16 * this.life);
  }
}

class Dust {
  constructor(x, y, vx, vy) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.sz = random(3, 7);
    this.col = color(214 + random(-20, 20), 172 + random(-20, 10), 112 + random(-20, 10));
    this.life = 1;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.vy += 0.18;
    this.vx *= 0.98;
    this.life -= 0.03;
  }

  show() {
    noStroke();
    fill(red(this.col), green(this.col), blue(this.col), 255 * this.life);
    ellipse(this.x, this.y, this.sz, this.sz);
  }
}

class Confetti {
  constructor() {
    this.x = random(W);
    this.y = -10;
    this.vx = random(-1, 1);
    this.vy = random(2, 5);
    this.rot = random(TWO_PI);
    this.vr = random(-0.2, 0.2);
    this.col = color(random(180, 255), random(120, 255), random(60, 255));
  }

  update() {
    this.x += this.vx + sin(this.y * 0.05);
    this.y += this.vy;
    this.rot += this.vr;
  }

  dead() {
    return this.y > H + 20;
  }

  show() {
    push();
    translate(this.x, this.y);
    rotate(this.rot);
    noStroke();
    fill(this.col);
    rect(-4, -2, 8, 4);
    pop();
  }
}

function skipToNext() {
  const clock = millis() / 1000.0 + timeOffset;
  const t = clock % LOOP;
  timeOffset += LOOP - t;
}

function keyPressed() {
  const k = (key || "").toLowerCase();
  if (k === "n" || keyCode === 78) {
    skipToNext();
  } else if (k === "u" || keyCode === 85) {
    forceUltimate = true;
    skipToNext();
  } else if (k === "r" || keyCode === 82) {
    for (let i = 0; i < 1000; i++) {
      counts[rollRandom()]++;
      opens++;
    }
  } else if (k === "s" || keyCode === 83) {
    // Save just the stage area, not the black bars around it
    const img = get(round(stageX), round(stageY), round(W * stageScale), round(H * stageScale));
    save(img, "treasure-" + nf(saveCount++, 4) + ".png");
  }
}

// Mouse: click the sketch to give it keyboard focus.
// (Do NOT return false here: cancelling the mouse-down stops the page/iframe taking focus,
// which is what made the keys appear dead. It must also not skip the chest.)
function mousePressed() {
  window.focus();
}

// Tap to skip on touch screens (no keyboard there). Only real touches count,
// because p5 would otherwise also call this for mouse clicks.
function touchStarted(e) {
  if (e && e.type && e.type.indexOf("touch") !== 0) return;
  skipToNext();
  return false;
}