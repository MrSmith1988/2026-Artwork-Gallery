// The Shrekifier
// Click to import an image
// Press space to begin shrekification

// Paste your Base64 string (with or without the "data:image/png;base64," header) here
const TARGET_IMAGE_BASE64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAUAAAAHgCAYAAADUjLREAAAQAElEQVR4AYz9ZaBlV3odio45F22Gw6dOMZewSlglhha1GqQG2+02dOwktmNIHPveGGJIO2Y7fs9Orp04ibHdpmZWg5iZpVJx1WHaZzOtNd8Yq1S+fu/9eO9IU2vvteea8H3jGx/MfY7sln33uu373u8+9vH/7D75y3/vfuZH/tj97Cf+yP3SD/2J++Fbf9F931U/7T522U+6j170Y+7D+3/EfeTAj7oPX/Sj7oP7/7V7774fcdfMfMLdfNG/ddft/1F3aNcPuot3ftxdsu8T7oorf8Ldec+vu/d9+A/d7ff+vrv57t9zN9752+7yIz/vNu/9YTe+9bvdlt0fczt3fdRt2fx+NzV5t5vZfK/bd/H3uCsO/0t36Nofdgcu/143sflOt3Xn+93O3R90MzN3uU0Tt7kdvF6y6z53+f6PuAN77nNbNt3htm2+y13M93t2ftCNVm50I+Ub3I6t97rpife4TZN3un27P+yuPvQv3JWXf8Lt2na/2zz1XrdjywfSz6cnbk/7Xsa5rzr0g+6yi7/X7d31Ibdz6wfcnh263udmJt/rpsfv5vuPuKsO/rA7dOkn+PrDbse297tt2+51k5O3u6npO9zuPR9yO3be5yam7nQT03e6yem73dXX/oi7695fdD/17//S/e4fPOh+8/e+5X7r97/t/tNvfp3tAfcn//tl9+nPnHJ/848n3J/+xavut//gYfcbv/dt99/+9Fn3mS+ddV9+YMn9+adfd5/87a+5X/zk592v/uaX3X/6rfPtJ//Pv3A/8X/8ufvX//ZP3Y//zF+4//jJL7lP/tY33W/9l0fdH//pK+6//smL7s/+8i335a8su+882HRff2DNffmri+4znzvt/tefveA++4V33Be/csL9zadfdX/wB992P/szf+nef+/PuUv23+92brnNXbb/Lndg543u8r03uZuufJ+787qPutuv/oi77Yrvcndc/TH33uu+3/3AB37Sff+9P+bef+TD7r1Xvdfde9Vd7n1X3eHuO3yPe98197jbD97hfuC+f+P+n7/xN+6P//Dr7qf/3Z+67/ne33af+KE/dP/x5z/t/uB3v+r+5lPPuf/yB190f/jfvuZ+5df/xn38h37DVaZudQivdVNbPuIOXv1v3b0f+F13062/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";

const DURATION_MS = 10000; // total time for the transformation
const EASE_POWER = 3;      // higher = slower start, more dramatic acceleration
const MAX_DELAY = 0.3;     // max random start delay per pixel (0-1 of total time)

let targetImg;
let particles = [];
let gridSize = 200;
let isShifting = false;
let imageLoaded = false;
let progress = 0; // 0 -> 1 over the whole transformation
let fileInput;

function preload() {
  let src = TARGET_IMAGE_BASE64.startsWith("data:")
    ? TARGET_IMAGE_BASE64
    : "data:image/png;base64," + TARGET_IMAGE_BASE64;
  targetImg = loadImage(src);
}

function setup() {
  createCanvas(600, 600);
  pixelDensity(1);

  targetImg.resize(gridSize, gridSize);
  targetImg.loadPixels();

  fileInput = createFileInput(fileSelected);
  fileInput.hide();
}

function draw() {
  background(20);

  if (!imageLoaded) {
    fill(255);
    noStroke();
    textAlign(CENTER, CENTER);
    textSize(18);
    text("Click anywhere to import an image", width / 2, height / 2);
    return;
  }

  if (isShifting) {
    progress = min(1, progress + deltaTime / DURATION_MS);
  }

  loadPixels();
  for (let p of particles) {
    if (isShifting) {
      p.update(progress);
    }
    p.display();
  }
  updatePixels();
}

function mousePressed() {
  if (mouseX >= 0 && mouseX < width && mouseY >= 0 && mouseY < height) {
    fileInput.elt.click();
  }
}

function keyPressed() {
  if (key === " " && imageLoaded) {
    isShifting = !isShifting;
  }
}

function fileSelected(file) {
  if (file.type !== "image") return;

  loadImage(file.data, (userImg) => {
    userImg.resize(gridSize, gridSize);
    userImg.loadPixels();

    let userPixels = [];
    let targetPixels = [];

    for (let y = 0; y < gridSize; y++) {
      for (let x = 0; x < gridSize; x++) {
        let index = (x + y * gridSize) * 4;
        let screenX = map(x, 0, gridSize, 0, width);
        let screenY = map(y, 0, gridSize, 0, height);

        userPixels.push(new PixelData(
          screenX, screenY,
          userImg.pixels[index], userImg.pixels[index + 1], userImg.pixels[index + 2]
        ));
        targetPixels.push(new PixelData(
          screenX, screenY,
          targetImg.pixels[index], targetImg.pixels[index + 1], targetImg.pixels[index + 2]
        ));
      }
    }

    userPixels.sort((a, b) => a.b - b.b);
    targetPixels.sort((a, b) => a.b - b.b);

    particles = [];
    for (let i = 0; i < userPixels.length; i++) {
      let start = userPixels[i];
      let end = targetPixels[i];
      particles.push(new PixelParticle(start.x, start.y, end.x, end.y, start.r, start.g, start.b8));
    }

    progress = 0;
    isShifting = false;
    imageLoaded = true;
  });
}

class PixelData {
  constructor(x, y, r, g, b) {
    this.x = x;
    this.y = y;
    this.r = r;
    this.g = g;
    this.b8 = b;
    this.b = max(r, g, b);
  }
}

class PixelParticle {
  constructor(x, y, tx, ty, r, g, b) {
    this.startX = x;
    this.startY = y;
    this.x = x;
    this.y = y;
    this.targetX = tx;
    this.targetY = ty;
    this.r = r;
    this.g = g;
    this.b = b;
    // Each pixel sets off at a slightly different moment, but all arrive at progress = 1
    this.delay = random(0, MAX_DELAY);
  }

  update(t) {
    // Remap global progress to this pixel's own 0-1 range
    let local = constrain((t - this.delay) / (1 - this.delay), 0, 1);
    // Ease-in: slow at first, accelerating towards the end
    let eased = pow(local, EASE_POWER);
    this.x = lerp(this.startX, this.targetX, eased);
    this.y = lerp(this.startY, this.targetY, eased);
  }

  display() {
    let px = constrain(int(this.x), 0, width - 3);
    let py = constrain(int(this.y), 0, height - 3);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        let idx = ((px + i) + (py + j) * width) * 4;
        pixels[idx] = this.r;
        pixels[idx + 1] = this.g;
        pixels[idx + 2] = this.b;
        pixels[idx + 3] = 255;
      }
    }
  }
}