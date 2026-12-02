// Live Sydney Trains + Metro map - p5.js version (written for p5 1.x)
//
// NOTE: this calls the Transport for NSW API straight from the browser.
// If the browser blocks it (CORS error), set PROXY_URL below to a small proxy
// that forwards requests and adds CORS headers (e.g. "https://my-proxy.example/?url=").

// Don't publish this file with a real key in it - anyone can read client-side JS.
const API_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiI0UDdKbk5OeE5nR0luNmExSU9jOUFacXFFLWNUS0xIbGREWlo4cFBNTHBVIiwiaWF0IjoxNzk1NDgwNTEwfQ.n6z5nXREB_c4lWaH-Vf2t31GlK2x6859hXYZzCxbRow";
const PROXY_URL = "";

const SYDNEY_TRAINS_URL = "https://api.transport.nsw.gov.au/v2/gtfs/vehiclepos/sydneytrains?debug=true";
const METRO_URL = "https://api.transport.nsw.gov.au/v2/gtfs/vehiclepos/metro?debug=true";

// Logical stage size. Everything is drawn in these coordinates and scaled to
// fit the window, so the sketch works on any screen size.
const W = 900;
const H = 700;

const refreshMs = 1000;
let lastFetch = -refreshMs;
let loading = false;
let status = "Fetching live data...";

const vehicles = new Map();
const majorStations = [];

// Stage-space mouse position (updated each frame)
let mx = -1000, my = -1000;

// Greater Sydney bounds
const minLat = -34.20, maxLat = -33.55;
const minLon = 150.65, maxLon = 151.38;

// 30 coastal points north-to-south: Barrenjoey Head to Garie Beach (lat, lon)
const sydneyCoast = [
  [-33.5801, 151.3298], [-33.6033, 151.3246], [-33.6068, 151.3346],
  [-33.6356, 151.3324], [-33.6465, 151.3268], [-33.6548, 151.3235],
  [-33.6657, 151.3211], [-33.6776, 151.3125], [-33.6938, 151.3090],
  [-33.7115, 151.3032], [-33.7336, 151.3016], [-33.7423, 151.3175],
  [-33.7538, 151.2982], [-33.7705, 151.2952], [-33.7814, 151.2907],
  [-33.7946, 151.2882], [-33.8007, 151.2974], [-33.8266, 151.3005],
  [-33.8339, 151.2811], [-33.8908, 151.2815], [-33.8997, 151.2706],
  [-33.9036, 151.2683], [-33.9204, 151.2584], [-33.9496, 151.2571],
  [-33.9678, 151.2614], [-33.9985, 151.2485], [-34.0175, 151.2305],
  [-34.0485, 151.1585], [-34.1381, 151.1167], [-34.1705, 151.0695]
];

function setupStations() {
  const list = [
    ["Central", -33.8832, 151.2070],
    ["Bondi Jct", -33.8914, 151.2564],
    ["Chatswood", -33.7969, 151.1832],
    ["Tallawong", -33.6908, 150.9056],
    ["Epping", -33.7725, 151.0819],
    ["Hornsby", -33.7025, 151.0989],
    ["Strathfield", -33.8711, 151.0942],
    ["Parramatta", -33.8175, 151.0042],
    ["Penrith", -33.7511, 150.6942],
    ["Liverpool", -33.9200, 150.9256],
    ["Sydenham", -33.9147, 151.1678],
    ["Hurstville", -33.9639, 151.1028],
    ["Sutherland", -34.0317, 151.0569],
    ["Bankstown", -33.9178, 151.0347],
    ["Richmond", -33.5978, 150.7525],
    ["Blacktown", -33.7686, 150.9081]
  ];
  for (const [name, lat, lon] of list) majorStations.push({ name, lat, lon });
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  setupStations();
  loadFeed();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

function draw() {
  background(10, 12, 16);

  // Fit the stage inside the window
  const s = min(width / W, height / H);
  const ox = (width - W * s) / 2;
  const oy = (height - H * s) / 2;
  mx = (mouseX - ox) / s;
  my = (mouseY - oy) / s;

  push();
  translate(ox, oy);
  scale(s);
  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.rect(0, 0, W, H);
  drawingContext.clip();

  drawScene();

  drawingContext.restore();
  pop();
}

function drawScene() {
  background(18, 22, 28);
  drawSydneyMapOverlay();

  if (millis() - lastFetch > refreshMs && !loading) {
    lastFetch = millis();
    loadFeed();
  }

  let hovered = null;
  let hoveredX = 0, hoveredY = 0;
  let bestDist = 14.0;

  for (const t of vehicles.values()) {
    t.updateHeading();
    const x = lonToX(t.lon);
    const y = latToY(t.lat);
    const d = dist(mx, my, x, y);
    if (d < bestDist) {
      bestDist = d;
      hovered = t;
      hoveredX = x;
      hoveredY = y;
    }
  }

  const activeLine = hovered ? hovered.lineName : null;

  for (const t of vehicles.values()) drawSingleVehicle(t, false);

  // When hovering a line, darken everything and show that line's trains, stations and legend
  if (activeLine !== null) {
    noStroke();
    fill(12, 16, 22, 225);
    rectMode(CORNER);
    rect(0, 0, W, H);

    for (const t of vehicles.values()) {
      if (t.lineName === activeLine) drawSingleVehicle(t, true);
    }
    drawStationLabels();
    drawLegend();
  }

  if (hovered) drawVehicleHoverTooltip(hovered, hoveredX, hoveredY);

  fill(240);
  noStroke();
  textSize(14);
  textAlign(LEFT, BASELINE);
  text(status, 20, 30);
}

function drawSingleVehicle(t, withShadow) {
  const x = lonToX(t.lon);
  const y = latToY(t.lat);

  if (withShadow) {
    noStroke();
    fill(0, 0, 0, 120);
    if (t.mode === "METRO") {
      rectMode(CENTER);
      square(x + 2, y + 2.5, 14);
    } else {
      drawPointedCircleShape(x + 2, y + 2.5, 11, t.heading);
    }
  }

  applyOccupancyFill(t.occ);
  noStroke();
  if (t.mode === "METRO") {
    rectMode(CENTER);
    square(x, y, 11);
  } else {
    drawPointedCircleShape(x, y, 9, t.heading);
  }
  rectMode(CORNER);
}

function drawVehicleHoverTooltip(t, vx, vy) {
  const lineText = "Line: " + t.lineName;
  const occText = formatOccupancyShort(t.occ);

  textSize(11);
  const w1 = textWidth(lineText);
  const w2 = textWidth(occText);
  const boxW = max(w1, w2) + 20;
  const boxH = 40;

  let bx = mx + 14;
  let by = my - boxH - 8;
  if (bx + boxW > W - 54) bx = mx - boxW - 14;
  if (by < 54) by = my + 14;

  const outlineCol = t.mode === "METRO" ? color(22, 131, 136) : color(236, 102, 6);

  noStroke();
  fill(255, 255, 255, 55);
  ellipse(vx, vy, 22, 22);

  rectMode(CORNER);
  fill(15, 19, 25, 240);
  stroke(outlineCol);
  strokeWeight(1.5);
  rect(bx, by, boxW, boxH, 4);

  noStroke();
  fill(235, 242, 250);
  textSize(11);
  text(lineText, bx + 10, by + 16);

  fill(175, 190, 210);
  textSize(10);
  text(occText, bx + 10, by + 31);
}

function formatOccupancyShort(occ) {
  if (!occ || occ.length === 0) return "Unknown";
  if (occ.startsWith("PCT_")) return occ.substring(4) + "%";
  return occ.replace(/_/g, " ");
}

function applyOccupancyFill(occ) {
  if (occ.includes("MANY_SEATS") || occ.includes("EMPTY")) {
    fill(89, 118, 65);
  } else if (occ.includes("FEW_SEATS")) {
    fill(188, 128, 52);
  } else if (occ.includes("STANDING") || occ.includes("FULL") || occ.includes("NOT_ACCEPTING")) {
    fill(144, 50, 61);
  } else if (occ.startsWith("PCT_")) {
    const pct = parseInt(occ.substring(4), 10);
    if (pct < 40) fill(89, 118, 65);
    else if (pct < 75) fill(188, 128, 52);
    else fill(144, 50, 61);
  } else {
    fill(193, 169, 133);
  }
}

function drawLegend() {
  const lw = 196;
  const lh = 150;
  const lx = W - 50 - lw - 16;
  const ly = H - 50 - lh - 16;

  rectMode(CORNER);
  fill(20, 25, 32, 225);
  stroke(50, 62, 78);
  strokeWeight(1.2);
  rect(lx, ly, lw, lh, 4);

  noStroke();
  fill(225, 234, 246);
  textSize(11);
  text("LEGEND", lx + 12, ly + 18);

  fill(193, 169, 133);
  drawPointedCircleShape(lx + 18, ly + 34, 8, 0);
  textSize(10);
  fill(210, 220, 234);
  text("Sydney Train", lx + 32, ly + 38);

  fill(193, 169, 133);
  rectMode(CENTER);
  square(lx + 18, ly + 52, 10);
  rectMode(CORNER);
  fill(210, 220, 234);
  text("Sydney Metro", lx + 32, ly + 56);

  stroke(42, 52, 66);
  strokeWeight(1);
  line(lx + 12, ly + 66, lx + lw - 12, ly + 66);

  const labels = ["Many seats / Empty", "Few seats", "Standing / Full", "Unknown / Unreported"];
  const colors = [
    color(89, 118, 65),
    color(188, 128, 52),
    color(144, 50, 61),
    color(193, 169, 133)
  ];

  noStroke();
  for (let i = 0; i < labels.length; i++) {
    const rowY = ly + 81 + i * 16;
    fill(colors[i]);
    ellipse(lx + 18, rowY - 3, 9, 9);
    fill(210, 220, 234);
    text(labels[i], lx + 32, rowY);
  }
}

// Subtle circular silhouette with a gentle directional tip along +X.
// Uses the canvas API directly so it works on any p5 version.
function drawPointedCircleShape(cx, cy, radius, angle) {
  const r = radius * 0.88;
  const noseTipX = radius * 1.16;
  const shoulderX = r * 0.68;
  const shoulderY = r * 0.72;

  push();
  translate(cx, cy);
  rotate(angle);
  const ctx = drawingContext;
  ctx.beginPath();
  ctx.moveTo(noseTipX, 0);
  ctx.bezierCurveTo(noseTipX * 0.88, -shoulderY * 0.45, shoulderX, -shoulderY, 0, -r);
  ctx.bezierCurveTo(-r * 0.55, -r, -r, -r * 0.55, -r, 0);
  ctx.bezierCurveTo(-r, r * 0.55, -r * 0.55, r, 0, r);
  ctx.bezierCurveTo(shoulderX, shoulderY, noseTipX * 0.88, shoulderY * 0.45, noseTipX, 0);
  ctx.closePath();
  ctx.fill();
  pop();
}

function lonToX(lon) {
  return map(lon, minLon, maxLon, 50, W - 50);
}

function latToY(lat) {
  return map(lat, maxLat, minLat, 50, H - 50);
}

function drawPolyline(pts, col, weight) {
  noFill();
  stroke(col);
  strokeWeight(weight);
  beginShape();
  for (const p of pts) vertex(lonToX(p[1]), latToY(p[0]));
  endShape();
}

function drawSydneyMapOverlay() {
  noFill();
  stroke(50, 62, 78);
  strokeWeight(1.5);
  rectMode(CORNER);
  rect(50, 50, W - 100, H - 100);

  stroke(32, 39, 50);
  strokeWeight(1);
  for (let lon = 150.70; lon <= 151.35; lon += 0.10) {
    const gx = lonToX(lon);
    line(gx, 50, gx, H - 50);
  }
  for (let lat = -34.10; lat <= -33.60; lat += 0.10) {
    const gy = latToY(lat);
    line(50, gy, W - 50, gy);
  }

  drawPolyline(sydneyCoast, color(80, 110, 145), 2.2);
}

function drawStationLabels() {
  for (const s of majorStations) drawStationMarker(s.name, s.lat, s.lon);
}

function drawOutlinedText(txt, tx, ty) {
  fill(10, 12, 16);
  text(txt, tx - 1, ty);
  text(txt, tx + 1, ty);
  text(txt, tx, ty - 1);
  text(txt, tx, ty + 1);
  fill(225, 234, 246);
  text(txt, tx, ty);
}

function drawStationMarker(label, lat, lon) {
  const sx = lonToX(lon);
  const sy = latToY(lat);
  fill(210, 222, 238);
  noStroke();
  ellipse(sx, sy, 4, 4);
  textSize(10);
  drawOutlinedText(label, sx + 6, sy + 3);
}

// ---------- Data loading ----------

async function loadFeed() {
  if (loading) return;
  loading = true;
  lastFetch = millis();
  try {
    const latest = new Map();
    const [trainCount, metroCount] = await Promise.all([
      fetchOneEndpoint(SYDNEY_TRAINS_URL, "TRAIN", latest),
      fetchOneEndpoint(METRO_URL, "METRO", latest)
    ]);

    for (const [key, incoming] of latest) {
      const existing = vehicles.get(key);
      if (existing) {
        existing.updatePosition(incoming.lat, incoming.lon, incoming.occ, incoming.lineName);
      } else {
        vehicles.set(key, incoming);
      }
    }
    for (const key of [...vehicles.keys()]) {
      if (!latest.has(key)) vehicles.delete(key);
    }

    status = "Trains: " + trainCount + " | Metro: " + metroCount;
  } catch (e) {
    status = "Error: " + e.message;
  } finally {
    loading = false;
  }
}

async function fetchOneEndpoint(endpointUrl, mode, outMap) {
  const res = await fetch(PROXY_URL + endpointUrl, {
    headers: { Authorization: "apikey " + API_KEY }
  });
  if (!res.ok) throw new Error("HTTP " + res.status + " on " + mode);
  const text = await res.text();
  return parseDebugText(text, mode, outMap);
}

function normalizeSydneyLineCode(rawCode) {
  if (!rawCode) return "";
  let c = rawCode.trim().toUpperCase();
  const u = c.indexOf("_");
  if (u > 0) c = c.substring(0, u);

  if (c === "WST") return "T1";
  if (c === "NORTH" || c === "NS") return "T1";
  if (c === "INNER" || c === "IWL") return "T2";
  if (c === "BANK" || c === "BNK") return "T3";
  if (c === "EAST" || c === "ILLAW" || c === "ES") return "T4";
  if (c === "CUMB") return "T5";
  if (c === "AIR" || c === "AP") return "T8";
  if (c === "NSN" || c === "NEWC") return "T9";
  if (c === "SMNW") return "M1";
  return c;
}

function formatLineLabel(rawRouteId, mode) {
  if (rawRouteId && rawRouteId.trim().length > 0) {
    return normalizeSydneyLineCode(rawRouteId);
  }
  return mode === "METRO" ? "Sydney Metro" : "Sydney Trains";
}

function parseDebugText(txt, mode, outMap) {
  let count = 0;
  const blocks = txt.split(/\bentity\s*\{/);

  const idPat = /id\s*:\s*"([^"]+)"/;
  const latPat = /latitude\s*:\s*(-?\d+\.\d+)/;
  const lonPat = /longitude\s*:\s*(-?\d+\.\d+)/;
  const occPat = /occupancy_status\s*:\s*([A-Z_]+)/;
  const routePat = /route_id\s*:\s*"([^"]+)"/;

  for (let i = 1; i < blocks.length; i++) {
    const block = blocks[i];
    const mLat = block.match(latPat);
    const mLon = block.match(lonPat);
    if (mLat && mLon) {
      const lat = parseFloat(mLat[1]);
      const lon = parseFloat(mLon[1]);

      const mId = block.match(idPat);
      const rawId = mId ? mId[1] : mode + "_entity_" + i;
      const key = mode + "_" + rawId;

      const mOcc = block.match(occPat);
      const occ = mOcc ? mOcc[1] : "UNKNOWN";

      const mRoute = block.match(routePat);
      const lineName = formatLineLabel(mRoute ? mRoute[1] : "", mode);

      outMap.set(key, new TrainPoint(lat, lon, occ, mode, lineName));
      count++;
    }
  }
  return count;
}

// ---------- Vehicle ----------

class TrainPoint {
  constructor(lat, lon, occ, mode, lineName) {
    this.lat = lat;
    this.lon = lon;
    this.occ = occ;
    this.mode = mode;
    this.lineName = lineName;
    this.heading = 0;
    this.targetHeading = 0;
  }

  updatePosition(newLat, newLon, newOcc, newLineName) {
    const dx = lonToX(newLon) - lonToX(this.lon);
    const dy = latToY(newLat) - latToY(this.lat);
    const distPx = mag(dx, dy);

    if (distPx > 0.6 && distPx < 150) {
      this.targetHeading = atan2(dy, dx);
    }

    this.lat = newLat;
    this.lon = newLon;
    this.occ = newOcc;
    if (newLineName && newLineName.length > 0) this.lineName = newLineName;
  }

  updateHeading() {
    const diff = atan2(sin(this.targetHeading - this.heading), cos(this.targetHeading - this.heading));
    this.heading += diff * 0.15;
  }
}