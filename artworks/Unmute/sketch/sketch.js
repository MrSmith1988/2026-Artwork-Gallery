// "silence doesn't save you" - p5.js version
// No p5.sound needed: the mic is read with the browser's Web Audio API.
// Click / tap / press a key once to enable the microphone (browsers require a user gesture).
// The microphone only works on https:// or http://localhost (not file://).

// Logical "stage" size. Everything is drawn in these coordinates
// and scaled to fit the window, so it works on any screen size.
const W = 760;
const H = 520;

// Tweak this if the mic feels too quiet or too sensitive
const SENSITIVITY = 1.0;

let audioCtx, analyser, timeData, freqData;
let level = 0;
const bands = 32;
let spectrum = [];
let micStarted = false;
let micError = false;

const numCams = 14;
let cx = [], cy = [], overload = [];

const numNpcs = 18;
let npcX = [], npcDir = [], npcAwake = [];

let px = 380, py = 390;
let suppression = 50;

function setup() {
  createCanvas(windowWidth, windowHeight);
  noSmooth();
  textFont("Courier");
  textSize(12);

  for (let i = 0; i < numCams; i++) {
    cx[i] = 65 + (i % 7) * 105;
    cy[i] = i < 7 ? 145 : 295;
    overload[i] = 0;
  }
  for (let i = 0; i < numNpcs; i++) {
    npcX[i] = random(W);
    npcDir[i] = random(1) < 0.5 ? 0.9 : -0.9;
    npcAwake[i] = 0;
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

function startMic() {
  if (micStarted) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      micError = true;
      return;
    }
    audioCtx = new AC();
    audioCtx.resume();
    navigator.mediaDevices.getUserMedia({ audio: true })
      .then((stream) => {
        const src = audioCtx.createMediaStreamSource(stream);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 2048;
        analyser.smoothingTimeConstant = 0.8;
        src.connect(analyser);
        timeData = new Uint8Array(analyser.fftSize);
        freqData = new Uint8Array(analyser.frequencyBinCount);
        micStarted = true;
      })
      .catch(() => { micError = true; });
  } catch (e) {
    micError = true;
  }
}

function readAudio() {
  // Volume (RMS of the waveform)
  analyser.getByteTimeDomainData(timeData);
  let sum = 0;
  for (let i = 0; i < timeData.length; i++) {
    const v = (timeData[i] - 128) / 128;
    sum += v * v;
  }
  const rms = Math.sqrt(sum / timeData.length);
  level = lerp(level, rms, 0.5);

  // 32 log-spaced bands from the spectrum
  analyser.getByteFrequencyData(freqData);
  const out = [];
  for (let b = 0; b < bands; b++) {
    const lo = Math.floor(Math.pow(256, b / bands));
    const hi = max(lo + 1, Math.floor(Math.pow(256, (b + 1) / bands)));
    let t = 0;
    for (let k = lo; k < hi; k++) t += freqData[k];
    out.push(t / (hi - lo));
  }
  return out;
}

function mousePressed() { startMic(); }
function touchStarted() { startMic(); return false; }
function keyPressed() { startMic(); }

function draw() {
  // Fill the whole window, then fit the stage inside it
  background(8, 10, 16);
  const s = min(width / W, height / H);
  push();
  translate((width - W * s) / 2, (height - H * s) / 2);
  scale(s);

  // Clip to the stage so nothing spills into the letterbox bars
  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.rect(0, 0, W, H);
  drawingContext.clip();

  drawScene();

  drawingContext.restore();
  pop();
}

function drawScene() {
  background(14, 17, 28);
  noStroke();

  let vol = 0;
  if (micStarted) {
    spectrum = readAudio();
    vol = level * SENSITIVITY;
  } else {
    spectrum = new Array(bands).fill(0);
  }

  // Spectrum bars
  for (let i = 0; i < bands; i++) {
    const v = (spectrum[i] || 0) / 255;
    const barH = min(v * v * 300, 260);
    fill(80, 255, 210, 45);
    rect(i * (W / bands), H - 65 - barH, W / bands - 2, barH);
  }

  // Buildings
  for (let i = 0; i < 9; i++) {
    fill(24, 29, 46);
    rect(i * 88, 105 + (i % 3) * 32, 78, 350);
    fill(255, 215, 110, 28);
    for (let wy = 135; wy < 430; wy += 28) {
      if ((i + wy) % 3 !== 0) rect(i * 88 + 16, wy, 12, 16);
      if ((i + wy) % 2 === 0) rect(i * 88 + 48, wy, 12, 16);
    }
  }

  // Ground
  fill(10, 12, 20);
  rect(0, 455, W, 65);

  const speaking = vol > 0.08;

  if (speaking) {
    suppression = constrain(suppression - vol * 6.5, 0, 100);
    px = lerp(px, 380 + sin(frameCount * 0.12) * 180, 0.05);
    py = lerp(py, 360 - vol * 240, 0.1);
  } else {
    suppression = constrain(suppression + 0.35, 0, 100);
    px = lerp(px, 380, 0.03);
    py = lerp(py, 415, 0.03);
  }

  // Shockwave ring
  if (vol > 0.12) {
    noFill();
    stroke(80, 255, 210, 180);
    strokeWeight(4);
    const ring = map(vol, 0.12, 0.5, 40, 520);
    rect(px - ring / 2, py - ring / 2, ring, ring);
    noStroke();
  }

  // NPCs
  for (let i = 0; i < numNpcs; i++) {
    npcX[i] += npcDir[i];
    if (npcX[i] < -20) npcX[i] = W + 20;
    if (npcX[i] > W + 20) npcX[i] = -20;

    if (speaking && dist(npcX[i], 440, px, py) < vol * 900) {
      npcAwake[i] = 180;
    }
    if (npcAwake[i] > 0) npcAwake[i]--;

    const nx = int(npcX[i] / 4) * 4;
    fill(npcAwake[i] > 0 ? color(255, 215, 70) : color(90, 100, 120));
    rect(nx - 4, 434, 8, 8);
    rect(nx - 6, 442, 12, 10);
    rect(nx - 4, 452, 4, 6);
    rect(nx + 2, 452, 4, 6);
    if (npcAwake[i] > 0) {
      rect(nx + 6, 426, 2, 16);
      fill(255, 75, 95);
      rect(nx + 2, 418, 12, 8);
    }
  }

  // Cameras
  for (let i = 0; i < numCams; i++) {
    const d = dist(px, py, cx[i], cy[i]);
    if (vol > 0.14 && d < vol * 1100) {
      overload[i] = 120;
    }
    if (overload[i] > 0) overload[i]--;

    const ang = atan2(py - cy[i], px - cx[i]);
    if (overload[i] === 0) {
      fill(255, 50, 75, 38);
      beginShape();
      vertex(cx[i], cy[i]);
      vertex(cx[i] + cos(ang - 0.16) * 340, cy[i] + sin(ang - 0.16) * 340);
      vertex(cx[i] + cos(ang + 0.16) * 340, cy[i] + sin(ang + 0.16) * 340);
      endShape(CLOSE);
    }

    push();
    translate(cx[i], cy[i]);
    rotate(overload[i] > 0 ? random(-PI, PI) : ang);
    fill(overload[i] > 0 ? 70 : 210);
    rect(-10, -6, 22, 12);
    fill(overload[i] > 0 ? 40 : 255, 40, 60);
    rect(10, -4, 4, 8);
    pop();
  }

  // Player
  const ix = int(px / 4) * 4;
  const iy = int(py / 4) * 4;
  fill(80, 255, 210);
  rect(ix - 6, iy - 12, 12, 12);
  rect(ix - 8, iy, 16, 14);
  rect(ix - 6, iy + 14, 4, 8);
  rect(ix + 2, iy + 14, 4, 8);

  // HUD
  fill(10, 12, 20, 235);
  rect(0, 0, W, 54);
  fill(190, 200, 220);
  textAlign(LEFT, BASELINE);
  text("silence doesn't save you", 16, 38);

  fill(40);
  rect(575, 10, 165, 12);
  fill(suppression > 70 ? color(255, 45, 65) : color(80, 255, 210));
  rect(575, 10, map(suppression, 0, 100, 0, 165), 12);
  fill(255);
  text("control " + int(suppression) + "%", 575, 38);

  // Mic prompt
  if (!micStarted) {
    fill(10, 12, 20, 200);
    rect(0, 54, W, H - 54);
    fill(80, 255, 210);
    textAlign(CENTER, CENTER);
    textSize(16);
    text(micError ? "microphone blocked - allow access and reload"
                  : "click or tap to enable microphone", W / 2, H / 2);
    textSize(12);
    textAlign(LEFT, BASELINE);
  }
}