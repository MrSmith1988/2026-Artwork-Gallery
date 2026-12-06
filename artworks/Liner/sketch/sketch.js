// MEMORY MONITOR - p5.js (responsive + touch friendly)
//
// Keys: SPACE = spike, L = toggle leak, G = garbage collect
// Touch / mouse: use the three buttons at the bottom of the screen.
//
// Live data (optional): serve a file called ram.txt next to the page, with one
// line of 6 comma-separated GB values (BROWSER, IDE, VIDEO, DATABASE, SYSTEM, CACHE),
// e.g.  3.2,2.1,1.4,2.6,1.9,0.8
// If the file can't be loaded, the sketch drifts around the base values instead.

const TOTAL_GB = 16;
const names = ["BROWSER", "IDE", "VIDEO", "DATABASE", "SYSTEM", "CACHE"];
const hues = [200, 270, 350, 130, 50, 20];
const baseGB = [3.0, 2.0, 1.5, 2.5, 1.8, 1.0];

const DW = 900, DH = 900;          // design size of the original sketch
const CX = DW / 2, CY = DH / 2;

let planets = [];
let blocks = [];
let used = 0, pressure = 0;
let gcR = -1, gcPrev = -1;
let leaking = false;
let liveGB = [0, 0, 0, 0, 0, 0];
let liveOK = false;
let fetching = false;

let sc = 1, ox = 0, oy = 0, hs = 1; // stage scale, stage offset, HUD scale
let lastTouchMs = -10000;
let buttons = [];

function setup() {
  createCanvas(windowWidth, windowHeight);
  colorMode(HSB, 360, 100, 100, 100);
  textFont('monospace');

  document.body.style.margin = '0';
  document.body.style.overflow = 'hidden';
  document.body.style.touchAction = 'none';
  document.body.style.background = '#0a0a10';
  const c = document.querySelector('canvas');
  if (c) { c.style.display = 'block'; c.style.touchAction = 'none'; }

  background(240, 40, 5);

  for (let i = 0; i < names.length; i++) {
    planets.push(new Planet(names[i], 90 + i * 55, 0.003 + (names.length - i) * 0.0008, hues[i], baseGB[i]));
  }
  pollLive();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  background(240, 40, 5);
}

// ---------- live memory data ----------
function pollLive() {
  if (fetching) return;
  fetching = true;
  fetch('ram.txt', { cache: 'no-store' })
    .then(r => { if (!r.ok) throw new Error('no file'); return r.text(); })
    .then(t => {
      const v = t.split(/\r?\n/)[0].split(',').map(Number);
      if (v.length > 0 && v.every(n => !isNaN(n))) {
        for (let k = 0; k < min(v.length, liveGB.length); k++) liveGB[k] = v[k];
        liveOK = true;
      } else {
        liveOK = false;
      }
    })
    .catch(() => { liveOK = false; })
    .finally(() => { fetching = false; });
}

function readMemoryGB(i) {
  if (liveOK) return liveGB[i];
  // no ram.txt available: gently wander around the base values
  return baseGB[i] * (0.9 + 0.25 * noise(i * 10, frameCount * 0.003));
}

// ---------- main loop ----------
function draw() {
  sc = min(width / DW, height / DH);
  ox = (width - DW * sc) / 2;
  oy = (height - DH * sc) / 2;
  hs = max(1, min(width, height) / 900);

  if (frameCount % (liveOK ? 30 : 300) === 0) pollLive();

  // trail fade over the whole canvas
  noStroke();
  fill(240, 40, 5, 20);
  rectMode(CORNER);
  rect(0, 0, width, height);
  rectMode(CENTER);

  push();
  translate(ox, oy);
  scale(sc);

  if (random(1) < 0.004) planets[floor(random(planets.length))].spike += random(0.5, 2);
  if (leaking) planets[0].spike += 0.004;
  if (frameCount % 700 === 0 || (pressure > 0.88 && gcR < 0)) triggerGC();

  used = 0;
  for (let i = 0; i < planets.length; i++) {
    planets[i].update(i);
    used += planets[i].mem;
  }
  pressure = constrain(used / TOTAL_GB, 0, 1);

  noFill();
  stroke(0, 0, 100, 7);
  for (const p of planets) ellipse(CX, CY, p.orbit * 2, p.orbit * 2);

  drawGauge(CX, CY);
  updateGC(CX, CY);

  for (let i = blocks.length - 1; i >= 0; i--) {
    const b = blocks[i];
    b.update();
    b.show();
    if (b.t >= 1) blocks.splice(i, 1);
  }

  drawCore(CX, CY);
  for (const p of planets) p.show();

  pop();

  drawHUD();
  drawButtons();
}

function pressureHue() {
  return floor(lerp(130, 0, pow(pressure, 1.6)));
}

function drawGauge(cx, cy) {
  const gr = 425;
  noFill();
  strokeWeight(6);
  stroke(0, 0, 100, 8);
  ellipse(cx, cy, gr * 2, gr * 2);
  stroke(pressureHue(), 75, 100, 85);
  arc(cx, cy, gr * 2, gr * 2, -HALF_PI, -HALF_PI + pressure * TWO_PI);
  strokeWeight(1);
}

function drawCore(cx, cy) {
  const pulse = 26 + pressure * 40 + sin(frameCount * (0.05 + pressure * 0.15)) * 4;
  noStroke();
  for (let i = 6; i > 0; i--) {
    fill(pressureHue(), 55, 100, 5 + (6 - i) * 4);
    ellipse(cx, cy, pulse * i * 0.5, pulse * i * 0.5);
  }
  fill(pressureHue(), 20, 100);
  ellipse(cx, cy, pulse * 0.4, pulse * 0.4);
}

function triggerGC() {
  if (gcR < 0) { gcR = 0; gcPrev = 0; }
}

function updateGC(cx, cy) {
  if (gcR < 0) return;
  gcPrev = gcR;
  gcR += 6;
  noFill();
  stroke(160, 60, 100, 60 * (1 - gcR / 450));
  strokeWeight(2);
  ellipse(cx, cy, gcR * 2, gcR * 2);
  strokeWeight(1);
  for (const p of planets) {
    if (gcPrev < p.orbit && gcR >= p.orbit && p.name !== "SYSTEM") {
      p.spike *= 0.25;
      p.flash = 1;
    }
  }
  if (gcR > 450) gcR = -1;
}

// ---------- HUD (drawn in screen pixels so it stays readable) ----------
function drawHUD() {
  noStroke();
  textSize(12 * hs);
  textAlign(LEFT, TOP);
  fill(0, 0, 100, 80);
  text("MEMORY MONITOR" + (liveOK ? "" : "  (simulated)"), 20 * hs, 20 * hs);
  fill(pressureHue(), 60, 100, 90);
  text(nf(used, 1, 1) + " / " + int(TOTAL_GB) + " GB   (" + int(pressure * 100) + "%)", 20 * hs, 38 * hs);
  if (pressure > 0.85 && frameCount % 40 < 25) {
    fill(0, 80, 100);
    text("MEMORY PRESSURE", 20 * hs, 56 * hs);
  }

  rectMode(CORNER);
  for (let i = 0; i < planets.length; i++) {
    const p = planets[i];
    const y = (90 + i * 22) * hs;
    fill(p.hue, 70, 100, 90);
    ellipse(26 * hs, y + 6 * hs, 8 * hs, 8 * hs);
    fill(0, 0, 100, 70);
    textAlign(LEFT, TOP);
    text(p.name, 40 * hs, y);
    fill(0, 0, 100, 10);
    rect(130 * hs, y + 2 * hs, 90 * hs, 8 * hs);
    fill(p.hue, 70, 100, 85);
    rect(130 * hs, y + 2 * hs, constrain(p.mem / 6.0, 0, 1) * 90 * hs, 8 * hs);
    fill(0, 0, 100, 60);
    text(nf(p.mem, 1, 1) + " GB", 228 * hs, y);
  }
  rectMode(CENTER);
}

// ---------- touch-friendly buttons (replace the keyboard-only controls) ----------
function layoutButtons() {
  const gap = 8 * hs;
  const bw = min(130 * hs, (width - 24 * hs) / 3 - gap);
  const bh = 36 * hs;
  const total = bw * 3 + gap * 2;
  const x0 = (width - total) / 2;
  const y = height - 16 * hs - bh;
  const wide = bw >= 124 * hs;
  buttons = [
    { id: 'spike', x: x0, y, w: bw, h: bh, label: wide ? "SPIKE [SPACE]" : "SPIKE" },
    { id: 'leak', x: x0 + bw + gap, y, w: bw, h: bh, label: (wide ? "LEAK [L]" : "LEAK") + (leaking ? " ON" : "") },
    { id: 'gc', x: x0 + (bw + gap) * 2, y, w: bw, h: bh, label: wide ? "GC [G]" : "GC" }
  ];
}

function drawButtons() {
  layoutButtons();
  rectMode(CORNER);
  textAlign(CENTER, CENTER);
  textSize(12 * hs);
  for (const b of buttons) {
    const active = b.id === 'leak' && leaking;
    if (active) { fill(0, 80, 100, 30); stroke(0, 80, 100, 80); }
    else { fill(0, 0, 100, 8); stroke(0, 0, 100, 30); }
    strokeWeight(1);
    rect(b.x, b.y, b.w, b.h, 8 * hs);
    noStroke();
    fill(0, 0, 100, active ? 95 : 75);
    text(b.label, b.x + b.w / 2, b.y + b.h / 2);
  }
  rectMode(CENTER);
}

function doAction(id) {
  if (id === 'spike') planets[floor(random(planets.length))].spike += random(1, 2.5);
  else if (id === 'leak') leaking = !leaking;
  else if (id === 'gc') triggerGC();
}

function pressAt(px, py) {
  for (const b of buttons) {
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
      doAction(b.id);
      return;
    }
  }
}

function mousePressed() {
  if (millis() - lastTouchMs < 800) return false;   // ignore emulated mouse events after a touch
  pressAt(mouseX, mouseY);
  return false;
}

function touchStarted() {
  lastTouchMs = millis();
  for (const t of touches) pressAt(t.x, t.y);
  return false;
}

function touchEnded() {
  lastTouchMs = millis();
  return false;
}

function keyPressed() {
  if (key === ' ') { doAction('spike'); return false; }
  if (key === 'g' || key === 'G') doAction('gc');
  if (key === 'l' || key === 'L') doAction('leak');
}

// ---------- classes ----------
class Planet {
  constructor(n, o, s, h, m) {
    this.name = n;
    this.orbit = o;
    this.spd = s;
    this.hue = h;
    this.mem = m;
    this.prevMem = m;
    this.spike = 0;
    this.flash = 0;
    this.ang = random(TWO_PI);
    this.r = 8;
    this.x = CX;
    this.y = CY;
  }

  update(i) {
    this.prevMem = this.mem;
    const target = readMemoryGB(i) + this.spike;
    this.mem = lerp(this.mem, target, 0.04);
    this.spike *= 0.997;
    this.flash *= 0.94;

    this.ang += this.spd * (0.6 + this.mem * 0.1);
    this.x = CX + cos(this.ang) * this.orbit;
    this.y = CY + sin(this.ang) * this.orbit;
    this.r = 8 + sqrt(max(this.mem, 0)) * 9;

    const delta = this.mem - this.prevMem;
    if (abs(delta) > 0.002 && random(1) < constrain(abs(delta) * 60, 0, 0.8)) {
      blocks.push(new Block(this, delta > 0));
    }
  }

  show() {
    noStroke();
    for (let g = 5; g > 0; g--) {
      fill(this.hue, 70, 100, 4 + this.flash * 8);
      ellipse(this.x, this.y, this.r * 2 + g * 7, this.r * 2 + g * 7);
    }
    fill(this.hue, 60, 90);
    ellipse(this.x, this.y, this.r * 2, this.r * 2);
    fill(this.hue, 35, 100, 50);
    ellipse(this.x - this.r * 0.3, this.y - this.r * 0.3, this.r * 0.8, this.r * 0.8);

    const n = int(this.mem * 4);
    for (let k = 0; k < n; k++) {
      const a = frameCount * 0.02 * (1 + (k % 3) * 0.3) + k * TWO_PI / max(n, 1);
      const d = this.r + 9 + (k % 3) * 5;
      fill(this.hue, 40, 100, 85);
      ellipse(this.x + cos(a) * d, this.y + sin(a) * d, 3, 3);
    }

    if (this.flash > 0.05) {
      noFill();
      stroke(0, 0, 100, this.flash * 90);
      ellipse(this.x, this.y, this.r * 2 + 12, this.r * 2 + 12);
      noStroke();
      fill(0, 0, 100, this.flash * 100);
      textAlign(LEFT, CENTER);
      textSize(12);
      text("GC " + this.name, this.x + this.r + 14, this.y);
    }
  }
}

class Block {
  constructor(p, alloc) {
    this.p = p;
    this.alloc = alloc;
    this.t = 0;
    this.speed = random(0.012, 0.03);
  }

  update() { this.t += this.speed; }

  show() {
    const p = this.p;
    const e = this.t * this.t * (3 - 2 * this.t);
    const ox2 = CX + cos(p.ang) * 420, oy2 = CY + sin(p.ang) * 420;
    let x, y;
    if (this.alloc) { x = lerp(CX, p.x, e); y = lerp(CY, p.y, e); }
    else            { x = lerp(p.x, ox2, e); y = lerp(p.y, oy2, e); }
    noStroke();
    if (this.alloc) fill(p.hue, 50, 100, 90);
    else            fill(p.hue, 30, 100, 90 * (1 - this.t * this.t * (3 - 2 * this.t)));
    rect(x, y, 4, 4);
  }
}