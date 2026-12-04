// Veer Galrani, Google AI was used in the making of this project
//
// Name of project: The alive system
// Description: Watch an alive system pave its way into a unique artwork.
//
// p5.js (WEBGL) version.
//
// Mouse / keyboard
//   click                 ignite a new sculpture
//   WASD                  move the camera       arrow keys  tilt / turn the sculpture
//   SPACE                 supernova (costs 15 energy)
//   M                     symmetry 1x -> 3x -> 6x
//   R                     rest / resume
//   1  paint mode (background-coloured brush)   2  accent-coloured brush   3  back to the walk
//   P                     save a PNG
// Touch
//   tap                   ignite a new sculpture
//   drag one finger       turn the sculpture    drag two fingers  move the camera
//   buttons along the top replace the keys (Blast, Symm, Rest, Paint, Ink, Run, Save)
//
// The picture fills the whole window and re-fits when the window is resized.

// Keeps the frame rate smooth: when there are more nodes than this, the oldest ones fade out.
// (Raise it on a fast computer for a denser sculpture.)
const MAX_NODES = 1500;

const STEP_MS = 1000 / 60; // the simulation always runs at 60 steps per second

let spheres = [];

let x = 0, y = 0, z = 0;
let noiseOffX = 0, noiseOffY = 1000, noiseOffZ = 2000;

let rotX = 0, rotY = 0;
let camX = 0, camY = 0;

let keyHeld = {};
let moving = false;
let editMode = false;

let energy = 100.0;
const maxEnergy = 100.0;
let isBurnout = false;
let isResting = false;

let symmetry = 1;
let pulseEnergy = 0;
let camShake = 0;
let lastExplosionTime = 0;
const explosionInterval = 6000;

let bgHue, bgSat, bgBri;
let baseHue;
let brushHue, brushSat, brushBri;

// timing
let acc = 0;
let simFrame = 0;
let simTime = 0;

// layout (updated every frame)
let S = 1;          // scene scale: 1 at 1920x1080
let nodeScale = 1;  // makes the spheres a little bigger on small screens

// pointer / touch
let ptrX = 0, ptrY = 0, ptrDown = false;
let usingTouch = false;
let isTouchDevice = false;
let gActive = false, gStartT = 0, gMove = 0, gMax = 0, gLastX = 0, gLastY = 0;

// HUD (plain HTML on top of the canvas, so the text stays crisp at any size)
let hudText, hudBarFill;
let hudLastUpdate = 0;
let photoCount = 0;

function setup() {
  pixelDensity(Math.min(2, window.devicePixelRatio || 1));
  const cnv = createCanvas(windowWidth, windowHeight, WEBGL);
  cnv.style("display", "block");
  cnv.style("touch-action", "none"); // no page scrolling / zooming while turning the sculpture
  colorMode(HSB, 360, 100, 100, 100);
  generatePalette();
  lastExplosionTime = simTime;

  isTouchDevice = ("ontouchstart" in window) || (navigator.maxTouchPoints > 0);
  buildHud();
  if (isTouchDevice) buildToolbar();

  window.addEventListener("blur", () => { keyHeld = {}; });
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

function draw() {
  S = Math.max(0.2, Math.min(width / 1420, height / 1080));
  nodeScale = Math.max(1, 0.45 / S);
  updatePointer();

  // fixed-step simulation, one render per frame
  acc += Math.min(deltaTime, 100);
  let n = 0;
  while (acc >= STEP_MS && n < 4) {
    step();
    acc -= STEP_MS;
    n++;
  }
  if (n === 4) acc = 0;

  render();
  updateHud();
}

// ================================================================ simulation

function step() {
  simFrame++;
  simTime += STEP_MS;

  updateCamera();
  updateEnergySystem();

  pulseEnergy = lerp(pulseEnergy, 0, 0.06);
  camShake = lerp(camShake, 0, 0.12);

  if (moving && !editMode && !isResting && simTime - lastExplosionTime > explosionInterval) {
    triggerSupernova();
  }

  if (!isBurnout && !isResting) {
    if (editMode) {
      if (ptrDown && energy > 0.5) {
        const mx = (ptrX - width / 2 - camX) / S;
        const my = (ptrY - height / 2 - camY) / S;
        const brushRadius = map(sin(simFrame * 0.15), -1, 1, 12, 28);
        addSymmetricNodes(mx, my, 0, brushHue, brushSat, brushBri, brushRadius, false);
        energy -= 0.25 * symmetry;
      }
    } else if (moving) {
      const speedMult = 1.0 + pulseEnergy * 1.5;
      const vx = map(noise(noiseOffX), 0, 1, -20, 20) * speedMult;
      const vy = map(noise(noiseOffY), 0, 1, -20, 20) * speedMult;
      const vz = map(noise(noiseOffZ), 0, 1, -20, 20) * speedMult;

      x = constrain(x + vx, -550, 550);
      y = constrain(y + vy, -420, 420);
      z = constrain(z + vz, -550, 550);

      noiseOffX += 0.028;
      noiseOffY += 0.028;
      noiseOffZ += 0.028;

      const dynamicRadius = map(sin(simFrame * 0.1), -1, 1, 8, 26);
      const currentHue = (baseHue + sin(simFrame * 0.025) * 50 + 360) % 360;

      const isCore = (spheres.length % 18 === 0);
      const sat = isCore ? 20 : 85;
      const bri = 100;

      addSymmetricNodes(x, y, z, currentHue, sat, bri, dynamicRadius, isCore);

      const cost = 0.04 * Math.pow(symmetry, 1.45);
      energy -= cost;
    }
  }

  for (let i = 0; i < spheres.length; i++) spheres[i].update();

  if (spheres.length > MAX_NODES) spheres.splice(0, spheres.length - MAX_NODES);
}

function triggerSupernova() {
  lastExplosionTime = simTime;
  pulseEnergy = 2.2;
  camShake = 22.0; // Impactful screen shake!

  // Blast every sphere outward from the center of the sculpture
  for (const s of spheres) s.explode();
}

function updateEnergySystem() {
  energy = constrain(energy, 0, maxEnergy);

  if (energy <= 0 && !isBurnout) {
    isBurnout = true;
    moving = false;
    symmetry = 1;
    triggerSupernova(); // Final dramatic shatter when hitting burnout
  }

  if (isBurnout) {
    energy += 0.18;
    if (energy >= 60) {
      isBurnout = false;
    }
  } else if (isResting || (!moving && !editMode)) {
    energy += 0.35;
  }
}

function addSymmetricNodes(nx, ny, nz, h, s, b, r, isCore) {
  for (let i = 0; i < symmetry; i++) {
    const angle = TWO_PI / symmetry * i;
    const rx = nx * cos(angle) - nz * sin(angle);
    const rz = nx * sin(angle) + nz * cos(angle);
    const shiftedHue = (h + (360.0 / symmetry) * i) % 360;
    spheres.push(new SphereNode(rx, ny, rz, shiftedHue, s, b, r, isCore));
  }
}

function generatePalette() {
  baseHue = random(360);
  bgHue = (baseHue + 210) % 360;
  bgSat = 32;
  bgBri = 10;

  brushHue = bgHue;
  brushSat = bgSat;
  brushBri = bgBri;
}

function updateCamera() {
  const moveSpeed = 12;
  const rotSpeed = 0.03;

  if (moving && !editMode && !isResting) {
    rotY += 0.005 + (pulseEnergy * 0.025);
  } else if (isBurnout) {
    rotY += 0.001;
  }

  if (keyHeld[87]) camY += moveSpeed; // W
  if (keyHeld[83]) camY -= moveSpeed; // S
  if (keyHeld[65]) camX += moveSpeed; // A
  if (keyHeld[68]) camX -= moveSpeed; // D

  if (keyHeld[LEFT_ARROW]) rotY -= rotSpeed;
  if (keyHeld[RIGHT_ARROW]) rotY += rotSpeed;
  if (keyHeld[UP_ARROW]) rotX += rotSpeed;
  if (keyHeld[DOWN_ARROW]) rotX -= rotSpeed;
}

// ================================================================ drawing

function render() {
  const currentBgSat = isBurnout ? 5 : bgSat;
  const currentBgBri = isBurnout ? 6 : bgBri;
  background(bgHue, currentBgSat, currentBgBri);

  setupStudioLighting();

  push();
  const shakeX = random(-camShake, camShake);
  const shakeY = random(-camShake, camShake);
  translate(camX + shakeX, camY + shakeY, 0); // WEBGL's origin is already the screen centre
  scale(S, S, S);
  rotateX(rotX);
  rotateY(rotY);

  if (!isBurnout) drawFilaments();

  noStroke();
  for (let i = 0; i < spheres.length; i++) spheres[i].display();
  pop();
}

// Thin lines between neighbouring nodes. They are drawn in a few batches
// (grouped by colour) instead of one draw call per line, which keeps it fast.
function drawFilaments() {
  const filamentAlpha = map(energy, 0, 100, 5, 55);
  const maxLen = 75 + pulseEnergy * 250;
  const bins = new Map();

  for (let i = symmetry; i < spheres.length; i++) {
    const prev = spheres[i - symmetry];
    const curr = spheres[i];
    const d = Math.hypot(prev.sx - curr.sx, prev.sy - curr.sy, prev.sz - curr.sz);
    if (d < maxLen) {
      const key = Math.floor(curr.h / 30) * 2 + (curr.s < 40 ? 1 : 0);
      let arr = bins.get(key);
      if (!arr) {
        arr = [];
        bins.set(key, arr);
      }
      arr.push(prev.sx, prev.sy, prev.sz, curr.sx, curr.sy, curr.sz);
    }
  }

  noFill();
  strokeWeight(1.8 + pulseEnergy * 1.5);
  for (const [key, arr] of bins) {
    const hue = (Math.floor(key / 2) * 30 + 15) % 360;
    const sat = (key % 2 === 1) ? 20 * 0.7 : 85 * 0.7;
    stroke(hue, sat, 100, filamentAlpha);
    beginShape(LINES);
    for (let k = 0; k < arr.length; k += 3) vertex(arr[k], arr[k + 1], arr[k + 2]);
    endShape();
  }
}

function setupStudioLighting() {
  const lightBri = isBurnout ? 25 : 95;
  ambientLight(bgHue, 20, isBurnout ? 15 : 30);
  directionalLight(45, 20, lightBri, -0.5, 0.8, -0.8);
  if (!isBurnout) {
    // Explosion flash brightens the point light dynamically
    pointLight((baseHue + 180) % 360, 70, Math.min(100, 90 + pulseEnergy * 40),
               -610 * S, -890 * S, 450 * S);
  }
}

// ================================================================ HUD

function hsb2css(h, s, b, a) {
  s /= 100;
  b /= 100;
  const l = b * (1 - s / 2);
  const sl = (l === 0 || l === 1) ? 0 : (b - l) / Math.min(l, 1 - l);
  return "hsla(" + h.toFixed(0) + "," + (sl * 100).toFixed(1) + "%," + (l * 100).toFixed(1) + "%," + (a / 100) + ")";
}

function buildHud() {
  const wrap = document.createElement("div");
  wrap.style.cssText = "position:fixed;left:0;right:0;bottom:30px;text-align:center;pointer-events:none;" +
                       "font-family:Arial,Helvetica,sans-serif;z-index:5;";
  hudText = document.createElement("div");
  hudText.style.cssText = "font-size:13px;margin:0 auto 12px;padding:0 12px;max-width:900px;color:rgba(255,255,255,0.7);";
  const outer = document.createElement("div");
  outer.style.cssText = "margin:0 auto;height:4px;border-radius:2px;background:rgba(255,255,255,0.15);" +
                        "width:min(340px,70vw);overflow:hidden;";
  hudBarFill = document.createElement("div");
  hudBarFill.style.cssText = "height:100%;border-radius:2px;width:0%;";
  outer.appendChild(hudBarFill);
  wrap.appendChild(hudText);
  wrap.appendChild(outer);
  document.body.appendChild(wrap);
}

function updateHud() {
  if (millis() - hudLastUpdate < 80) return; // ~12 updates a second is plenty
  hudLastUpdate = millis();

  const nextBlast = Math.max(0, (explosionInterval - (simTime - lastExplosionTime)) / 1000.0);
  let statusText = "";
  const touchMode = isTouchDevice || usingTouch;

  if (isBurnout) {
    statusText = "EXHAUSTION \u2014 Order shattered into entropy. Recovering (" + Math.floor(energy) + "%)";
  } else if (isResting) {
    statusText = "STILLNESS \u2014 Gathering energy (" + Math.floor(energy) + "%)";
  } else if (moving) {
    statusText = "Symmetry " + symmetry + "x  |  Energy: " + Math.floor(energy) + "%  |  Supernova in " +
                 nextBlast.toFixed(1) + "s" +
                 (touchMode ? "" : "  |  [SPACE] Blast Now  [M] Symmetry  [R] Rest");
  } else if (editMode) {
    statusText = "Paint mode \u2014 draw with the mouse or a finger  |  Energy: " + Math.floor(energy) + "%";
  } else {
    statusText = touchMode ? "Tap anywhere to ignite a sculpture" : "Click anywhere to ignite a sculpture";
  }
  hudText.textContent = statusText;

  hudBarFill.style.width = (100 * energy / maxEnergy).toFixed(1) + "%";
  let barCol;
  if (isBurnout) barCol = hsb2css(0, 75, 90, 85);
  else if (isResting) barCol = hsb2css(140, 60, 90, 85);
  else barCol = hsb2css(baseHue, 70, 100, 90);
  hudBarFill.style.background = barCol;
}

// ================================================================ touch toolbar

function buildToolbar() {
  const bar = document.createElement("div");
  bar.style.cssText = "position:fixed;top:8px;left:0;right:0;display:flex;flex-wrap:wrap;justify-content:center;" +
                      "gap:6px;padding:0 8px;z-index:6;font-family:Arial,Helvetica,sans-serif;";
  // taps on the buttons must not ignite a sculpture
  bar.addEventListener("mousedown", (e) => e.stopPropagation());
  bar.addEventListener("touchstart", (e) => e.stopPropagation(), { passive: true });

  const items = [
    ["Blast", doBlast],
    ["Symm", doSymmetry],
    ["Rest", doRest],
    ["Paint", () => setMode(1)],
    ["Ink", () => setMode(2)],
    ["Run", () => setMode(3)],
    ["Save", savePng]
  ];
  for (const it of items) {
    const b = document.createElement("button");
    b.textContent = it[0];
    b.style.cssText = "min-width:52px;height:38px;border-radius:8px;border:1px solid rgba(255,255,255,0.35);" +
                      "background:rgba(20,20,30,0.55);color:rgba(255,255,255,0.85);font-size:13px;";
    b.addEventListener("click", it[1]);
    bar.appendChild(b);
  }
  document.body.appendChild(bar);
}

// ================================================================ actions (keys and buttons share these)

function doBlast() {
  // Manually trigger a Supernova Explosion on demand!
  if (!isBurnout && energy >= 15) {
    triggerSupernova();
    energy -= 15;
  }
}

function doSymmetry() {
  if (!isBurnout) {
    symmetry = (symmetry === 1) ? 3 : (symmetry === 3 ? 6 : 1);
  }
}

function doRest() {
  if (!isBurnout) {
    isResting = !isResting;
    moving = !isResting;
  }
}

function setMode(m) {
  if (m === 1) {
    editMode = true;
    isResting = false;
    brushHue = bgHue; brushSat = bgSat; brushBri = bgBri;
  } else if (m === 2) {
    if (editMode) {
      brushHue = (baseHue + random(-30, 30) + 360) % 360;
      brushSat = 85; brushBri = 100;
    }
  } else if (m === 3) {
    editMode = false;
    isResting = false;
    if (!isBurnout) moving = true;
  }
}

function savePng() {
  saveCanvas("supernova-sculpture-" + nf(photoCount++, 4), "png");
}

function ignite(px, py) {
  if (editMode) return;
  spheres = [];
  generatePalette();
  noiseOffX = random(1000);
  noiseOffY = random(1000, 2000);
  noiseOffZ = random(2000, 3000);

  energy = 100.0;
  isBurnout = false;
  isResting = false;
  lastExplosionTime = simTime;

  camX = 0;
  camY = 0;
  x = (px - width / 2) / S;
  y = (py - height / 2) / S;
  z = 0;
  moving = true;
  pulseEnergy = 1.0;
}

// ================================================================ input

function updatePointer() {
  if (touches.length > 0) {
    ptrX = touches[0].x;
    ptrY = touches[0].y;
    ptrDown = touches.length === 1;
  } else if (!usingTouch) {
    ptrX = mouseX;
    ptrY = mouseY;
    ptrDown = mouseIsPressed;
  } else {
    ptrDown = false;
  }
}

function isRealTouch(e) {
  return !e || !e.type || e.type.indexOf("touch") === 0;
}

function touchCentre() {
  let cx = 0, cy = 0;
  for (let i = 0; i < touches.length; i++) {
    cx += touches[i].x;
    cy += touches[i].y;
  }
  return { x: cx / touches.length, y: cy / touches.length };
}

// Mouse. Defining this also stops p5 from calling the touch functions for mouse clicks.
function mousePressed() {
  window.focus();
  ignite(mouseX, mouseY);
}

// Touch: tap = ignite, one finger drag = turn, two fingers = move the camera.
function touchStarted(e) {
  if (!isRealTouch(e)) return;
  usingTouch = true;
  if (!gActive) {
    gActive = true;
    gStartT = millis();
    gMove = 0;
    gMax = 0;
  }
  gMax = Math.max(gMax, touches.length);
  const c = touchCentre();
  gLastX = c.x;
  gLastY = c.y;
  return false;
}

function touchMoved(e) {
  if (!isRealTouch(e) || touches.length === 0) return false;
  const c = touchCentre();
  const dx = c.x - gLastX;
  const dy = c.y - gLastY;
  gMove += Math.hypot(dx, dy);
  if (touches.length >= 2) {
    camX += dx;
    camY += dy;
  } else if (!editMode) {
    rotY += dx * 0.006;
    rotX -= dy * 0.006;
  }
  gLastX = c.x;
  gLastY = c.y;
  return false;
}

function touchEnded(e) {
  if (!isRealTouch(e)) return;
  if (touches.length === 0) {
    if (gActive && gMax === 1 && gMove < 14 && millis() - gStartT < 500) {
      ignite(gLastX, gLastY); // a short tap
    }
    gActive = false;
  } else {
    const c = touchCentre();
    gLastX = c.x;
    gLastY = c.y;
  }
  return false;
}

function keyPressed() {
  keyHeld[keyCode] = true;

  if (key === "1") {
    setMode(1);
  } else if (key === "2") {
    setMode(2);
  } else if (key === "3") {
    setMode(3);
  } else if (key === " ") {
    doBlast();
  } else if (key === "m" || key === "M") {
    doSymmetry();
  } else if (key === "r" || key === "R") {
    doRest();
  } else if (key === "p" || key === "P") {
    savePng();
  }

  // space and the arrow keys must not scroll the page
  if (key === " " || keyCode === LEFT_ARROW || keyCode === RIGHT_ARROW ||
      keyCode === UP_ARROW || keyCode === DOWN_ARROW) {
    return false;
  }
}

function keyReleased() {
  keyHeld[keyCode] = false;
}

// ================================================================ the spheres

class SphereNode {
  constructor(sx, sy, sz, h, s, b, radius, isCore) {
    this.sx = sx;
    this.sy = sy;
    this.sz = sz;
    this.homeX = sx;
    this.homeY = sy;
    this.homeZ = sz;
    this.h = h;
    this.s = s;
    this.b = b;
    this.baseRadius = radius;
    this.isCore = isCore;
    this.vel = createVector(0, 0, 0);                              // Active explosion velocity
    this.driftVel = p5.Vector.random3D().mult(random(0.4, 1.4));   // Slow burnout drift
  }

  // Blasts this sphere radially outward from the center with chaotic spin
  explode() {
    let blastDir = createVector(this.sx, this.sy, this.sz);
    if (blastDir.mag() < 1) {
      blastDir = p5.Vector.random3D();
    } else {
      blastDir.normalize();
    }
    // Add slight randomness so shards scatter organically
    blastDir.add(p5.Vector.random3D().mult(0.35)).normalize();
    this.vel = blastDir.mult(random(22, 58));
  }

  update() {
    // Apply explosion velocity and air drag
    this.sx += this.vel.x;
    this.sy += this.vel.y;
    this.sz += this.vel.z;
    this.vel.mult(0.91); // Friction slows the blast down in mid-air
    if (isBurnout) {
      this.sx += this.driftVel.x;
      this.sy += this.driftVel.y;
      this.sz += this.driftVel.z;
    } else {
      // Elastic magnetic pull snaps shards back into the sculpture after exploding
      const pullStrength = (this.vel.mag() < 4.0) ? 0.065 : 0.01;
      this.sx = lerp(this.sx, this.homeX, pullStrength);
      this.sy = lerp(this.sy, this.homeY, pullStrength);
      this.sz = lerp(this.sz, this.homeZ, pullStrength);
    }
  }

  display() {
    const speed = this.vel.mag();

    // Draw glowing comet trails when flying fast during an explosion!
    if (speed > 3) {
      stroke(this.h, this.s * 0.6, 100, Math.min(90, speed * 2.5));
      strokeWeight(map(speed, 2.5, 50, 1, this.baseRadius * 0.6));
      line(this.sx, this.sy, this.sz,
           this.sx - this.vel.x * 2.2, this.sy - this.vel.y * 2.2, this.sz - this.vel.z * 2.2);
    }

    push();
    translate(this.sx, this.sy, this.sz);
    noStroke();
    const wave = sin(simFrame * 0.15 - Math.hypot(this.sx, this.sy, this.sz) * 0.02);
    const currentRadius = this.baseRadius + (pulseEnergy * 10 * Math.max(0, wave));
    const displaySat = isBurnout ? this.s * 0.15 : map(energy, 0, 100, this.s * 0.4, this.s);
    const displayBri = isBurnout ? this.b * 0.55 : this.b;
    const scaleFactor = isBurnout ? 0.75 : 1.0;

    // material: set the special colours first and the plain colour last
    if (speed > 10 || (this.isCore && !isBurnout)) {
      // Spheres flash white-hot at the peak of an explosion
      emissiveMaterial(this.h, displaySat * 0.5, Math.min(95, 45 + speed * 2));
    } else {
      emissiveMaterial(0, 0, 0);
    }
    specularMaterial(0, 0, isBurnout ? 20 : 100);
    shininess(25.0);
    fill(this.h, displaySat, displayBri, 92);

    sphere(currentRadius * scaleFactor * nodeScale, 14, 10);
    pop();
  }
}