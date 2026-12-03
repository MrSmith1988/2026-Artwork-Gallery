// Live Sydney Trains + Metro map - p5.js version
// Mouse: hover a vehicle to highlight its line.
// Touch: tap (or drag a finger over) a vehicle to highlight its line; tap empty space to clear.
// The map fills the whole window and re-fits when the window is resized.
//
// Note: the browser must be allowed to read the worker URLs (CORS).
// If you see "Error: Failed to fetch", the worker needs to send
// an Access-Control-Allow-Origin header.

const SYDNEY_TRAINS_URL = "https://ancient-boat-f7e6.abheerpsingh18.workers.dev/sydneytrains";
const METRO_URL = "https://ancient-boat-f7e6.abheerpsingh18.workers.dev/metro";

let vehicles = new Map();
let majorStations = [];
let lastFetch = -100000;
const refreshMs = 3000;
let loading = false;
let status = "Fetching live data...";

// Greater Sydney bounds (extends to -34.20 to frame Garie Beach)
const minLat = -34.20, maxLat = -33.55;
const minLon = 150.65, maxLon = 151.38;

// Layout values, recalculated every frame from the window size
let M = 50;   // margin around the map
let u = 1;    // size scale for markers / text

// Touch state
let usingTouch = false;
let stickyKey = null;       // vehicle selected by touch (stays after the finger lifts)
let lastPtrX = 0, lastPtrY = 0;

// 30 coastal points ordered north-to-south: Barrenjoey Head to Garie Beach (lat, lon)
const sydneyCoast = [
  [-33.5801, 151.3298], // 1. Barrenjoey Head
  [-33.6033, 151.3246], // 2. Palm Beach (South)
  [-33.6068, 151.3346], // 3. Whale Beach
  [-33.6356, 151.3324], // 4. Avalon Beach
  [-33.6465, 151.3268], // 5. Bilgola Beach
  [-33.6548, 151.3235], // 6. Newport Beach
  [-33.6657, 151.3211], // 7. Bungan Head
  [-33.6776, 151.3125], // 8. Mona Vale Beach
  [-33.6938, 151.3090], // 9. Warriewood Beach
  [-33.7115, 151.3032], // 10. Narrabeen Beach (North)
  [-33.7336, 151.3016], // 11. Collaroy Beach
  [-33.7423, 151.3175], // 12. Long Reef Point
  [-33.7538, 151.2982], // 13. Dee Why Beach
  [-33.7705, 151.2952], // 14. Curl Curl Beach
  [-33.7814, 151.2907], // 15. Freshwater Beach
  [-33.7946, 151.2882], // 16. Manly Beach
  [-33.8007, 151.2974], // 17. Shelly Beach
  [-33.8266, 151.3005], // 18. North Head
  [-33.8339, 151.2811], // 19. South Head
  [-33.8908, 151.2815], // 20. Bondi Beach
  [-33.8997, 151.2706], // 21. Tamarama Beach
  [-33.9036, 151.2683], // 22. Bronte Beach
  [-33.9204, 151.2584], // 23. Coogee Beach
  [-33.9496, 151.2571], // 24. Maroubra Beach
  [-33.9678, 151.2614], // 25. Malabar Headland
  [-33.9985, 151.2485], // 26. Cape Banks
  [-34.0175, 151.2305], // 27. Cape Solander
  [-34.0485, 151.1585], // 28. Cronulla Beach
  [-34.1381, 151.1167], // 29. Wattamolla
  [-34.1705, 151.0695]  // 30. Garie Beach
];

function setupStations() {
  const add = (name, lat, lon) => majorStations.push({ name, lat, lon });
  add("Central",      -33.8832, 151.2070);
  add("Bondi Jct",    -33.8914, 151.2564);
  add("Chatswood",    -33.7969, 151.1832);
  add("Tallawong",    -33.6908, 150.9056);
  add("Epping",       -33.7725, 151.0819);
  add("Hornsby",      -33.7025, 151.0989);
  add("Strathfield",  -33.8711, 151.0942);
  add("Parramatta",   -33.8175, 151.0042);
  add("Penrith",      -33.7511, 150.6942);
  add("Liverpool",    -33.9200, 150.9256);
  add("Sydenham",     -33.9147, 151.1678);
  add("Hurstville",   -33.9639, 151.1028);
  add("Sutherland",   -34.0317, 151.0569);
  add("Bankstown",    -33.9178, 151.0347);
  add("Richmond",     -33.5978, 150.7525);
  add("Blacktown",    -33.7686, 150.9081);
}

function setup() {
  const cnv = createCanvas(windowWidth, windowHeight);
  cnv.style("touch-action", "none"); // no page scrolling / zooming while using the map
  textFont("Arial");
  setupStations();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

// Pointer = first finger, or the mouse. Returns null when a finger has been lifted.
function getPointer() {
  if (touches.length > 0) return { x: touches[0].x, y: touches[0].y };
  if (usingTouch) return null;
  return { x: mouseX, y: mouseY };
}

function draw() {
  M = constrain(min(width, height) * 0.07, 18, 50);
  u = constrain(min(width, height) / 700, 1, 1.4);

  background(18, 22, 28);
  rectMode(CORNER);
  textAlign(LEFT, BASELINE);

  drawSydneyMapOverlay();

  if (millis() - lastFetch > refreshMs) {
    lastFetch = millis();
    loadFeed();
  }

  // --- find the hovered / selected vehicle ---
  const ptr = getPointer();
  let hovered = null;
  let hoveredKey = null;

  for (const t of vehicles.values()) t.updateHeading();

  if (ptr) {
    lastPtrX = ptr.x;
    lastPtrY = ptr.y;
    let bestDist = usingTouch ? 32 * u : 14 * u;
    for (const [key, t] of vehicles) {
      const d = dist(ptr.x, ptr.y, lonToX(t.lon), latToY(t.lat));
      if (d < bestDist) {
        bestDist = d;
        hovered = t;
        hoveredKey = key;
      }
    }
    if (usingTouch) stickyKey = hoveredKey; // touching empty space clears the selection
  } else if (usingTouch && stickyKey !== null) {
    hovered = vehicles.get(stickyKey) || null; // finger lifted: keep selection
    if (!hovered) stickyKey = null;
  }

  const activeLine = hovered ? hovered.lineName : null;

  // Draw all vehicles first
  for (const t of vehicles.values()) {
    drawSingleVehicle(t, false);
  }

  // When a line is active, darken everything and show matching trains, stations and legend
  if (activeLine !== null) {
    noStroke();
    fill(12, 16, 22, 225);
    rect(0, 0, width, height);

    for (const t of vehicles.values()) {
      if (activeLine === t.lineName) {
        drawSingleVehicle(t, true);
      }
    }

    drawStationLabels();
    drawLegend();
  }

  if (hovered) {
    drawVehicleHoverTooltip(hovered, lonToX(hovered.lon), latToY(hovered.lat), ptr);
  }

  noStroke();
  fill(240);
  textSize(14);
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
      square(x + 2 * u, y + 2.5 * u, 14 * u);
      rectMode(CORNER);
    } else {
      drawPointedCircleShape(x + 2 * u, y + 2.5 * u, 11 * u, t.heading);
    }
  }

  applyOccupancyFill(t.occ);

  noStroke();
  if (t.mode === "METRO") {
    rectMode(CENTER);
    square(x, y, 11 * u);
    rectMode(CORNER);
  } else {
    drawPointedCircleShape(x, y, 9 * u, t.heading);
  }
}

function drawVehicleHoverTooltip(t, vx, vy, ptr) {
  const lineText = "Line: " + t.lineName;
  const occText = formatOccupancyShort(t.occ);

  textSize(11 * u);
  const w1 = textWidth(lineText);
  textSize(10 * u);
  const w2 = textWidth(occText);
  const boxW = max(w1, w2) + 20 * u;
  const boxH = 40 * u;

  let bx, by;
  if (usingTouch) {
    // keep the tooltip clear of the finger: centred above the train
    bx = constrain(vx - boxW / 2, 6, width - boxW - 6);
    by = vy - boxH - 22 * u;
    if (by < 6) by = vy + 22 * u;
  } else {
    const px = ptr ? ptr.x : lastPtrX;
    const py = ptr ? ptr.y : lastPtrY;
    bx = px + 14;
    by = py - boxH - 8;
    if (bx + boxW > width - M - 4) bx = px - boxW - 14;
    if (by < M + 4) by = py + 14;
  }

  const outlineCol = t.mode === "METRO" ? color(22, 131, 136) : color(236, 102, 6);

  noStroke();
  fill(255, 255, 255, 55);
  ellipse(vx, vy, 22 * u, 22 * u);

  rectMode(CORNER);
  fill(15, 19, 25, 240);
  stroke(outlineCol);
  strokeWeight(1.5);
  rect(bx, by, boxW, boxH, 4);

  noStroke();
  fill(235, 242, 250);
  textSize(11 * u);
  text(lineText, bx + 10 * u, by + 16 * u);

  fill(175, 190, 210);
  textSize(10 * u);
  text(occText, bx + 10 * u, by + 31 * u);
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
    if (pct < 40) {
      fill(89, 118, 65);
    } else if (pct < 75) {
      fill(188, 128, 52);
    } else {
      fill(144, 50, 61);
    }
  } else {
    fill(193, 169, 133);
  }
}

function drawLegend() {
  const lw = 196;
  const lh = 150;

  push();
  translate(width - M - 16, height - M - 16); // bottom-right corner of the map
  scale(u);
  const lx = -lw;
  const ly = -lh;

  rectMode(CORNER);
  fill(20, 25, 32, 225);
  stroke(50, 62, 78);
  strokeWeight(1.2);
  rect(lx, ly, lw, lh, 4);

  noStroke();
  fill(225, 234, 246);
  textSize(11);
  text("LEGEND", lx + 12, ly + 18);

  // Vehicle mode shapes
  noStroke();
  fill(193, 169, 133);
  drawPointedCircleShape(lx + 18, ly + 34, 8, 0);
  textSize(10);
  fill(210, 220, 234);
  text("Sydney Train", lx + 32, ly + 38);

  noStroke();
  fill(193, 169, 133);
  rectMode(CENTER);
  square(lx + 18, ly + 52, 10);
  rectMode(CORNER);
  fill(210, 220, 234);
  text("Sydney Metro", lx + 32, ly + 56);

  // Divider line
  stroke(42, 52, 66);
  strokeWeight(1);
  line(lx + 12, ly + 66, lx + lw - 12, ly + 66);

  // Occupancy colours
  const labels = [
    "Many seats / Empty",
    "Few seats",
    "Standing / Full",
    "Unknown / Unreported"
  ];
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
  pop();
}

// Subtle circular silhouette with a gentle directional tip along +X
function drawPointedCircleShape(cx, cy, radius, angle) {
  const r = radius * 0.88;
  const noseTipX = radius * 1.16;
  const shoulderX = r * 0.68;
  const shoulderY = r * 0.72;

  push();
  translate(cx, cy);
  rotate(angle);
  beginShape();
  vertex(noseTipX, 0);
  bezierVertex(noseTipX * 0.88, -shoulderY * 0.45, shoulderX, -shoulderY, 0, -r);
  bezierVertex(-r * 0.55, -r, -r, -r * 0.55, -r, 0);
  bezierVertex(-r, r * 0.55, -r * 0.55, r, 0, r);
  bezierVertex(shoulderX, shoulderY, noseTipX * 0.88, shoulderY * 0.45, noseTipX, 0);
  endShape(CLOSE);
  pop();
}

function lonToX(lon) {
  return map(lon, minLon, maxLon, M, width - M);
}

function latToY(lat) {
  return map(lat, maxLat, minLat, M, height - M);
}

function drawPolyline(pts, col, weight) {
  noFill();
  stroke(col);
  strokeWeight(weight);
  beginShape();
  for (let i = 0; i < pts.length; i++) {
    vertex(lonToX(pts[i][1]), latToY(pts[i][0]));
  }
  endShape();
}

function drawSydneyMapOverlay() {
  noFill();
  stroke(50, 62, 78);
  strokeWeight(1.5);
  rectMode(CORNER);
  rect(M, M, width - 2 * M, height - 2 * M);

  stroke(32, 39, 50);
  strokeWeight(1);
  for (let lon = 150.70; lon <= 151.35 + 1e-9; lon += 0.10) {
    const gx = lonToX(lon);
    line(gx, M, gx, height - M);
  }
  for (let lat = -34.10; lat <= -33.60 + 1e-9; lat += 0.10) {
    const gy = latToY(lat);
    line(M, gy, width - M, gy);
  }

  drawPolyline(sydneyCoast, color(80, 110, 145), 2.2);
}

function drawStationLabels() {
  for (const s of majorStations) {
    drawStationMarker(s.name, s.lat, s.lon);
  }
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
  ellipse(sx, sy, 4 * u, 4 * u);
  textSize(10 * u);
  drawOutlinedText(label, sx + 6 * u, sy + 3 * u);
}

// ---------- Data loading ----------

async function loadFeed() {
  if (loading) return; // don't overlap requests
  loading = true;
  try {
    const latest = new Map();
    const results = await Promise.allSettled([
      fetchOneEndpoint(SYDNEY_TRAINS_URL, "TRAIN", latest),
      fetchOneEndpoint(METRO_URL, "METRO", latest)
    ]);

    const okModes = new Set();
    if (results[0].status === "fulfilled") okModes.add("TRAIN");
    if (results[1].status === "fulfilled") okModes.add("METRO");

    for (const [key, incoming] of latest) {
      if (vehicles.has(key)) {
        const existing = vehicles.get(key);
        existing.updatePosition(incoming.lat, incoming.lon, incoming.occ, incoming.lineName);
      } else {
        vehicles.set(key, incoming);
      }
    }

    // Remove vehicles that disappeared (only for feeds that loaded successfully)
    for (const [key, t] of vehicles) {
      if (okModes.has(t.mode) && !latest.has(key)) {
        vehicles.delete(key);
      }
    }

    const failed = results.find((r) => r.status === "rejected");
    if (failed) {
      status = "Error: " + failed.reason.message;
    } else {
      status = "Trains: " + results[0].value + " | Metro: " + results[1].value;
    }
  } catch (e) {
    status = "Error: " + e.message;
  } finally {
    loading = false;
  }
}

async function fetchOneEndpoint(endpointUrl, mode, outMap) {
  const resp = await fetch(endpointUrl);
  if (!resp.ok) {
    throw new Error("HTTP " + resp.status + " on " + mode);
  }
  const body = await resp.text();
  return parseDebugText(body, mode, outMap);
}

function normalizeSydneyLineCode(rawCode, mode) {
  if (rawCode == null) return "";
  let c = rawCode.trim().toUpperCase();
  const underscoreIdx = c.indexOf("_");
  if (underscoreIdx > 0) {
    c = c.substring(0, underscoreIdx);
  }

  // Map WST (and related Western/Sydney line codes) to standard T-line codes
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
  if (rawRouteId != null && rawRouteId.trim().length > 0) {
    return normalizeSydneyLineCode(rawRouteId, mode);
  }
  return mode === "METRO" ? "Sydney Metro" : "Sydney Trains";
}

function parseDebugText(body, mode, outMap) {
  let count = 0;
  const blocks = body.split(/\bentity\s*\{/);

  const idPat = /id\s*:\s*"([^"]+)"/;
  const latPat = /latitude\s*:\s*(-?\d+\.\d+)/;
  const lonPat = /longitude\s*:\s*(-?\d+\.\d+)/;
  const occPat = /occupancy_status\s*:\s*([A-Z_]+)/;
  const routePat = /route_id\s*:\s*"([^"]+)"/;

  for (let i = 1; i < blocks.length; i++) {
    const block = blocks[i];
    const mLat = latPat.exec(block);
    const mLon = lonPat.exec(block);

    if (mLat && mLon) {
      const lat = parseFloat(mLat[1]);
      const lon = parseFloat(mLon[1]);

      const mId = idPat.exec(block);
      const rawId = mId ? mId[1] : mode + "_entity_" + i;
      const key = mode + "_" + rawId;

      const mOcc = occPat.exec(block);
      const occ = mOcc ? mOcc[1] : "UNKNOWN";

      const mRoute = routePat.exec(block);
      const rawRoute = mRoute ? mRoute[1] : "";
      const lineName = formatLineLabel(rawRoute, mode);

      outMap.set(key, new TrainPoint(lat, lon, occ, mode, lineName));
      count++;
    }
  }
  return count;
}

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
    const oldX = lonToX(this.lon);
    const oldY = latToY(this.lat);
    const newX = lonToX(newLon);
    const newY = latToY(newLat);

    const dx = newX - oldX;
    const dy = newY - oldY;
    const distPx = mag(dx, dy);

    if (distPx > 0.6 && distPx < 150) {
      this.targetHeading = atan2(dy, dx);
    }

    this.lat = newLat;
    this.lon = newLon;
    this.occ = newOcc;
    if (newLineName != null && newLineName.length > 0) {
      this.lineName = newLineName;
    }
  }

  updateHeading() {
    const diff = atan2(sin(this.targetHeading - this.heading), cos(this.targetHeading - this.heading));
    this.heading += diff * 0.15;
  }
}

// ---------- Input ----------
// Note: p5 calls touchStarted/touchMoved/touchEnded for MOUSE clicks too when the sketch has no
// mousePressed/mouseDragged/mouseReleased. That switched the map into "touch mode" on the first
// click and made it ignore the mouse. Defining the mouse handlers below stops that, and the
// touch handlers also check that the event really is a touch.

function isRealTouch(e) {
  return !e || !e.type || e.type.indexOf("touch") === 0;
}

function touchStarted(e) {
  if (isRealTouch(e)) usingTouch = true;
  return false; // stops page scrolling and the browser's delayed "fake" mouse events
}

function touchMoved() {
  return false;
}

function touchEnded() {
  return false;
}

// Mouse: a real mouse takes over again (e.g. on touch-screen laptops)
function mousePressed() {
  usingTouch = false;
  return false;
}

function mouseMoved() {
  if (usingTouch && touches.length === 0) {
    usingTouch = false;
    stickyKey = null;
  }
}

function mouseDragged() {
  return false;
}

function mouseReleased() {
  return false;
}