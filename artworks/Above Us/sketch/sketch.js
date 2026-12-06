// ==========================================
// COSMIC EXPLORER JUMPER - p5.js (responsive + touch friendly)
//
// Controls:
// - Mouse left/right, drag a finger, or LEFT/RIGHT (A/D) keys: steer
// - Click, tap, UP ARROW, W or SPACE: jump & spawn a block underneath
// ==========================================

const GW = 500, GH = 800;            // game size (scaled to fit any window)

let player;
let blocks = [];
let stars = [];
let celestialBodies = [];
let landmarks = [];

let altitude = 0;

const ATMOSPHERE_ALTITUDE = 3600;
const BLACK_HOLE_ALTITUDE = 28500;

// Black hole whirlpool state
let inWhirlpool = false;
let whirlpoolAngle = 0;
let whirlpoolRadius = 0;
let flashAlpha = 0;

// Block dimensions
const BLOCK_W = 100;
const BLOCK_H = 22;

// Screen fitting + input
let sc = 1, ox = 0, oy = 0;
let steerX = GW / 2;
let lastTouchMs = -10000;

// Real distances from Earth (km) at the altitude where each thing appears.
// The game scale is squashed: low altitudes are linear, everything above the
// atmosphere is interpolated on a log scale between these markers.
const LY_KM = 9.461e12;
const DISTANCE_KEYS = [
  [0, 0], [3600, 100],                 // atmosphere boundary (Karman line)
  [4300, 408],                         // ISS
  [5100, 540],                         // Hubble
  [5900, 600],                         // Sputnik 1 (215-939 km orbit)
  [6900, 384400],                      // Moon / Apollo 11
  [7900, 1.5e6],                       // James Webb (Sun-Earth L2)
  [8800, 4.1e7],                       // Venus (closest)
  [9700, 5.5e7],                       // Mars (closest)
  [10600, 7.7e7],                      // Mercury (closest)
  [11700, 1.496e8],                    // Sun
  [12900, 7.8e8],                      // Jupiter
  [14100, 1.43e9],                     // Saturn
  [15200, 2.87e9],                     // Uranus
  [16300, 4.5e9],                      // Neptune
  [17200, 5.2e9],                      // Halley's Comet (farthest point)
  [18200, 5.9e9],                      // Pluto
  [19300, 2.5e10],                     // Voyager 1 (~167 AU)
  [20500, 80 * LY_KM],                 // Big Dipper
  [21700, 230 * LY_KM],                // Cassiopeia
  [22900, 700 * LY_KM],                // Orion constellation
  [24000, 960 * LY_KM],                // Vela Pulsar
  [25200, 1344 * LY_KM],               // Orion Nebula
  [26400, 6500 * LY_KM],               // Crab Nebula
  [27500, 25400 * LY_KM],              // Milky Way
  [28500, 26000 * LY_KM]               // Sagittarius A* (black hole)
];

function realKm(alt) {
  if (alt <= 0) return 0;
  const K = DISTANCE_KEYS;
  for (let i = 1; i < K.length; i++) {
    if (alt <= K[i][0]) {
      const t = (alt - K[i - 1][0]) / (K[i][0] - K[i - 1][0]);
      const a = K[i - 1][1], b = K[i][1];
      if (a <= 0) return lerp(a, b, t);
      return Math.exp(lerp(Math.log(a), Math.log(b), t));
    }
  }
  return K[K.length - 1][1];
}

function formatDistance(km) {
  if (km < 1000) return Math.round(km) + " km";
  if (km < 1e6) return nfc(Math.round(km)) + " km";
  if (km < 1e9) return nf(km / 1e6, 0, 1) + " million km";
  if (km < 1e12) return nf(km / 1e9, 0, 1) + " billion km";
  const ly = km / LY_KM;
  if (ly < 1) return nf(km / 1e12, 0, 1) + " trillion km";
  if (ly < 10) return nf(ly, 0, 1) + " light-years";
  return nfc(Math.round(ly)) + " light-years";
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  document.body.style.margin = '0';
  document.body.style.overflow = 'hidden';
  document.body.style.touchAction = 'none';
  const c = document.querySelector('canvas');
  if (c) {
    c.style.display = 'block';
    c.style.touchAction = 'none';
    c.setAttribute('tabindex', '0');
    c.focus();
  }

  // Prevent arrow keys and spacebar from scrolling the webpage
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault();
    }
  }, { passive: false });

  initGame();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

function initGame() {
  altitude = 0;
  inWhirlpool = false;
  steerX = GW / 2;

  player = new Player(GW / 2, GH - 100);
  blocks = [];
  stars = [];
  celestialBodies = [];
  landmarks = [];

  // Generate background stars
  for (let i = 0; i < 160; i++) {
    stars.push(new Star(random(GW), random(GH), random(1, 3.5)));
  }

  // Everything below is in order of real distance from Earth.
  // Planets, Moon and Sun (inner planets use closest approach to Earth,
  // outer planets use average distance from the Sun).
  celestialBodies.push(new SpaceBody("MOON", 6900, GW * 0.76, 68, color(215, 215, 225), false, "384,400 km"));
  celestialBodies.push(new SpaceBody("VENUS", 8800, GW * 0.26, 58, color(230, 195, 130), false, "~41 million km (closest)"));
  celestialBodies.push(new SpaceBody("MARS", 9700, GW * 0.76, 54, color(215, 95, 65), false, "~55 million km (closest)"));
  celestialBodies.push(new SpaceBody("MERCURY", 10600, GW * 0.26, 42, color(165, 160, 155), false, "~77 million km (closest)"));
  celestialBodies.push(new SpaceBody("SUN", 11700, GW * 0.72, 128, color(255, 200, 50), false, "~150 million km"));
  celestialBodies.push(new SpaceBody("JUPITER", 12900, GW * 0.26, 118, color(210, 170, 130), false, "~780 million km"));
  celestialBodies.push(new SpaceBody("SATURN", 14100, GW * 0.74, 94, color(230, 205, 150), true, "~1.4 billion km"));
  celestialBodies.push(new SpaceBody("URANUS", 15200, GW * 0.26, 72, color(150, 225, 235), false, "~2.9 billion km"));
  celestialBodies.push(new SpaceBody("NEPTUNE", 16300, GW * 0.75, 70, color(75, 120, 230), false, "~4.5 billion km"));
  celestialBodies.push(new SpaceBody("PLUTO", 18200, GW * 0.74, 50, color(195, 180, 165), false, "~5.9 billion km"));

  // Spacecraft, comets, constellations, nebulae (kind, label, distance, altitude, x)
  landmarks.push(new CosmicLandmark("ISS", "ISS SPACE STATION", "~408 km", 4300, GW - 95));
  landmarks.push(new CosmicLandmark("HUBBLE", "HUBBLE TELESCOPE", "~540 km", 5100, 85));
  landmarks.push(new CosmicLandmark("SPUTNIK", "SPUTNIK 1", "215-939 km orbit", 5900, GW - 90));
  landmarks.push(new CosmicLandmark("APOLLO", "APOLLO 11 (LUNAR LANDING)", "384,400 km", 6900, 85));
  landmarks.push(new CosmicLandmark("JWST", "JAMES WEBB TELESCOPE", "~1.5 million km (Sun-Earth L2)", 7900, GW - 95));
  landmarks.push(new CosmicLandmark("HALLEY", "HALLEY'S COMET", "~5.2 billion km at its farthest", 17200, 82));
  landmarks.push(new CosmicLandmark("VOYAGER", "VOYAGER 1", "~25 billion km (167 AU)", 19300, 82));
  landmarks.push(new CosmicLandmark("DIPPER", "BIG DIPPER", "~80 light-years", 20500, GW - 88));
  landmarks.push(new CosmicLandmark("CASS", "CASSIOPEIA", "~230 light-years", 21700, 85));
  landmarks.push(new CosmicLandmark("ORIONC", "ORION CONSTELLATION", "~700 light-years", 22900, GW - 95));
  landmarks.push(new CosmicLandmark("PULSAR", "VELA PULSAR", "~960 light-years", 24000, 88));
  landmarks.push(new CosmicLandmark("ORIONNEB", "ORION NEBULA", "~1,344 light-years", 25200, GW - 92));
  landmarks.push(new CosmicLandmark("SUPERNOVA", "CRAB NEBULA (SUPERNOVA REMNANT)", "~6,500 light-years", 26400, 90));
  landmarks.push(new CosmicLandmark("MILKYWAY", "MILKY WAY GALAXY", "~26,000 light-years to the core", 27500, GW - 98));
}

function draw() {
  sc = min(width / GW, height / GH);
  ox = (width - GW * sc) / 2;
  oy = (height - GH * sc) / 2;

  background(5, 6, 16);                       // bars around the play area

  push();
  translate(ox, oy);
  scale(sc);
  drawingContext.beginPath();
  drawingContext.rect(0, 0, GW, GH);
  drawingContext.clip();                      // keep everything inside the play area

  drawAtmosphereAndSky();

  // Side astronomical landmarks & constellations
  for (const lm of landmarks) lm.display(altitude);

  // Planets, Moon and Sun
  for (const body of celestialBodies) body.display(altitude);

  // The black hole (Sagittarius A*) at the top of the journey
  const bhScreenY = (GH * 0.42) - (BLACK_HOLE_ALTITUDE - altitude) * 0.55;
  drawBlackHole(GW / 2, bhScreenY);

  if (!inWhirlpool) {
    // keyboard steering
    if (keyIsDown(LEFT_ARROW) || keyIsDown(65)) steerX -= 9;
    if (keyIsDown(RIGHT_ARROW) || keyIsDown(68)) steerX += 9;
    steerX = constrain(steerX, 0, GW);

    player.update();

    // SMOOTH TWO-WAY CAMERA SCROLLING
    let scrollDelta = 0;

    if (player.y < GH * 0.42 && player.vy < 0) {
      scrollDelta = (GH * 0.42) - player.y;
      player.y = GH * 0.42;
    } else if (player.y > GH * 0.62 && player.vy > 0 && altitude > 0) {
      scrollDelta = (GH * 0.62) - player.y;
      if (altitude + scrollDelta < 0) {
        scrollDelta = -altitude;
      }
      player.y += scrollDelta;
    }

    if (scrollDelta !== 0) {
      altitude += scrollDelta;
      for (const b of blocks) b.y += scrollDelta;
      for (const s of stars) {
        s.y = (s.y + scrollDelta * s.parallax) % GH;
        if (s.y < 0) s.y += GH;
      }
    }

    // Trigger the whirlpool when the character gets close to the black hole
    const distToBH = dist(player.x, player.y, GW / 2, bhScreenY);
    if (altitude >= BLACK_HOLE_ALTITUDE - 250 && distToBH < 135) {
      inWhirlpool = true;
      whirlpoolRadius = max(distToBH, 85);
      whirlpoolAngle = atan2(player.y - bhScreenY, player.x - GW / 2);
    }
  } else {
    // WHIRLPOOL SPIRAL ANIMATION INTO THE BLACK HOLE CENTER
    whirlpoolAngle += 0.24;
    whirlpoolRadius = lerp(whirlpoolRadius, 0, 0.045);
    player.x = GW / 2 + cos(whirlpoolAngle) * whirlpoolRadius;
    player.y = bhScreenY + sin(whirlpoolAngle) * whirlpoolRadius;
    player.scaleFactor = constrain(whirlpoolRadius / 95.0, 0.05, 1.0);
    player.spinAngle += 0.32;

    if (whirlpoolRadius < 4.5) {
      resetToBeginning();
    }
  }

  // Update, draw, and check collisions for blocks spawned by jumping
  for (let i = blocks.length - 1; i >= 0; i--) {
    const b = blocks[i];
    b.update();
    b.display(altitude);

    if (!inWhirlpool && b.spawnTimer <= 0 && b.checkCollision(player)) {
      if (player.vy > 0 && (player.y + player.h / 2 - player.vy) <= b.y + 16) {
        player.y = b.y - player.h / 2;
        player.vy = 0;
      }
    }
  }

  // Ground floor at altitude 0
  if (altitude <= 60) {
    const groundY = GH - 40 + altitude;
    fill(76, 153, 80);
    noStroke();
    rect(0, groundY, GW, GH - groundY + 60);

    if (!inWhirlpool && player.y + player.h / 2 >= groundY) {
      player.y = groundY - player.h / 2;
      player.vy = 0;
    }
  }

  // Character (equips spacesuit automatically once above the atmosphere)
  player.display(altitude >= ATMOSPHERE_ALTITUDE);

  // White warp flash when resetting back to Earth
  if (flashAlpha > 0) {
    noStroke();
    fill(255, 255, 255, flashAlpha);
    rect(0, 0, GW, GH);
    flashAlpha -= 10;
  }

  drawHUD();

  // faint frame around the play area
  noFill();
  stroke(255, 40);
  strokeWeight(1);
  rect(0.5, 0.5, GW - 1, GH - 1);

  pop();
}

function resetToBeginning() {
  altitude = 0;
  inWhirlpool = false;
  blocks = [];
  player.x = GW / 2;
  player.y = GH - 100;
  player.vy = 0;
  player.scaleFactor = 1.0;
  player.spinAngle = 0;
  flashAlpha = 255;
}

function drawBlackHole(x, y) {
  if (y < -200 || y > GH + 200) return;

  push();
  translate(x, y);

  noFill();
  for (let i = 4; i >= 1; i--) {
    const r = 75 + i * 22 + sin(frameCount * 0.08 + i) * 4;
    stroke(150, 90, 255, 35 * (5 - i));
    strokeWeight(4);
    ellipse(0, 0, r, r);
  }

  push();
  rotate(frameCount * 0.05);
  noFill();
  stroke(255, 145, 50, 170);
  strokeWeight(7);
  ellipse(0, 0, 175, 52);
  stroke(255, 220, 130, 190);
  strokeWeight(3);
  ellipse(0, 0, 145, 38);
  pop();

  noStroke();
  fill(0);
  ellipse(0, 0, 74, 74);

  noFill();
  stroke(255, 190, 90, 220);
  strokeWeight(2.5);
  ellipse(0, 0, 76, 76);
  noStroke();

  fill(225, 195, 255);
  textAlign(CENTER, TOP);
  textSize(15);
  text("SAGITTARIUS A*", 0, 62);
  textSize(10.5);
  fill(190, 160, 235, 220);
  text("supermassive black hole \u00b7 ~26,000 light-years", 0, 81);

  pop();
}

function triggerJumpWithBlock() {
  if (inWhirlpool) return;
  player.jump();
  const x = constrain(player.x - BLOCK_W / 2, 10, GW - BLOCK_W - 10);
  const y = constrain(player.y + player.h / 2 + 6, 10, GH - BLOCK_H - 10);
  blocks.push(new Block(x, y, BLOCK_W, BLOCK_H));
}

function drawAtmosphereAndSky() {
  const lowSky = color(135, 206, 250);
  const highSky = color(65, 125, 205);
  const upperAtmo = color(22, 24, 68);
  const deepSpace = color(5, 6, 16);

  let bg;
  let starAlpha = 0;

  if (altitude < 1200) {
    const t = constrain(altitude / 1200.0, 0, 1);
    bg = lerpColor(lowSky, highSky, t);
  } else if (altitude < 2400) {
    const t = (altitude - 1200) / 1200.0;
    bg = lerpColor(highSky, upperAtmo, t);
    starAlpha = lerp(0, 120, t);
  } else if (altitude < ATMOSPHERE_ALTITUDE) {
    const t = (altitude - 2400) / (ATMOSPHERE_ALTITUDE - 2400);
    bg = lerpColor(upperAtmo, deepSpace, t);
    starAlpha = lerp(120, 255, t);
  } else {
    bg = deepSpace;
    starAlpha = 255;
  }

  noStroke();
  fill(bg);
  rect(0, 0, GW, GH);

  if (starAlpha > 0) {
    for (const s of stars) s.display(starAlpha);
  }

  if (altitude < 1400) {
    const birdScreenY = map(altitude, 0, 1150, 220, GH + 150);
    drawBirds(birdScreenY);
  }

  if (altitude > 650 && altitude < 2500) {
    const planeScreenY = map(altitude, 850, 2150, -100, GH + 100);
    drawAirplane(planeScreenY);
  }

  if (altitude < 2800) {
    const cloudAlpha = map(constrain(altitude, 1800, 2800), 1800, 2800, 210, 0);
    noStroke();
    fill(255, cloudAlpha * 0.55);
    for (let i = 0; i < 6; i++) {
      const cx = ((i * 145) + frameCount * 0.3) % (GW + 180) - 90;
      let cy = ((i * 175) + altitude * 0.45) % (GH + 120);
      if (cy < 0) cy += GH + 120;
      cy -= 60;
      ellipse(cx, cy, 130, 46);
      ellipse(cx + 32, cy - 12, 85, 42);
      ellipse(cx - 32, cy - 8, 75, 36);
    }
  }

  if (altitude > 2300 && altitude < 3800) {
    const atmoY = map(altitude, 2300, ATMOSPHERE_ALTITUDE, -120, GH + 200);
    noFill();
    stroke(90, 175, 255, 95);
    strokeWeight(28);
    arc(GW / 2, atmoY + 450, 1100, 900, PI + 0.15, TWO_PI - 0.15);
    stroke(170, 225, 255, 130);
    strokeWeight(6);
    arc(GW / 2, atmoY + 450, 1100, 900, PI + 0.15, TWO_PI - 0.15);
    noStroke();

    fill(180, 225, 255, 190);
    textAlign(CENTER, CENTER);
    textSize(13);
    text("ATMOSPHERE BOUNDARY (~100 km)", GW / 2, atmoY - 15);
  }
}

function drawBirds(baseY) {
  stroke(45, 55, 75);
  strokeWeight(2.2);
  noFill();
  for (let i = 0; i < 5; i++) {
    const bx = ((i * 95) + frameCount * 1.4) % (GW + 80) - 40;
    const by = baseY + sin(i * 1.7) * 55;
    const flap = sin(frameCount * 0.22 + i) * 6;
    beginShape();
    vertex(bx - 10, by - flap);
    vertex(bx, by);
    vertex(bx + 10, by - flap);
    endShape();
  }
  noStroke();
}

function drawAirplane(y) {
  const px = (frameCount * 2.2) % (GW + 240) - 120;
  push();
  translate(px, y);
  noStroke();
  fill(255, 255, 255, 90);
  rect(-140, -2, 115, 4, 2);
  fill(245, 248, 255);
  ellipse(0, 0, 74, 16);
  triangle(-32, -2, -38, -16, -20, -2);
  fill(200, 215, 235);
  triangle(-4, 2, 10, 2, -12, 16);
  fill(70, 120, 180);
  arc(24, -1, 16, 10, -PI * 0.45, 0);
  pop();
}

function drawHUD() {
  let zone = "SKY (BIRDS & CLOUDS)";
  if (inWhirlpool) zone = "BLACK HOLE WHIRLPOOL!";
  else if (altitude >= 23500) zone = "DEEP SPACE (NEBULAE & GALAXY)";
  else if (altitude >= 19000) zone = "INTERSTELLAR SPACE";
  else if (altitude >= 12300) zone = "OUTER SOLAR SYSTEM";
  else if (altitude >= 8300) zone = "INNER SOLAR SYSTEM";
  else if (altitude >= 6400) zone = "EARTH-MOON SPACE";
  else if (altitude >= ATMOSPHERE_ALTITUDE) zone = "LOW EARTH ORBIT (SPACESUIT ON)";
  else if (altitude >= 2400) zone = "UPPER ATMOSPHERE";
  else if (altitude >= 1200) zone = "HIGH SKY (AIRPLANES)";

  fill(255);
  noStroke();
  textAlign(LEFT, TOP);
  textSize(16);
  text("DISTANCE: " + formatDistance(realKm(altitude)), 18, 18);

  textSize(12);
  fill(255, 220);
  text(zone, 18, 40);

  textAlign(RIGHT, TOP);
  fill(255, 210);
  textSize(12);
  text("Click / Tap / UP: Jump + Block", GW - 18, 18);
  text("Mouse / Drag / \u2190 \u2192 : Steer", GW - 18, 35);
}

// ==========================================
// INPUT CONTROLS (mouse, touch and keyboard)
// ==========================================
function mouseMoved() {
  if (millis() - lastTouchMs < 800) return;
  steerX = (mouseX - ox) / sc;
}

function mouseDragged() {
  if (millis() - lastTouchMs < 800) return;
  steerX = (mouseX - ox) / sc;
}

function mousePressed() {
  if (millis() - lastTouchMs < 800) return false;    // ignore emulated mouse events after a touch
  steerX = (mouseX - ox) / sc;
  triggerJumpWithBlock();
  return false;
}

function touchStarted() {
  lastTouchMs = millis();
  if (touches.length > 0) steerX = (touches[0].x - ox) / sc;
  triggerJumpWithBlock();                             // every tap jumps
  return false;
}

function touchMoved() {
  lastTouchMs = millis();
  if (touches.length > 0) steerX = (touches[0].x - ox) / sc;   // drag to steer
  return false;
}

function touchEnded() {
  lastTouchMs = millis();
  return false;
}

function keyPressed() {
  if (keyCode === UP_ARROW || keyCode === 87 || key === ' ') {
    triggerJumpWithBlock();
    return false;
  }
}

// ==========================================
// CLASSES
// ==========================================
class CosmicLandmark {
  constructor(kind, label, distLabel, targetAlt, x) {
    this.kind = kind;
    this.label = label;
    this.distLabel = distLabel;
    this.targetAlt = targetAlt;
    this.x = x;
  }

  display(currentAlt) {
    const screenY = (GH * 0.42) - (this.targetAlt - currentAlt) * 0.55;
    if (screenY < -180 || screenY > GH + 180) return;

    push();
    translate(this.x, screenY);
    const k = this.kind;

    if (k === "SPUTNIK") {
      stroke(195, 210, 230);
      strokeWeight(1.8);
      line(-6, -4, -34, -22);
      line(-8, 2, -38, -6);
      line(-6, 6, -34, 14);
      line(-4, 8, -26, 26);
      noStroke();
      fill(215, 225, 240);
      ellipse(0, 0, 22, 22);
      fill(255, 255, 255, 160);
      ellipse(-4, -4, 6, 6);
      this.drawLabel(28);

    } else if (k === "ISS") {
      noStroke();
      rectMode(CENTER);
      fill(190, 195, 205);
      rect(0, 0, 86, 4);
      fill(50, 110, 195);
      rect(-30, -14, 14, 22, 1);
      rect(-30, 14, 14, 22, 1);
      rect(30, -14, 14, 22, 1);
      rect(30, 14, 14, 22, 1);
      fill(235, 240, 245);
      rect(0, 0, 12, 26, 3);
      rect(0, 0, 24, 10, 3);
      rectMode(CORNER);
      this.drawLabel(32);

    } else if (k === "APOLLO") {
      noStroke();
      fill(230, 185, 65);
      rectMode(CENTER);
      rect(0, 8, 28, 12, 2);
      stroke(200, 200, 210);
      strokeWeight(2);
      line(-12, 14, -20, 24);
      line(12, 14, 20, 24);
      line(0, 14, 0, 24);
      noStroke();
      fill(220, 225, 235);
      ellipse(0, -4, 22, 18);
      fill(40, 50, 70);
      rect(-4, -5, 6, 4);
      rect(4, -5, 6, 4);
      rectMode(CORNER);
      this.drawLabel(32);

    } else if (k === "HUBBLE") {
      push();
      rotate(-0.35);
      noStroke();
      fill(55, 115, 200);
      rectMode(CENTER);
      rect(-26, 0, 24, 10, 1);
      rect(26, 0, 24, 10, 1);
      fill(210, 215, 225);
      rect(0, 0, 16, 36, 3);
      fill(140, 150, 165);
      rect(0, -14, 16, 6);
      rectMode(CORNER);
      pop();
      this.drawLabel(32);

    } else if (k === "JWST") {
      noStroke();
      fill(195, 205, 220, 210);
      quad(-28, 14, 28, 14, 20, 22, -20, 22);
      fill(165, 175, 195, 190);
      quad(-24, 18, 24, 18, 16, 25, -16, 25);
      fill(255, 200, 45);
      beginShape();
      for (let i = 0; i < 6; i++) {
        const a = i * TWO_PI / 6.0;
        vertex(cos(a) * 18, sin(a) * 18 - 4);
      }
      endShape(CLOSE);
      stroke(60, 65, 75);
      strokeWeight(1.5);
      line(-12, -12, 0, -4);
      line(12, -12, 0, -4);
      line(0, 12, 0, -4);
      noStroke();
      this.drawLabel(32);

    } else if (k === "VOYAGER") {
      noStroke();
      fill(240, 245, 250);
      ellipse(0, 0, 26, 26);
      fill(80, 90, 110);
      ellipse(0, 0, 8, 8);
      stroke(200, 210, 220);
      strokeWeight(2);
      line(10, -8, 38, -26);
      line(-10, 10, -28, 26);
      noStroke();
      fill(255, 215, 70);
      ellipse(-6, 6, 7, 7);
      this.drawLabel(32);

    } else if (k === "HALLEY") {
      push();
      rotate(0.45);
      noStroke();
      fill(130, 210, 255, 65);
      triangle(0, -9, 0, 9, -75, -14);
      fill(180, 235, 255, 110);
      triangle(0, -5, 0, 5, -50, 6);
      fill(230, 250, 255);
      ellipse(0, 0, 16, 16);
      pop();
      this.drawLabel(26);

    } else if (k === "DIPPER") {
      const pts = [[-34, -12], [-16, -8], [-2, -2], [10, 6], [12, 22], [32, 20], [34, 4]];
      this.drawConstellation(pts);
      this.drawLabel(34);

    } else if (k === "ORIONC") {
      const pts = [[-18, -28], [16, -24], [-6, -2], [0, 0], [6, 2], [-16, 26], [18, 24]];
      this.drawConstellation(pts);
      this.drawLabel(38);

    } else if (k === "CASS") {
      const pts = [[-32, -12], [-16, 12], [0, -4], [16, 14], [32, -10]];
      this.drawConstellation(pts);
      this.drawLabel(28);

    } else if (k === "ORIONNEB") {
      noStroke();
      fill(190, 75, 180, 55);
      ellipse(0, 0, 85, 55);
      fill(90, 160, 255, 65);
      ellipse(10, -6, 65, 45);
      fill(255, 150, 210, 90);
      ellipse(-6, 4, 40, 28);
      this.drawLabel(34);

    } else if (k === "SUPERNOVA") {
      noFill();
      stroke(255, 110, 70, 110);
      strokeWeight(5);
      ellipse(0, 0, 72, 66);
      stroke(90, 210, 255, 120);
      strokeWeight(3);
      ellipse(0, 0, 54, 50);
      noStroke();
      fill(255, 245, 210, 200);
      ellipse(0, 0, 14, 14);
      this.drawLabel(40);

    } else if (k === "PULSAR") {
      push();
      rotate(frameCount * 0.09);
      noStroke();
      fill(120, 220, 255, 70);
      triangle(0, 0, -10, -52, 10, -52);
      triangle(0, 0, -10, 52, 10, 52);
      fill(220, 250, 255);
      ellipse(0, 0, 14, 14);
      pop();
      this.drawLabel(58);

    } else if (k === "MILKYWAY") {
      push();
      rotate(-0.4 + sin(frameCount * 0.02) * 0.05);
      noStroke();
      fill(150, 175, 255, 45);
      ellipse(0, 0, 125, 42);
      fill(210, 195, 255, 80);
      ellipse(0, 0, 85, 26);
      fill(255, 245, 210, 180);
      ellipse(0, 0, 32, 14);
      pop();
      this.drawLabel(52);
    }

    pop();
  }

  drawConstellation(pts) {
    stroke(140, 200, 255, 130);
    strokeWeight(1.4);
    for (let i = 0; i < pts.length - 1; i++) {
      line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    }
    noStroke();
    fill(220, 245, 255);
    for (const p of pts) {
      ellipse(p[0], p[1], 5, 5);
    }
  }

  drawLabel(yOffset) {
    noStroke();
    textAlign(CENTER, TOP);
    fill(190, 220, 255, 210);
    textSize(10.5);
    text(this.label, 0, yOffset);
    fill(150, 190, 235, 175);
    textSize(9);
    text(this.distLabel, 0, yOffset + 14);
  }
}

class SpaceBody {
  constructor(name, targetAlt, x, diameter, c, hasRings, distLabel) {
    this.name = name;
    this.targetAlt = targetAlt;
    this.x = x;
    this.diameter = diameter;
    this.c = c;
    this.hasRings = hasRings;
    this.distLabel = distLabel;
  }

  display(currentAlt) {
    const screenY = (GH * 0.42) - (this.targetAlt - currentAlt) * 0.55;
    if (screenY > -200 && screenY < GH + 200) {
      const d = this.diameter;
      push();
      translate(this.x, screenY);

      if (this.name === "SUN") {
        noStroke();
        fill(255, 190, 40, 45);
        ellipse(0, 0, d + 55, d + 55);
        fill(255, 210, 80, 75);
        ellipse(0, 0, d + 28, d + 28);
      }

      noStroke();
      fill(this.c);
      ellipse(0, 0, d, d);

      if (this.name !== "SUN") {
        fill(0, 55);
        arc(0, 0, d, d, -HALF_PI, HALF_PI);
      }

      if (this.name === "MOON") {
        fill(180, 180, 192);
        ellipse(-14, -10, 14, 14);
        ellipse(12, 12, 18, 18);
        ellipse(-6, 18, 10, 10);
      }

      if (this.name === "JUPITER") {
        fill(175, 125, 90, 160);
        rectMode(CENTER);
        rect(0, -18, d * 0.92, 10, 5);
        rect(0, 14, d * 0.94, 12, 5);
        rectMode(CORNER);
      }

      if (this.hasRings) {
        noFill();
        stroke(240, 220, 175, 190);
        strokeWeight(7);
        arc(0, 0, d * 1.9, d * 0.48, -0.15, PI + 0.15);
        stroke(210, 185, 140, 130);
        strokeWeight(4);
        arc(0, 0, d * 2.2, d * 0.56, -0.15, PI + 0.15);
        noStroke();
      }

      noStroke();
      fill(255, 245, 215);
      textAlign(CENTER, TOP);
      textSize(14);
      text(this.name, 0, d / 2 + 10);
      fill(220, 215, 195, 190);
      textSize(9.5);
      text(this.distLabel, 0, d / 2 + 28);
      pop();
    }
  }
}

class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.w = 28;
    this.h = 44;
    this.vy = 0;
    this.gravity = 0.45;
    this.jumpForce = -13.5;
    this.scaleFactor = 1.0;
    this.spinAngle = 0;
  }

  jump() {
    this.vy = this.jumpForce;
  }

  update() {
    this.x = lerp(this.x, constrain(steerX, this.w / 2, GW - this.w / 2), 0.18);
    this.vy += this.gravity;
    this.vy = constrain(this.vy, -20, 16);
    this.y += this.vy;
  }

  display(inSpaceSuit) {
    push();
    translate(this.x, this.y);
    scale(this.scaleFactor);
    rotate(this.spinAngle);

    if (inSpaceSuit) {
      noStroke();
      rectMode(CENTER);
      fill(195, 205, 220);
      rect(0, 3, 26, 20, 4);
      fill(248, 250, 255);
      rect(0, 4, 20, 23, 6);
      fill(70, 130, 210);
      rect(0, 2, 10, 7, 2);
      fill(255, 90, 80);
      ellipse(-2, 2, 2.5, 2.5);

      stroke(245, 248, 255);
      strokeWeight(5);
      if (this.vy < 0) {
        line(-10, -2, -17, -14);
        line(10, -2, 17, -14);
      } else {
        line(-10, -2, -16, 8);
        line(10, -2, 16, 8);
      }
      stroke(235, 240, 250);
      strokeWeight(5);
      line(-5, 15, -7, 23);
      line(5, 15, 7, 23);

      noStroke();
      fill(130, 140, 160);
      rect(-7, 24, 7, 4, 2);
      rect(7, 24, 7, 4, 2);

      fill(250, 252, 255);
      ellipse(0, -13, 24, 24);
      fill(65, 165, 235);
      ellipse(0, -13, 17, 14);
      fill(255, 255, 255, 170);
      ellipse(-4, -15, 5, 3);
      rectMode(CORNER);
    } else {
      noStroke();
      fill(255, 210, 65);
      rectMode(CENTER);
      rect(0, 4, 18, 22, 5);
      fill(255, 235, 205);
      ellipse(0, -13, 18, 18);

      stroke(255, 210, 65);
      strokeWeight(4);
      if (this.vy < 0) {
        line(-9, -2, -16, -14);
        line(9, -2, 16, -14);
      } else {
        line(-9, -2, -15, 8);
        line(9, -2, 15, 8);
      }
      stroke(60, 80, 130);
      line(-5, 15, -7, 24);
      line(5, 15, 7, 24);
      rectMode(CORNER);
    }
    pop();
  }
}

class Block {
  constructor(x, y, w, h) {
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.emergeScale = 0.25;
    this.spawnTimer = 8;
  }

  update() {
    if (this.spawnTimer > 0) this.spawnTimer--;
    if (this.emergeScale < 1.0) {
      this.emergeScale = lerp(this.emergeScale, 1.0, 0.35);
      if (1.0 - this.emergeScale < 0.02) this.emergeScale = 1.0;
    }
  }

  getBlockColor(alt) {
    if (alt < 2400) {
      return color(245, 248, 255);
    } else if (alt < ATMOSPHERE_ALTITUDE) {
      return color(140, 175, 220);
    } else {
      return color(135, 130, 155);
    }
  }

  display(alt) {
    push();
    translate(this.x + this.w / 2, this.y + this.h / 2);
    scale(this.emergeScale);

    noStroke();
    fill(this.getBlockColor(alt));
    rectMode(CENTER);
    rect(0, 0, this.w, this.h, 6);

    stroke(255, 255, 255, 110);
    strokeWeight(1.5);
    noFill();
    rect(0, 0, this.w - 4, this.h - 4, 4);
    rectMode(CORNER);
    pop();
  }

  checkCollision(p) {
    const pLeft = p.x - p.w / 2;
    const pRight = p.x + p.w / 2;
    const pTop = p.y - p.h / 2;
    const pBottom = p.y + p.h / 2;
    return (pRight > this.x && pLeft < this.x + this.w && pBottom > this.y && pTop < this.y + this.h);
  }
}

class Star {
  constructor(x, y, size) {
    this.x = x;
    this.y = y;
    this.size = size;
    this.parallax = map(size, 1, 3.5, 0.05, 0.25);
  }

  display(maxAlpha) {
    const twinkle = map(sin(frameCount * 0.08 + this.x), -1, 1, 0.4, 1.0);
    noStroke();
    fill(255, 255, 245, maxAlpha * twinkle);
    ellipse(this.x, this.y, this.size, this.size);
  }
}