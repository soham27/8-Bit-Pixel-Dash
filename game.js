const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");

const scoreEl = document.querySelector("#score");
const coinEl = document.querySelector("#coins");
const perkEl = document.querySelector("#perk");
const bestEl = document.querySelector("#best");
const tapBtn = document.querySelector("#tapBtn");

const W = canvas.width;
const H = canvas.height;
const FLOOR_Y = 476;
const STORAGE_KEY = "8-bit-pixel-dash-best";
const rand = (min, max) => min + Math.random() * (max - min);
const DAY_CYCLE_SECONDS = 96;
const START_PHASE = 0.58;

ctx.imageSmoothingEnabled = false;

let best = Number(localStorage.getItem(STORAGE_KEY) || 0);
let lastTime = performance.now();
let worldTime = DAY_CYCLE_SECONDS * START_PHASE;
let worldScroll = 0;
let state;

function resetGame() {
  state = {
    started: false,
    gameOver: false,
    t: 0,
    scroll: 0,
    score: 0,
    coins: 0,
    speed: 196,
    spawnTimer: 0,
    hazardTimer: 1.4,
    powerTimer: 4.2,
    shake: 0,
    perk: null,
    perkTime: 0,
    pipePairs: [],
    hazards: [],
    pickups: [],
    particles: [],
    hero: {
      x: 188,
      y: 245,
      w: 36,
      h: 34,
      vy: 0,
      rot: 0,
      invuln: 0,
      flapSquash: 0,
    },
  };
  updateHud();
}

function difficulty() {
  const ramp = Math.min(1, state.score / 42);
  return {
    speed: 196 + ramp * 92 + Math.min(70, state.t * 2.2),
    gap: 174 - ramp * 42,
    interval: 1.72 - ramp * 0.42,
  };
}

function flap() {
  if (state.gameOver) {
    resetGame();
    return;
  }
  state.started = true;
  const boost = state.perk === "Feather" ? -390 : -350;
  state.hero.vy = boost;
  state.hero.flapSquash = 1;
  burst(state.hero.x + 8, state.hero.y + 26, 8, "#ffffff");
}

addEventListener("keydown", (event) => {
  if (event.code === "Space" || event.code === "ArrowUp" || event.code === "KeyW") {
    event.preventDefault();
    flap();
  }
  if (event.code === "KeyR") resetGame();
});

canvas.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  flap();
});

tapBtn.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  flap();
});

function addPipePair() {
  const d = difficulty();
  const center = rand(168, FLOOR_Y - 150);
  const gap = d.gap + (state.perk === "Tiny" ? 34 : 0);
  const kind = Math.random() < 0.22 + Math.min(0.22, state.score / 120) ? "brick" : "pipe";

  state.pipePairs.push({
    x: W + 60,
    w: 82,
    topH: Math.max(58, center - gap / 2),
    bottomY: Math.min(FLOOR_Y - 52, center + gap / 2),
    scored: false,
    kind,
  });

  if (Math.random() < 0.74) {
    state.pickups.push({
      type: "coin",
      x: W + 98,
      y: center + rand(-34, 34),
      r: 13,
      spin: rand(0, 6.2),
    });
  }
}

function addHazard() {
  const lane = rand(128, FLOOR_Y - 96);
  state.hazards.push({
    type: Math.random() < 0.55 ? "fireball" : "shell",
    x: W + 72,
    y: lane,
    vx: -state.speed - rand(55, 125),
    phase: rand(0, 6),
  });
}

function addPowerup() {
  const choices = ["Star", "Feather", "Boost", "Tiny"];
  const type = choices[Math.floor(Math.random() * choices.length)];
  state.pickups.push({
    type,
    x: W + 90,
    y: rand(116, FLOOR_Y - 120),
    r: 16,
    spin: rand(0, 6.2),
  });
}

function collectPickup(pickup) {
  if (pickup.type === "coin") {
    state.coins += state.perk === "Star" ? 2 : 1;
    state.score += 0.2;
    burst(pickup.x, pickup.y, 12, "#ffd84a");
    return;
  }

  state.perk = pickup.type;
  state.perkTime = pickup.type === "Boost" ? 2.4 : 5.5;
  if (pickup.type === "Star") state.hero.invuln = state.perkTime;
  if (pickup.type === "Boost") state.score += 2;
  burst(pickup.x, pickup.y, 18, perkColor(pickup.type));
}

function perkColor(type) {
  return {
    Star: "#fff06a",
    Feather: "#71e8ff",
    Boost: "#ff8a34",
    Tiny: "#b77dff",
  }[type] || "#ffd84a";
}

function burst(x, y, count, color) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x,
      y,
      vx: rand(-110, 110),
      vy: rand(-130, 90),
      life: rand(0.28, 0.62),
      size: rand(3, 7),
      color,
    });
  }
}

function heroRect() {
  const shrink = state.perk === "Tiny" ? 8 : 3;
  return {
    x: state.hero.x + shrink,
    y: state.hero.y + shrink,
    w: state.hero.w - shrink * 2,
    h: state.hero.h - shrink * 2,
  };
}

function rectHit(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function circleHit(rect, x, y, r) {
  const nx = Math.max(rect.x, Math.min(x, rect.x + rect.w));
  const ny = Math.max(rect.y, Math.min(y, rect.y + rect.h));
  return (x - nx) ** 2 + (y - ny) ** 2 < r ** 2;
}

function crash() {
  if (state.gameOver) return;
  if (state.hero.invuln > 0) {
    state.hero.invuln = 0.18;
    state.shake = 0.22;
    burst(state.hero.x + 18, state.hero.y + 18, 22, "#fff06a");
    return;
  }
  state.gameOver = true;
  state.shake = 0.34;
  burst(state.hero.x + 18, state.hero.y + 18, 34, "#ff5a4f");
  if (Math.floor(state.score) > best) {
    best = Math.floor(state.score);
    localStorage.setItem(STORAGE_KEY, String(best));
  }
  updateHud();
}

function update(dt) {
  worldTime += dt;
  worldScroll += state.speed * dt;
  state.shake = Math.max(0, state.shake - dt);

  if (!state.started || state.gameOver) {
    updateParticles(dt);
    return;
  }

  state.t += dt;
  const d = difficulty();
  state.speed = d.speed * (state.perk === "Boost" ? 1.28 : 1);
  state.spawnTimer -= dt;
  state.hazardTimer -= dt;
  state.powerTimer -= dt;
  state.perkTime -= dt;
  state.hero.invuln = Math.max(0, state.hero.invuln - dt);
  state.hero.flapSquash = Math.max(0, state.hero.flapSquash - dt * 5);

  if (state.perk && state.perkTime <= 0) state.perk = null;
  if (state.spawnTimer <= 0) {
    addPipePair();
    state.spawnTimer = d.interval;
  }
  if (state.hazardTimer <= 0) {
    addHazard();
    state.hazardTimer = rand(1.7, 2.8) - Math.min(0.65, state.score / 90);
  }
  if (state.powerTimer <= 0) {
    addPowerup();
    state.powerTimer = rand(6.8, 9.5);
  }

  const gravity = state.perk === "Feather" ? 710 : 870;
  state.hero.vy += gravity * dt;
  state.hero.vy = Math.min(560, state.hero.vy);
  state.hero.y += state.hero.vy * dt;
  state.hero.rot += ((state.hero.vy / 520) - state.hero.rot) * dt * 8;

  const hero = heroRect();
  if (hero.y < 0 || hero.y + hero.h > FLOOR_Y) crash();

  state.pipePairs.forEach((pair) => {
    pair.x -= state.speed * dt;
    const top = { x: pair.x, y: 0, w: pair.w, h: pair.topH };
    const bottom = { x: pair.x, y: pair.bottomY, w: pair.w, h: FLOOR_Y - pair.bottomY };
    if (!pair.scored && pair.x + pair.w < state.hero.x) {
      pair.scored = true;
      state.score += state.perk === "Boost" ? 1.5 : 1;
    }
    if (rectHit(hero, top) || rectHit(hero, bottom)) crash();
  });

  state.hazards.forEach((hazard) => {
    hazard.x += hazard.vx * dt;
    hazard.phase += dt * 7;
    if (hazard.type === "fireball") hazard.y += Math.sin(hazard.phase) * 1.6;
    const r = hazard.type === "shell" ? 18 : 15;
    if (circleHit(hero, hazard.x, hazard.y, r)) crash();
  });

  state.pickups.forEach((pickup) => {
    pickup.x -= state.speed * dt;
    pickup.spin += dt * 8;
    if (circleHit(hero, pickup.x, pickup.y, pickup.r)) {
      pickup.dead = true;
      collectPickup(pickup);
    }
  });

  state.pipePairs = state.pipePairs.filter((pair) => pair.x + pair.w > -80);
  state.hazards = state.hazards.filter((hazard) => hazard.x > -70);
  state.pickups = state.pickups.filter((pickup) => !pickup.dead && pickup.x > -50);
  updateParticles(dt);
  updateHud();
}

function updateParticles(dt) {
  state.particles = state.particles.filter((p) => {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 260 * dt;
    return p.life > 0;
  });
}

function updateHud() {
  scoreEl.textContent = Math.floor(state.score);
  coinEl.textContent = state.coins;
  perkEl.textContent = state.perk ? `${state.perk} ${Math.ceil(state.perkTime)}s` : "None";
  bestEl.textContent = best;
}

function pixelRect(x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function smoothstep(edge0, edge1, value) {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function hexToRgb(hex) {
  const value = Number.parseInt(hex.slice(1), 16);
  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255,
  };
}

function mixColor(a, b, amount) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const r = Math.round(ca.r + (cb.r - ca.r) * amount);
  const g = Math.round(ca.g + (cb.g - ca.g) * amount);
  const blue = Math.round(ca.b + (cb.b - ca.b) * amount);
  return `rgb(${r}, ${g}, ${blue})`;
}

function skyPhase() {
  const p = (worldTime % DAY_CYCLE_SECONDS) / DAY_CYCLE_SECONDS;
  const morning = 1 - smoothstep(0.08, 0.2, p);
  const night = smoothstep(0.68, 0.78, p) * (1 - smoothstep(0.93, 0.995, p));
  const sunset = smoothstep(0.5, 0.62, p) * (1 - smoothstep(0.72, 0.82, p));
  const dawn = Math.max(morning, smoothstep(0.92, 1, p));
  return { p, night, sunset, dawn };
}

function draw() {
  const sx = state.shake ? rand(-8, 8) * state.shake * 5 : 0;
  const sy = state.shake ? rand(-8, 8) * state.shake * 5 : 0;
  ctx.save();
  ctx.translate(Math.round(sx), Math.round(sy));
  drawWorld();
  state.pipePairs.forEach(drawPipePair);
  state.pickups.forEach(drawPickup);
  state.hazards.forEach(drawHazard);
  drawParticles();
  drawHero();
  drawOverlay();
  ctx.restore();
}

function drawWorld() {
  const phase = skyPhase();
  const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
  const topDay = "#6fd3ff";
  const lowDay = "#b6f5ff";
  const topDusk = "#ff8b64";
  const lowDusk = "#ffd36a";
  const topNight = "#101747";
  const lowNight = "#27326d";
  const topColor = mixColor(mixColor(topDay, topDusk, phase.sunset), topNight, phase.night);
  const lowColor = mixColor(mixColor(lowDay, lowDusk, phase.sunset), lowNight, phase.night);
  sky.addColorStop(0, mixColor(topColor, "#5dbbff", phase.dawn * 0.55));
  sky.addColorStop(1, mixColor(lowColor, "#c8f5ff", phase.dawn * 0.45));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  drawCelestialBodies(phase);
  drawStars(phase);
  drawAurora(phase);

  for (let i = 0; i < 8; i++) {
    const x = ((i * 190 - worldScroll * 0.25) % 1160) - 120;
    drawPixelCloud(x, 58 + (i % 3) * 62, phase);
  }

  pixelRect(0, FLOOR_Y, W, H - FLOOR_Y, mixColor("#c87836", "#4a315f", phase.night * 0.72));
  pixelRect(0, FLOOR_Y, W, 20, mixColor("#62c943", "#28684c", phase.night * 0.68));
  for (let x = -64 - (worldScroll % 64); x < W + 64; x += 64) {
    pixelRect(x, FLOOR_Y + 20, 32, 22, mixColor("#a75b2b", "#31284e", phase.night * 0.7));
    pixelRect(x + 32, FLOOR_Y + 42, 32, 22, mixColor("#8b4b25", "#241d3b", phase.night * 0.72));
    pixelRect(x + 8, FLOOR_Y + 4, 12, 7, mixColor("#8de35b", "#52c68c", phase.night * 0.45));
  }

  for (let x = -96 - (worldScroll * 0.7) % 96; x < W + 96; x += 96) {
    pixelRect(x, FLOOR_Y - 22, 24, 22, mixColor("#3fb03f", "#1f6c52", phase.night * 0.65));
    pixelRect(x + 8, FLOOR_Y - 38, 8, 16, mixColor("#2b8e35", "#184e3c", phase.night * 0.68));
  }
}

function drawCelestialBodies(phase) {
  const sunX = 800 - phase.p * 680;
  const sunY = 96 + Math.sin(phase.p * Math.PI) * 80;
  const sunAlpha = 1 - phase.night;
  ctx.globalAlpha = sunAlpha;
  ctx.fillStyle = "rgba(255, 240, 106, 0.22)";
  ctx.beginPath();
  ctx.arc(sunX, sunY, 50, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff06a";
  ctx.beginPath();
  ctx.arc(sunX, sunY, 25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffe06a";
  ctx.beginPath();
  ctx.arc(sunX - 5, sunY - 5, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = phase.night;
  const moonX = 840 - ((phase.p + 0.46) % 1) * 650;
  const moonY = 92 + Math.sin(((phase.p + 0.15) % 1) * Math.PI) * 38;
  ctx.fillStyle = "#e9f4ff";
  ctx.beginPath();
  ctx.arc(moonX, moonY, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#101747";
  ctx.beginPath();
  ctx.arc(moonX + 10, moonY - 3, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawStars(phase) {
  if (phase.night <= 0.02) return;
  ctx.globalAlpha = phase.night;
  for (let i = 0; i < 44; i++) {
    const x = (i * 137 + Math.floor(worldScroll * 0.08)) % W;
    const y = 22 + ((i * 67) % 250);
    const twinkle = Math.sin(worldTime * 2.4 + i) > 0.35 ? 2 : 1;
    pixelRect(x, y, twinkle, twinkle, i % 5 === 0 ? "#b8fff0" : "#ffffff");
  }
  ctx.globalAlpha = 1;
}

function drawAurora(phase) {
  const power = phase.night * smoothstep(0.76, 0.84, phase.p) * (1 - smoothstep(0.9, 0.98, phase.p));
  if (power <= 0.02) return;
  ctx.save();
  ctx.filter = "blur(10px)";
  ctx.globalCompositeOperation = "screen";
  const palette = [
    ["rgba(99, 255, 198, 0)", "rgba(99, 255, 198, 0.5)", "rgba(99, 255, 198, 0)"],
    ["rgba(117, 240, 255, 0)", "rgba(117, 240, 255, 0.34)", "rgba(117, 240, 255, 0)"],
    ["rgba(177, 108, 255, 0)", "rgba(177, 108, 255, 0.26)", "rgba(177, 108, 255, 0)"],
  ];

  for (let band = 0; band < palette.length; band++) {
    const top = [];
    const bottom = [];
    const baseY = 74 + band * 34;
    const thickness = 64 + band * 18;
    for (let x = -40; x <= W + 80; x += 18) {
      const wave = Math.sin(x * 0.011 + worldTime * (0.38 + band * 0.08) + band * 1.4) * 28;
      const fold = Math.sin(x * 0.026 - worldTime * (0.56 + band * 0.04)) * 15;
      const y = baseY + wave + fold;
      const curtain = thickness + Math.sin(x * 0.035 + worldTime * 0.7 + band) * 28;
      top.push({ x, y });
      bottom.push({ x, y: y + curtain });
    }

    const gradient = ctx.createLinearGradient(0, baseY - 22, 0, baseY + thickness + 76);
    gradient.addColorStop(0, palette[band][0]);
    gradient.addColorStop(0.45, palette[band][1]);
    gradient.addColorStop(1, palette[band][2]);
    ctx.fillStyle = gradient;
    ctx.globalAlpha = power;
    ctx.beginPath();
    ctx.moveTo(top[0].x, top[0].y);
    for (let i = 1; i < top.length; i++) {
      const prev = top[i - 1];
      const point = top[i];
      ctx.quadraticCurveTo(prev.x, prev.y, (prev.x + point.x) / 2, (prev.y + point.y) / 2);
    }
    for (let i = bottom.length - 1; i >= 0; i--) {
      const prev = bottom[i + 1] || bottom[i];
      const point = bottom[i];
      ctx.quadraticCurveTo(prev.x, prev.y, (prev.x + point.x) / 2, (prev.y + point.y) / 2);
    }
    ctx.closePath();
    ctx.fill();
  }

  ctx.filter = "blur(2px)";
  ctx.globalAlpha = 0.18 * power;
  ctx.strokeStyle = "#dfffee";
  ctx.lineWidth = 2;
  for (let strand = 0; strand < 9; strand++) {
    ctx.beginPath();
    const xStart = strand * 112 + Math.sin(worldTime * 0.2 + strand) * 20;
    ctx.moveTo(xStart, 72);
    for (let y = 72; y < 246; y += 18) {
      const x = xStart + Math.sin(y * 0.04 + worldTime * 0.9 + strand) * 20;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.filter = "none";
  ctx.globalCompositeOperation = "source-over";
}

function drawPixelCloud(x, y, phase) {
  const cloud = mixColor("#ffffff", "#6875a8", phase.night * 0.55);
  const shade = mixColor("#d8fbff", "#344472", phase.night * 0.62);
  ctx.globalAlpha = 1 - phase.night * 0.38;
  ctx.fillStyle = cloud;
  ctx.beginPath();
  ctx.roundRect(Math.round(x + 18), Math.round(y + 18), 100, 24, 12);
  ctx.roundRect(Math.round(x + 34), Math.round(y + 4), 44, 24, 12);
  ctx.roundRect(Math.round(x + 74), Math.round(y + 10), 34, 24, 12);
  ctx.fill();
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.roundRect(Math.round(x + 26), Math.round(y + 35), 74, 9, 5);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawPipePair(pair) {
  const top = { x: pair.x, y: 0, w: pair.w, h: pair.topH };
  const bottom = { x: pair.x, y: pair.bottomY, w: pair.w, h: FLOOR_Y - pair.bottomY };
  if (pair.kind === "brick") {
    drawBrickColumn(top.x, top.y, top.w, top.h);
    drawBrickColumn(bottom.x, bottom.y, bottom.w, bottom.h);
  } else {
    drawPipe(top.x, top.y, top.w, top.h, true);
    drawPipe(bottom.x, bottom.y, bottom.w, bottom.h, false);
  }
}

function drawPipe(x, y, w, h, upsideDown) {
  pixelRect(x, y, w, h, "#169d55");
  pixelRect(x + 10, y, w - 22, h, "#4bd86a");
  pixelRect(x + w - 16, y, 12, h, "#0c6f42");
  if (upsideDown) {
    pixelRect(x - 10, y + h - 26, w + 20, 26, "#128f4c");
    pixelRect(x + 8, y + h - 22, w - 16, 8, "#6af07c");
  } else {
    pixelRect(x - 10, y, w + 20, 26, "#128f4c");
    pixelRect(x + 8, y + 4, w - 16, 8, "#6af07c");
  }
}

function drawBrickColumn(x, y, w, h) {
  pixelRect(x, y, w, h, "#cc6a37");
  for (let row = y; row < y + h; row += 24) {
    for (let col = x; col < x + w; col += 32) {
      pixelRect(col + ((row / 24) % 2 ? 16 : 0), row + 2, 26, 18, "#e18747");
      pixelRect(col + ((row / 24) % 2 ? 16 : 0), row + 18, 26, 4, "#8f4428");
    }
  }
  pixelRect(x, y, 6, h, "#7a3522");
  pixelRect(x + w - 6, y, 6, h, "#7a3522");
}

function drawPickup(pickup) {
  if (pickup.type === "coin") {
    const s = 0.55 + Math.abs(Math.cos(pickup.spin)) * 0.45;
    pixelRect(pickup.x - 11 * s, pickup.y - 14, 22 * s, 28, "#ffd84a");
    pixelRect(pickup.x - 6 * s, pickup.y - 9, 12 * s, 18, "#fff06a");
    pixelRect(pickup.x - 12 * s, pickup.y + 11, 24 * s, 4, "#c98716");
    return;
  }

  const c = perkColor(pickup.type);
  pixelRect(pickup.x - 15, pickup.y - 15, 30, 30, "#ffffff");
  pixelRect(pickup.x - 11, pickup.y - 11, 22, 22, c);
  if (pickup.type === "Star") drawStar(pickup.x, pickup.y, 10, "#fff06a");
  if (pickup.type === "Feather") pixelRect(pickup.x - 4, pickup.y - 14, 8, 28, "#ffffff");
  if (pickup.type === "Boost") pixelRect(pickup.x - 10, pickup.y - 5, 20, 10, "#ffffff");
  if (pickup.type === "Tiny") pixelRect(pickup.x - 5, pickup.y - 5, 10, 10, "#ffffff");
}

function drawStar(x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.48 : r;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawHazard(hazard) {
  if (hazard.type === "fireball") {
    pixelRect(hazard.x - 16, hazard.y - 12, 24, 24, "#ff4f2f");
    pixelRect(hazard.x - 7, hazard.y - 8, 16, 16, "#ffd15c");
    pixelRect(hazard.x + 8, hazard.y - 6, 16, 12, "#ff8b2f");
    return;
  }
  pixelRect(hazard.x - 18, hazard.y - 13, 36, 24, "#34a853");
  pixelRect(hazard.x - 12, hazard.y - 20, 24, 14, "#f3f0d2");
  pixelRect(hazard.x - 16, hazard.y + 9, 32, 5, "#1d2f45");
}

function drawHero() {
  const h = state.hero;
  const scale = state.perk === "Tiny" ? 0.78 : 1;
  const squashY = h.flapSquash * 0.08;
  ctx.save();
  ctx.translate(h.x + h.w / 2, h.y + h.h / 2);
  ctx.rotate(h.rot * 0.45);
  ctx.scale(scale * (1 + squashY), scale * (1 - squashY));
  ctx.translate(-h.w / 2, -h.h / 2);

  const flashing = h.invuln > 0 && Math.floor(state.t * 16) % 2 === 0;
  pixelRect(4, 8, 28, 22, flashing ? "#fff06a" : "#e84239");
  pixelRect(0, 14, 10, 14, "#8f4b2e");
  pixelRect(28, 14, 10, 14, "#8f4b2e");
  pixelRect(8, 0, 22, 11, "#e84239");
  pixelRect(12, 11, 18, 16, "#ffd1a3");
  pixelRect(25, 14, 5, 5, "#ffffff");
  pixelRect(28, 16, 3, 3, "#1d2f45");
  pixelRect(18, 24, 15, 5, "#5a2d22");
  pixelRect(6, 29, 9, 6, "#284eea");
  pixelRect(23, 29, 9, 6, "#284eea");
  ctx.restore();
}

function drawParticles() {
  state.particles.forEach((p) => {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 3));
    pixelRect(p.x, p.y, p.size, p.size, p.color);
  });
  ctx.globalAlpha = 1;
}

function drawOverlay() {
  if (state.started && !state.gameOver) return;
  ctx.fillStyle = "rgba(29, 47, 69, 0.34)";
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 50px system-ui, sans-serif";
  ctx.fillText(state.gameOver ? "Game Over" : "8-Bit Pixel Dash", W / 2, 200);
  ctx.font = "850 22px system-ui, sans-serif";
  const line = state.gameOver
    ? `Score ${Math.floor(state.score)}  Coins ${state.coins}  Best ${best}`
    : "Flap through pipes, grab perks, dodge bricks and fire.";
  ctx.fillText(line, W / 2, 246);
  ctx.font = "800 18px system-ui, sans-serif";
  ctx.fillText(state.gameOver ? "Press Space, tap, or R to restart" : "Press Space, click, or tap to start", W / 2, 292);
}

function frame(now) {
  const dt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

resetGame();
requestAnimationFrame(frame);
