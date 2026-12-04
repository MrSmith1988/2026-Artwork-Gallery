// High-Speed Bioluminescent Vortex Nebula - p5.js version
// Controls:
//   Move / hold mouse (or drag a finger) : whip particles into a fast spiral vortex
//   V, A, R   : pointer force (vortex, attract, repel)
//   P         : switch colour palette
//   C         : clear the canvas
//   S         : save a PNG snapshot
// On touch screens the buttons along the top replace the keys.
//
// The nebula fills the whole window; the number of particles follows the window area.

const BASE_PARTICLES = 3200;       // for a 1000x700 window
let numParticles = BASE_PARTICLES;
let particles = [];

let forceMode = "vortex";
let paletteIndex = 0;
const noiseScale = 0.0045;
let zOff = 0;

// each colour as [r, g, b]
const palettes = [
  [[56, 242, 210], [59, 130, 246], [168, 85, 247], [244, 114, 182]],   // Cyber Biolume
  [[253, 224, 71], [251, 146, 60], [239, 68, 68], [236, 72, 153]],     // Solar Flare
  [[34, 211, 238], [14, 165, 233], [37, 99, 235], [16, 185, 129]],     // Deep Ocean
  [[163, 230, 53], [45, 212, 191], [129, 140, 248], [244, 63, 94]]     // Iridescent Neon
];

// pointer (mouse, or the first finger)
let ptrX = 0, ptrY = 0, ptrActive = false, ptrPressed = false;
let usingTouch = false;
let isTouchDevice = false;
let photoCount = 0;

function setup() {
  pixelDensity(Math.min(2, window.devicePixelRatio || 1));
  const cnv = createCanvas(windowWidth, windowHeight);
  cnv.style("touch-action", "none"); // no page scrolling / zooming while swirling
  frameRate(60);                     // the motion is tuned for 60 frames per second
  background(5, 7, 14);

  isTouchDevice = ("ontouchstart" in window) || (navigator.maxTouchPoints > 0);
  if (isTouchDevice) buildToolbar();

  initParticles();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  background(5, 7, 14);
  initParticles();
}

function initParticles() {
  numParticles = Math.round(constrain(BASE_PARTICLES * (width * height) / (1000 * 700), 1500, 6000));
  particles = [];
  for (let i = 0; i < numParticles; i++) {
    particles.push(new Particle(true));
  }
}

function updatePointer() {
  if (touches.length > 0) {
    ptrX = touches[0].x;
    ptrY = touches[0].y;
    ptrActive = true;
    ptrPressed = true;
  } else if (!usingTouch) {
    ptrX = mouseX;
    ptrY = mouseY;
    ptrActive = mouseX > 0 && mouseY > 0;
    ptrPressed = mouseIsPressed;
  } else {
    ptrActive = false;
    ptrPressed = false;
  }
}

function draw() {
  updatePointer();

  // Subtle fade trail so fast swirls stay crisp
  blendMode(BLEND);
  noStroke();
  fill(5, 7, 14, 28);
  rect(0, 0, width, height);

  // Bright additive glow
  blendMode(ADD);
  strokeWeight(2.0);

  for (let i = 0; i < particles.length; i++) {
    particles[i].update();
    particles[i].display();
  }

  blendMode(BLEND);
  zOff += 0.012;
}

class Particle {
  constructor(randomLife) {
    this.respawn(randomLife);
  }

  respawn(randomLife) {
    this.x = random(width);
    this.y = random(height);
    this.vx = 0;
    this.vy = 0;
    this.maxLife = random(70, 180);
    this.life = randomLife ? random(this.maxLife) : 0;
    this.cIdx = Math.floor(random(4));
  }

  update() {
    this.life += 1;
    if (this.life >= this.maxLife || this.x < -30 || this.x > width + 30 ||
        this.y < -30 || this.y > height + 30) {
      this.respawn(false);
    }

    // Curl-like flow from 3D Perlin noise
    const eps = 0.015;
    const nx = this.x * noiseScale;
    const ny = this.y * noiseScale;
    const dPsiDy = (noise(nx, ny + eps, zOff) - noise(nx, ny - eps, zOff)) / (2 * eps);
    const dPsiDx = (noise(nx + eps, ny, zOff) - noise(nx - eps, ny, zOff)) / (2 * eps);

    let fx = dPsiDy * 0.28;
    let fy = -dPsiDx * 0.28;

    // High-power pointer swirl / vortex interaction
    if (ptrActive) {
      const dx = ptrX - this.x;
      const dy = ptrY - this.y;
      const distSq = dx * dx + dy * dy;
      const radius = Math.min(width, height) * 0.38;

      if (distSq < radius * radius && distSq > 4) {
        const d = Math.sqrt(distSq);
        const falloff = 1.0 - (d / radius);
        const ux = dx / d;
        const uy = dy / d;
        const strength = ptrPressed ? 2.4 : 1.15;

        if (forceMode === "attract") {
          fx += ux * falloff * strength;
          fy += uy * falloff * strength;
        } else if (forceMode === "repel") {
          fx -= ux * falloff * strength * 1.3;
          fy -= uy * falloff * strength * 1.3;
        } else {
          // Vortex: tangential whirlpool + slight inward pull
          fx += (-uy * 1.35 + ux * 0.35) * falloff * strength;
          fy += (ux * 1.35 + uy * 0.35) * falloff * strength;
        }
      }
    }

    this.vx = (this.vx + fx) * 0.90;
    this.vy = (this.vy + fy) * 0.90;
  }

  display() {
    const nextX = this.x + this.vx;
    const nextY = this.y + this.vy;

    const env = Math.sin(Math.PI * (this.life / this.maxLife));
    const alpha = constrain(env * 210, 0, 240);
    const c = palettes[paletteIndex][this.cIdx];
    stroke(c[0], c[1], c[2], alpha);

    line(this.x, this.y, nextX, nextY);

    this.x = nextX;
    this.y = nextY;
  }
}

// ---------- actions (keys and buttons share these) ----------

function setForce(mode) {
  forceMode = mode;
}

function nextPalette() {
  paletteIndex = (paletteIndex + 1) % palettes.length;
}

function clearCanvas() {
  blendMode(BLEND);
  background(5, 7, 14);
}

function savePng() {
  saveCanvas("nebula-" + nf(photoCount++, 4), "png");
}

function keyPressed() {
  if (key === "v" || key === "V") setForce("vortex");
  else if (key === "a" || key === "A") setForce("attract");
  else if (key === "r" || key === "R") setForce("repel");
  else if (key === "p" || key === "P") nextPalette();
  else if (key === "c" || key === "C") clearCanvas();
  else if (key === "s" || key === "S") savePng();
}

// ---------- touch ----------

// Defining the mouse handler also stops p5 from calling the touch functions for mouse clicks.
function mousePressed() {
  window.focus();
}

function mouseMoved() {
  if (usingTouch && touches.length === 0) usingTouch = false; // a real mouse takes over again
}

function touchStarted(e) {
  if (e && e.type && e.type.indexOf("touch") !== 0) return;
  usingTouch = true;
  return false; // stops page scrolling and the browser's delayed "fake" mouse events
}

function touchMoved() {
  return false;
}

function touchEnded() {
  return false;
}

// A row of buttons along the top, only on touch devices
function buildToolbar() {
  const bar = document.createElement("div");
  bar.style.cssText = "position:fixed;top:8px;left:0;right:0;display:flex;flex-wrap:wrap;justify-content:center;" +
                      "gap:6px;padding:0 8px;z-index:6;font-family:Arial,Helvetica,sans-serif;";
  // taps on the buttons must not reach the sketch
  bar.addEventListener("mousedown", (e) => e.stopPropagation());
  bar.addEventListener("touchstart", (e) => e.stopPropagation(), { passive: true });

  const items = [
    ["Vortex", () => setForce("vortex")],
    ["Attract", () => setForce("attract")],
    ["Repel", () => setForce("repel")],
    ["Colours", nextPalette],
    ["Clear", clearCanvas],
    ["Save", savePng]
  ];
  for (const it of items) {
    const b = document.createElement("button");
    b.textContent = it[0];
    b.style.cssText = "min-width:58px;height:38px;border-radius:8px;border:1px solid rgba(255,255,255,0.35);" +
                      "background:rgba(10,14,28,0.6);color:rgba(255,255,255,0.85);font-size:13px;";
    b.addEventListener("click", it[1]);
    bar.appendChild(b);
  }
  document.body.appendChild(bar);
}