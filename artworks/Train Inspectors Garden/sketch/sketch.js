// Sydney Trains & Metro Live Flower Map — p5.js
// Converted from the supplied Processing sketch.
// Responsive canvas, pointer + touch selection, and browser-based live-feed requests.

const SYDNEY_TRAINS_URL = "https://ancient-boat-f7e6.abheerpsingh18.workers.dev/sydneytrains";
const METRO_URL = "https://ancient-boat-f7e6.abheerpsingh18.workers.dev/metro";

let vehicles = new Map();
let majorStations = [];
let lastFetch = 0;
const refreshMs = 3000;
let status = "Fetching live data...";
let sceneHoverAmt = 0;

let C = {};
let stickyHoverKey = null;
const acquireRadius = 18;
const releaseRadius = 30;
const switchMargin = 7;

const minLat = -34.20, maxLat = -33.55;
const minLon = 150.65, maxLon = 151.38;

const sydneyCoast = [
  [-33.5801,151.3298],[-33.6033,151.3246],[-33.6068,151.3346],
  [-33.6356,151.3324],[-33.6465,151.3268],[-33.6548,151.3235],
  [-33.6657,151.3211],[-33.6776,151.3125],[-33.6938,151.3090],
  [-33.7115,151.3032],[-33.7336,151.3016],[-33.7423,151.3175],
  [-33.7538,151.2982],[-33.7705,151.2952],[-33.7814,151.2907],
  [-33.7946,151.2882],[-33.8007,151.2974],[-33.8266,151.3005],
  [-33.8339,151.2811],[-33.8908,151.2815],[-33.8997,151.2706],
  [-33.9036,151.2683],[-33.9204,151.2584],[-33.9496,151.2571],
  [-33.9678,151.2614],[-33.9985,151.2485],[-34.0175,151.2305],
  [-34.0485,151.1585],[-34.1381,151.1167],[-34.1705,151.0695]
];

// The drawing uses a consistent inset. Map points are scaled to the available
// drawing area on every screen size rather than relying on the original 900x700.
function mapBounds() {
  const inset = max(28, min(width, height) * 0.055);
  return { left: inset, right: width - inset, top: inset, bottom: height - inset };
}
function lonToX(lon) {
  const b = mapBounds();
  return map(lon, minLon, maxLon, b.left, b.right);
}
function latToY(lat) {
  const b = mapBounds();
  return map(lat, maxLat, minLat, b.top, b.bottom);
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(min(2, displayDensity()));
  setupColors();
  setupStations();
  textFont("Arial");
  loadFeed();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

function setupColors() {
  C.bg = color(18,22,28);
  C.flowerBedBg = color(66,44,28);
  C.flowerBack = color(76,51,33);
  C.flowerHoverBack = color(24,29,37);
  C.soilDot = color(104,72,46);
  C.hoverDim = color(12,16,22);
  C.mapBorder = color(50,62,78);
  C.gridLine = color(32,39,50);
  C.gardenFrame = color(54,35,22);
  C.gardenGrid = color(47,30,18);
  C.hoverFrameBlue = color(74,128,192);
  C.hoverGridBlue = color(52,92,142);
  C.coastLine = color(96,156,224);
  C.gardenBorder = color(112,82,54);
  C.stationDot = color(210,222,238);
  C.stationText = color(225,234,246);
  C.stationOutline = color(10,12,16);
  C.artPalette = [
    color(180,184,92), color(255,158,128), color(255,220,117),
    color(233,236,224), color(102,174,170)
  ];
  C.many = color(89,118,65);
  C.few = color(188,128,52);
  C.full = color(144,50,61);
  C.unknown = color(193,169,133);
  C.metroAccent = color(22,131,136);
  C.trainAccent = color(236,102,6);
  C.tooltipBg = color(15,19,25);
  C.tooltipTitle = color(235,242,250);
  C.tooltipSub = color(175,190,210);
  C.legendBg = color(20,25,32);
  C.legendBorder = color(50,62,78);
  C.legendText = color(210,220,234);
  C.legendDivider = color(42,52,66);
  C.hud = color(240);
}

function setupStations() {
  majorStations = [
    ["Central",-33.8832,151.2070],["Bondi Jct",-33.8914,151.2564],
    ["Chatswood",-33.7969,151.1832],["Tallawong",-33.6908,150.9056],
    ["Epping",-33.7725,151.0819],["Hornsby",-33.7025,151.0989],
    ["Strathfield",-33.8711,151.0942],["Parramatta",-33.8175,151.0042],
    ["Penrith",-33.7511,150.6942],["Liverpool",-33.9200,150.9256],
    ["Sydenham",-33.9147,151.1678],["Hurstville",-33.9639,151.1028],
    ["Sutherland",-34.0317,151.0569],["Bankstown",-33.9178,151.0347],
    ["Richmond",-33.5978,150.7525],["Blacktown",-33.7686,150.9081]
  ].map(s => ({name:s[0],lat:s[1],lon:s[2]}));
}

function getCurrentBackgroundColor() { return lerpColor(C.flowerBedBg,C.bg,sceneHoverAmt); }
function getCurrentCoastColor() { return lerpColor(C.gardenBorder,C.coastLine,sceneHoverAmt); }
function getCurrentFrameColor() { return lerpColor(C.gardenFrame,C.hoverFrameBlue,sceneHoverAmt); }
function getCurrentGridColor() { return lerpColor(C.gardenGrid,C.hoverGridBlue,sceneHoverAmt); }
function getCurrentFlowerBackColor() { return lerpColor(C.flowerBack,C.flowerHoverBack,sceneHoverAmt); }

function hashCell(gx,gy,salt) {
  let h = Math.imul(gx,374761393) + Math.imul(gy,668265263) + Math.imul(salt,1442695041);
  h = Math.imul(h ^ (h >>> 13),1274126177);
  return (h ^ (h >>> 16)) & 0x7fffffff;
}

function draw() {
  background(getCurrentBackgroundColor());
  drawSoilTexture();
  drawSydneyMapOverlay(false);

  if (millis() - lastFetch > refreshMs) {
    lastFetch = millis();
    loadFeed();
  }

  let hovered = null, hoveredX = 0, hoveredY = 0;
  for (const t of vehicles.values()) {
    t.stepMotion();
    t.updateHeading();
  }

  let closestKey = null, closestDist = Infinity;
  const currentSticky = stickyHoverKey ? vehicles.get(stickyHoverKey) : null;
  let stickyDist = Infinity;
  for (const t of vehicles.values()) {
    const d = dist(pointerX(),pointerY(),t.getDisplayX(),t.getDisplayY());
    if (d < closestDist) { closestDist = d; closestKey = t.key; }
    if (t === currentSticky) stickyDist = d;
  }

  if (currentSticky) {
    if (stickyDist > releaseRadius) {
      stickyHoverKey = closestKey && closestDist < acquireRadius ? closestKey : null;
    } else if (closestKey && closestKey !== stickyHoverKey &&
               closestDist + switchMargin < stickyDist && closestDist < acquireRadius) {
      stickyHoverKey = closestKey;
    }
  } else if (closestKey && closestDist < acquireRadius) {
    stickyHoverKey = closestKey;
  }

  if (stickyHoverKey) {
    hovered = vehicles.get(stickyHoverKey);
    if (hovered) {
      hoveredX = hovered.getDisplayX();
      hoveredY = hovered.getDisplayY();
    } else stickyHoverKey = null;
  }

  const activeLine = hovered ? hovered.lineName : null;
  sceneHoverAmt = lerp(sceneHoverAmt,activeLine ? 1 : 0,0.16);
  for (const t of vehicles.values()) t.updateHoverTransition(!!activeLine && t.lineName === activeLine);

  for (const t of vehicles.values()) drawSingleVehicle(t,false);

  if (activeLine) {
    noStroke();
    fill(red(C.hoverDim),green(C.hoverDim),blue(C.hoverDim),225);
    rect(0,0,width,height);
    drawSydneyMapOverlay(true);
    for (const t of vehicles.values()) if (t.lineName === activeLine) drawSingleVehicle(t,true);
    drawStationLabels();
    drawLegend();
  }

  if (hovered) drawVehicleHoverTooltip(hovered,hoveredX,hoveredY);
  fill(C.hud); noStroke(); textSize(responsiveText(14));
  text(status,12,responsiveText(24));
}

function responsiveText(base) { return base * constrain(min(width,height)/700,0.75,1.2); }
function pointerX() { return (touches && touches.length) ? touches[0].x : mouseX; }
function pointerY() { return (touches && touches.length) ? touches[0].y : mouseY; }

function drawSoilTexture() {
  const visibility = 1-sceneHoverAmt;
  if (visibility <= 0.01) return;
  const cellSize = max(22,min(28,min(width,height)/24));
  const cols = ceil(width/cellSize)+1, rows = ceil(height/cellSize)+1;
  noStroke(); fill(red(C.soilDot),green(C.soilDot),blue(C.soilDot),95*visibility);
  for (let gy=0; gy<rows; gy++) for (let gx=0; gx<cols; gx++) {
    if (hashCell(gx,gy,1)%100 >= 55) continue;
    const jx = (hashCell(gx,gy,2)%1000/1000-0.5)*cellSize*0.85;
    const jy = (hashCell(gx,gy,3)%1000/1000-0.5)*cellSize*0.85;
    const r = 1.4+(hashCell(gx,gy,4)%100/100)*1.7;
    ellipse((gx+0.5)*cellSize+jx,(gy+0.5)*cellSize+jy,r,r);
  }
}

function getOccupancyTier(occ) {
  if (!occ) return 3;
  if (occ.includes("MANY_SEATS") || occ.includes("EMPTY")) return 0;
  if (occ.includes("FEW_SEATS")) return 1;
  if (occ.includes("STANDING") || occ.includes("FULL") || occ.includes("NOT_ACCEPTING")) return 2;
  if (occ.startsWith("PCT_")) {
    const pct = parseInt(occ.slice(4),10);
    if (pct < 40) return 0;
    if (pct < 75) return 1;
    return 2;
  }
  return 3;
}
function getFlowerPetalCount(occ) {
  const tier=getOccupancyTier(occ);
  return tier===1 ? 6 : tier===2 ? 7 : 5;
}

function drawSingleVehicle(t,withShadow) {
  const x=t.getDisplayX(), y=t.getDisplayY(), m=t.hoverAmt;
  if (withShadow) {
    noStroke(); fill(0,0,0,120);
    if (t.mode==="METRO") { rectMode(CENTER); square(x+2,y+2.5,14); }
    else drawPointedCircleShape(x+2,y+2.5,11,t.heading);
  }
  if (m<0.99) drawFlowerShape(x,y,t,lerp(t.flowerScale,0.55,m),255*(1-m));
  if (m>0.01) {
    const s=0.5+m*0.5;
    applyOccupancyFillAlpha(t.occ,255*m); noStroke();
    push(); translate(x,y); scale(s);
    if (t.mode==="METRO") { rectMode(CENTER); square(0,0,11); }
    else drawPointedCircleShape(0,0,9,t.heading);
    pop();
  }
}

function drawFlowerShape(x,y,t,s,alphaVal) {
  push(); translate(x,y); scale(s); noStroke();
  const back=getCurrentFlowerBackColor();
  fill(red(back),green(back),blue(back),42*(alphaVal/255));
  ellipse(0,0,24.5,24.5);
  fill(red(t.petalColor),green(t.petalColor),blue(t.petalColor),alphaVal);
  for(let i=0;i<t.petalCount;i++) {
    push(); rotate(TWO_PI*i/t.petalCount+t.rotationOffset);
    ellipse(7.2,0,6.8,5.4); pop();
  }
  fill(red(t.centerColor),green(t.centerColor),blue(t.centerColor),alphaVal);
  ellipse(0,0,7.2,7.2);
  pop();
}

function drawVehicleHoverTooltip(t,vx,vy) {
  const lineText="Line: "+t.lineName, occText=formatOccupancyShort(t.occ);
  textSize(responsiveText(11));
  const boxW=max(textWidth(lineText),textWidth(occText))+20, boxH=40;
  let bx=pointerX()+14, by=pointerY()-boxH-8;
  if(bx+boxW>width-8) bx=pointerX()-boxW-14;
  if(by<8) by=pointerY()+14;
  const outline=t.mode==="METRO"?C.metroAccent:C.trainAccent;
  noStroke(); fill(255,255,255,55); ellipse(vx,vy,22,22);
  rectMode(CORNER); fill(red(C.tooltipBg),green(C.tooltipBg),blue(C.tooltipBg),240);
  stroke(outline); strokeWeight(1.5); rect(bx,by,boxW,boxH,4);
  noStroke(); fill(C.tooltipTitle); textSize(responsiveText(11)); text(lineText,bx+10,by+16);
  fill(C.tooltipSub); textSize(responsiveText(10)); text(occText,bx+10,by+31);
}
function formatOccupancyShort(occ) {
  if(!occ) return "Unknown";
  return occ.startsWith("PCT_") ? occ.slice(4)+"%" : occ.replace(/_/g," ");
}
function applyOccupancyFillAlpha(occ,a) {
  const tier=getOccupancyTier(occ);
  const c=tier===0?C.many:tier===1?C.few:tier===2?C.full:C.unknown;
  fill(red(c),green(c),blue(c),a);
}

function drawLegend() {
  const scale=constrain(min(width,height)/700,0.72,1);
  const lw=196*scale, lh=150*scale, pad=12*scale;
  const lx=width-lw-pad, ly=height-lh-pad;
  rectMode(CORNER); fill(red(C.legendBg),green(C.legendBg),blue(C.legendBg),225);
  stroke(C.legendBorder); strokeWeight(1.2); rect(lx,ly,lw,lh,4);
  noStroke(); fill(C.stationText); textSize(11*scale); text("LEGEND",lx+12*scale,ly+18*scale);
  fill(C.unknown); drawPointedCircleShape(lx+18*scale,ly+34*scale,8*scale,0);
  textSize(10*scale); fill(C.legendText); text("Sydney Train",lx+32*scale,ly+38*scale);
  fill(C.unknown); rectMode(CENTER); square(lx+18*scale,ly+52*scale,10*scale);
  rectMode(CORNER); fill(C.legendText); text("Sydney Metro",lx+32*scale,ly+56*scale);
  stroke(C.legendDivider); strokeWeight(1); line(lx+12*scale,ly+66*scale,lx+lw-12*scale,ly+66*scale);
  const labels=["Many seats / Empty","Few seats","Standing / Full","Unknown / Unreported"];
  const cols=[C.many,C.few,C.full,C.unknown];
  noStroke();
  for(let i=0;i<labels.length;i++) {
    const yy=ly+(81+i*16)*scale;
    fill(cols[i]); ellipse(lx+18*scale,yy-3*scale,9*scale,9*scale);
    fill(C.legendText); textSize(10*scale); text(labels[i],lx+32*scale,yy);
  }
}

function drawPointedCircleShape(cx,cy,radius,angle) {
  const r=radius*0.88, nose=radius*1.16, sx=r*0.68, sy=r*0.72;
  push(); translate(cx,cy); rotate(angle); beginShape();
  vertex(nose,0);
  bezierVertex(nose*0.88,-sy*0.45,sx,-sy,0,-r);
  bezierVertex(-r*0.55,-r,-r,-r*0.55,-r,0);
  bezierVertex(-r,r*0.55,-r*0.55,r,0,r);
  bezierVertex(sx,sy,nose*0.88,sy*0.45,nose,0);
  endShape(CLOSE); pop();
}

function drawPolyline(points,col,weight) {
  noFill(); stroke(col); strokeWeight(weight); beginShape();
  for(const p of points) vertex(lonToX(p[1]),latToY(p[0]));
  endShape();
}
function drawSydneyMapOverlay(coastOnly) {
  let frameCol=getCurrentFrameColor(), gridCol=getCurrentGridColor();
  if(coastOnly) {
    frameCol=lerpColor(frameCol,C.mapBorder,sceneHoverAmt*0.5);
    gridCol=lerpColor(gridCol,C.gridLine,sceneHoverAmt*0.5);
  }
  const b=mapBounds();
  noFill(); stroke(frameCol); strokeWeight(1.5); rectMode(CORNER);
  rect(b.left,b.top,b.right-b.left,b.bottom-b.top);
  stroke(gridCol); strokeWeight(1);
  for(let lon=150.70;lon<=151.35;lon+=0.10) {
    const x=lonToX(lon); line(x,b.top,x,b.bottom);
  }
  for(let lat=-34.10;lat<=-33.60;lat+=0.10) {
    const y=latToY(lat); line(b.left,y,b.right,y);
  }
  drawPolyline(sydneyCoast,getCurrentCoastColor(),lerp(3.2,2.5,sceneHoverAmt));
}
function drawStationLabels() {
  for(const s of majorStations) drawStationMarker(s.name,s.lat,s.lon);
}
function drawOutlinedText(txt,x,y) {
  fill(C.stationOutline); text(txt,x-1,y); text(txt,x+1,y); text(txt,x,y-1); text(txt,x,y+1);
  fill(C.stationText); text(txt,x,y);
}
function drawStationMarker(label,lat,lon) {
  const x=lonToX(lon), y=latToY(lat);
  fill(C.stationDot); noStroke(); ellipse(x,y,4,4);
  textSize(responsiveText(10)); drawOutlinedText(label,x+6,y+3);
}

// p5.js runs in the browser, so fetch() replaces Processing's Java networking/thread.
async function loadFeed() {
  try {
    const [trainText,metroText]=await Promise.all([
      fetch(SYDNEY_TRAINS_URL,{cache:"no-store"}).then(checkResponse).then(r=>r.text()),
      fetch(METRO_URL,{cache:"no-store"}).then(checkResponse).then(r=>r.text())
    ]);
    const latest=new Map();
    const trainCount=parseDebugText(trainText,"TRAIN",latest);
    const metroCount=parseDebugText(metroText,"METRO",latest);

    for(const [key,incoming] of latest) {
      if(vehicles.has(key)) {
        const existing=vehicles.get(key);
        existing.applyFeedUpdate(incoming.targetLat,incoming.targetLon,incoming.occ,incoming.lineName);
      } else vehicles.set(key,incoming);
    }
    for(const key of vehicles.keys()) {
      if(!latest.has(key)) {
        if(key===stickyHoverKey) stickyHoverKey=null;
        vehicles.delete(key);
      }
    }
    status=`Trains: ${trainCount} | Metro: ${metroCount}`;
  } catch(e) {
    status="Feed error: "+(e && e.message ? e.message : String(e));
  }
}
function checkResponse(response) {
  if(!response.ok) throw new Error(`HTTP ${response.status}`);
  return response;
}

function normalizeSydneyLineCode(rawCode,mode) {
  if(!rawCode) return "";
  let c=rawCode.trim().toUpperCase();
  const idx=c.indexOf("_"); if(idx>0) c=c.slice(0,idx);
  const aliases={
    WST:"T1",NORTH:"T1",NS:"T1",INNER:"T2",IWL:"T2",BANK:"T3",BNK:"T3",
    EAST:"T4",ILLAW:"T4",ES:"T4",CUMB:"T5",AIR:"T8",AP:"T8",
    NSN:"T9",NEWC:"T9",SMNW:"M1"
  };
  return aliases[c] || c;
}
function formatLineLabel(rawRouteId,mode) {
  return rawRouteId && rawRouteId.trim()
    ? normalizeSydneyLineCode(rawRouteId,mode)
    : mode==="METRO" ? "Sydney Metro" : "Sydney Trains";
}
function parseDebugText(source,mode,outMap) {
  let count=0;
  const blocks=source.split(/\bentity\s*\{/);
  const patterns={
    id:/id\s*:\s*"([^"]+)"/,
    lat:/latitude\s*:\s*(-?\d+\.\d+)/,
    lon:/longitude\s*:\s*(-?\d+\.\d+)/,
    occ:/occupancy_status\s*:\s*([A-Z_]+)/,
    route:/route_id\s*:\s*"([^"]+)"/
  };
  for(let i=1;i<blocks.length;i++) {
    const block=blocks[i], lat=block.match(patterns.lat), lon=block.match(patterns.lon);
    if(!lat || !lon) continue;
    const id=block.match(patterns.id), occ=block.match(patterns.occ), route=block.match(patterns.route);
    const rawId=id?id[1]:`${mode}_entity_${i}`;
    const key=mode+"_"+rawId;
    outMap.set(key,new TrainPoint(key,parseFloat(lat[1]),parseFloat(lon[1]),
      occ?occ[1]:"UNKNOWN",mode,formatLineLabel(route?route[1]:"",mode)));
    count++;
  }
  return count;
}

function hashString(str) {
  // FNV-like 32-bit hash gives stable decorative traits for each vehicle identifier.
  let h=2166136261;
  for(let i=0;i<str.length;i++) { h^=str.charCodeAt(i); h=Math.imul(h,16777619); }
  return h>>>0;
}

class TrainPoint {
  constructor(key,lat,lon,occ,mode,lineName) {
    this.key=key; this.lat=lat; this.lon=lon; this.targetLat=lat; this.targetLon=lon;
    this.velLat=0; this.velLon=0; this.occ=occ; this.mode=mode; this.lineName=lineName;
    this.heading=0; this.targetHeading=0; this.hoverAmt=0;
    this.initFlowerTraits(key);
  }
  initFlowerTraits(key) {
    const h=hashString(key);
    const unit=(shift)=>((h>>>shift)&0xffff)/65535;
    const u1=unit(0),u2=unit(8),u3=unit(16),u4=unit(16);
    this.flowerScale=lerp(1.15,1.55,u1);
    this.petalCount=getFlowerPetalCount(this.occ);
    this.rotationOffset=u3*TWO_PI;
    const n=C.artPalette.length, petalIdx=floor(u3*n)%n;
    this.petalColor=C.artPalette[petalIdx];
    const centerOffset=1+(floor(u4*(n-1))%(n-1));
    this.centerColor=C.artPalette[(petalIdx+centerOffset)%n];
    const angle=u4*TWO_PI, radius=lerp(3,12,u2);
    this.spreadX=cos(angle)*radius; this.spreadY=sin(angle)*radius;
    this.phase=u3*TWO_PI;
  }
  getDisplayX() {
    const base=lonToX(this.lon), drift=cos(millis()*0.0006+this.phase)*2;
    return lerp(base+this.spreadX+drift,base,this.hoverAmt);
  }
  getDisplayY() {
    const base=latToY(this.lat), drift=sin(millis()*0.0005+this.phase*1.3)*2;
    return lerp(base+this.spreadY+drift,base,this.hoverAmt);
  }
  applyFeedUpdate(newLat,newLon,newOcc,newLineName) {
    const dLat=newLat-this.lat,dLon=newLon-this.lon;
    const pxJump=dist(lonToX(this.lon),latToY(this.lat),lonToX(newLon),latToY(newLat));
    const lineChanged=newLineName && newLineName!==this.lineName;
    if(pxJump>32 || lineChanged || abs(dLat)>0.04 || abs(dLon)>0.04) {
      this.lat=newLat; this.lon=newLon; this.targetLat=newLat; this.targetLon=newLon;
      this.velLat=0; this.velLon=0;
    } else {
      const dx=lonToX(newLon)-lonToX(this.targetLon), dy=latToY(newLat)-latToY(this.targetLat);
      const d=sqrt(dx*dx+dy*dy);
      if(d>0.5 && d<30) {
        this.targetHeading=atan2(dy,dx);
        this.velLat=(newLat-this.targetLat)/180;
        this.velLon=(newLon-this.targetLon)/180;
      }
      this.targetLat=newLat; this.targetLon=newLon;
    }
    this.occ=newOcc; this.petalCount=getFlowerPetalCount(this.occ);
    if(newLineName) this.lineName=newLineName;
  }
  stepMotion() {
    const errLat=this.targetLat-this.lat, errLon=this.targetLon-this.lon;
    if(abs(errLat)<0.000005 && abs(errLon)<0.000005) {
      this.lat=this.targetLat; this.lon=this.targetLon; return;
    }
    let nextLat=this.lat+this.velLat*0.65+errLat*0.035;
    let nextLon=this.lon+this.velLon*0.65+errLon*0.035;
    const step=dist(lonToX(this.lon),latToY(this.lat),lonToX(nextLon),latToY(nextLat));
    if(step>0.65) {
      const ratio=0.65/step;
      nextLat=this.lat+(nextLat-this.lat)*ratio;
      nextLon=this.lon+(nextLon-this.lon)*ratio;
    }
    this.lat=nextLat; this.lon=nextLon;
  }
  updateHeading() {
    const diff=atan2(sin(this.targetHeading-this.heading),cos(this.targetHeading-this.heading));
    this.heading+=diff*0.15;
  }
  updateHoverTransition(active) { this.hoverAmt=lerp(this.hoverAmt,active?1:0,0.18); }
}

// Touch: a tap selects a nearby vehicle just like hovering with a mouse.
// Dragging updates the pointer position; tapping empty space clears selection.
function selectAt(x,y) {
  let best=null,bestD=Infinity;
  for(const t of vehicles.values()) {
    const d=dist(x,y,t.getDisplayX(),t.getDisplayY());
    if(d<bestD) { bestD=d; best=t; }
  }
  stickyHoverKey=best && bestD<Math.max(acquireRadius,24) ? best.key : null;
}
function touchStarted() {
  if(touches.length) selectAt(touches[0].x,touches[0].y);
  return false;
}
function touchMoved() { return false; }
function mousePressed() {
  // Also supports click/tap emulation on devices that dispatch mouse events.
  selectAt(mouseX,mouseY);
}
function keyPressed() {
  if(key==="Escape") stickyHoverKey=null;
}