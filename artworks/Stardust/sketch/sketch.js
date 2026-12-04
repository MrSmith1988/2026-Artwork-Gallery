let stars = [];
let particles = [];
let shootingStars = [];

function setup() {
  createCanvas(1000, 700);

  for (let i = 0; i < 250; i++) {
    stars.push({
      x: random(width),
      y: random(height),
      size: random(1, 3.5),
      speed: random(0.02, 0.06),
      phase: random(TWO_PI)
    });
  }

  for (let i = 0; i < 150; i++) {
    particles.push({
      x: random(width),
      y: random(height),
      size: random(1, 3),
      speed: random(0.2, 0.8),
      colour: floor(random(4))
    });
  }
}

function draw() {
  background(5, 5, 25);

  noStroke();
  fill(35, 15, 75, 80);
  ellipse(500, 350, 950, 750);

  fill(65, 20, 100, 35);
  ellipse(300, 300, 550, 450);

  fill(25, 55, 120, 45);
  ellipse(750, 400, 600, 450);

  // Nebula clouds
  drawNebula(230, 260, [150, 55, 210]);
  drawNebula(700, 400, [50, 100, 220]);
  drawNebula(480, 170, [220, 65, 160]);
  drawNebula(820, 150, [100, 55, 190]);

  // Stars
  for (let s of stars) {
    s.phase += s.speed;

    let glow = map(
      sin(s.phase), -1, 1, 80, 255
    );

    noStroke();

    fill(180, 170, 255, glow * 0.2);
    ellipse(s.x, s.y, s.size * 5);

    fill(255, 245, 230, glow);
    ellipse(s.x, s.y, s.size);

    if (s.size > 2.5) {
      stroke(255, 235, 255, glow * 0.6);
      strokeWeight(0.8);

      line(s.x - 6, s.y, s.x + 6, s.y);
      line(s.x, s.y - 6, s.x, s.y + 6);
    }
  }

  // Floating particles
  for (let p of particles) {
    p.y -= p.speed;
    p.x += sin(frameCount * 0.02 + p.y) * 0.3;

    if (p.y < 0) {
      p.y = height;
      p.x = random(width);
    }

    let colours = [
      [255, 170, 220],
      [180, 160, 255],
      [140, 210, 255],
      [255, 225, 160]
    ];

    let c = colours[p.colour];

    noStroke();
    fill(c[0], c[1], c[2], 150);
    ellipse(p.x, p.y, p.size * 2);
  }

  if (random(1) < 0.008) {
    shootingStars.push({
      x: random(width * 0.7),
      y: random(height * 0.5),
      opacity: 255,
      speed: random(8, 14)
    });
  }

  for (let i = shootingStars.length - 1; i >= 0; i--) {
    let s = shootingStars[i];

    stroke(220, 205, 255, s.opacity);
    strokeWeight(2);

    line(
      s.x, s.y,
      s.x - 65, s.y - 35
    );

    noStroke();
    fill(255, 255, 255, s.opacity);
    ellipse(s.x, s.y, 5);

    s.x += s.speed;
    s.y += s.speed * 0.45;
    s.opacity -= 4;

    if (s.opacity <= 0) {
      shootingStars.splice(i, 1);
    }
  }

  drawTitle();
}

function drawNebula(x, y, c) {
  noStroke();

  let pulse = 1 + sin(frameCount * 0.015 + x) * 0.05;

  for (let i = 20; i > 0; i--) {
    let amount = i / 20;
    let opacity = map(i, 20, 1, 3, 12);

    fill(c[0], c[1], c[2], opacity);

    ellipse(
      x + sin(frameCount * 0.01 + y) * 8,
      y + cos(frameCount * 0.01 + x) * 8,
      300 * amount * pulse,
      220 * amount * pulse
    );
  }
}

function drawTitle() {
  textAlign(CENTER);
  textFont("Georgia");

  noStroke();

  fill(255, 235, 250, 230);
  textSize(36);

  text(
    "S T A R D U S T",
    width / 2,
    height - 65
  );

  fill(210, 190, 235, 180);
  textSize(13);


}

function mousePressed() {
  shootingStars.push({
    x: mouseX,
    y: mouseY,
    opacity: 255,
    speed: 12
  });
}