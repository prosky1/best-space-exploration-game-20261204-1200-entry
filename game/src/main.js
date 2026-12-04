// Vela Drifter — Survey of the Hollow Reach.
// A complete space exploration game: fly between twelve star systems, scan
// their worlds, land and drive a rover for samples, and catalogue discoveries
// before the fuel gauge runs dry. Keyboard + mouse, offline, no network.
// Maximized edition: engine particles, random events (solar flare, derelict,
// comet), rotating contracts, two-tier upgrades, voyage statistics.
import { CONFIG } from './config.js';
import { makeRng } from './random.js';
import { createInput } from './input.js';
import { buildWorld, buildSurface, planetPosition } from './world.js';
import { createShip, updateShip, jumpCost, nearestSystem } from './ship.js';
import { createRover, updateRover, siteAt } from './rover.js';
import { drawStarfield, drawSpace, drawSurface, drawMinimap, drawVignette } from './render.js';
import { drawHud, drawJumpPicker, drawUpgradeMenu, drawTitle, drawEnd } from './hud.js';
import { createAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = createInput(canvas);
const audio = createAudio();

let game = null;

function newVoyage() {
  const rng = makeRng((Date.now() % 2147483647) || 42);
  const world = buildWorld(rng);
  const stars = [];
  for (let i = 0; i < CONFIG.starfieldCount; i++) {
    stars.push({ x: rng.range(0, 4000), y: rng.range(0, 3000), size: rng.range(1, 2.6), alpha: rng.range(0.25, 0.95), parallax: rng.range(0.03, 0.3) });
  }
  const start = world.systems[0];
  const ship = createShip();
  ship.x = start.x + 160;
  ship.y = start.y;
  start.visited = true;
  const g = {
    rng, world, stars, ship,
    rover: createRover(),
    surface: null,
    surfaceTime: 0,
    cam: { x: ship.x, y: ship.y },
    mode: 'title',
    t: 0,
    credits: 0,
    samples: 0,
    discoveries: 0,
    goal: CONFIG.surveyGoal,
    log: [`Departed ${start.name} anchorage. Chart the Reach, Captain.`],
    prompt: '',
    jumpOptions: [],
    upgrades: { tank: 0, scanner: 0, thruster: 0, plating: 0 },
    won: false,
    ended: false,
    particles: [],
    tracks: [],
    jumpFx: 0,
    event: null,
    eventTimer: rng.range(CONFIG.eventMinGap, CONFIG.eventMaxGap),
    eventBanner: null,
    mission: null,
    stats: { time: 0, jumps: 0, landings: 0, relics: 0, contracts: 0 },
  };
  g.mission = nextMission(g);
  return g;
}

function addLog(line) {
  game.log.push(line);
  if (game.log.length > 40) game.log.shift();
  statusEl.textContent = line;
}

function banner(text, seconds = 6) {
  game.eventBanner = { text, until: game.t + seconds };
}

// --- Contracts -------------------------------------------------------------
// One active contract at a time. Completing it pays a bonus and rolls a new one.
function nextMission(g) {
  const unscanned = [];
  for (const system of g.world.systems) {
    for (const planet of system.planets) if (!planet.scanned) unscanned.push({ system, planet });
  }
  const roll = g.rng.next();
  if (roll < 0.45 && unscanned.length) {
    const target = unscanned[g.rng.int(0, unscanned.length - 1)];
    return { kind: 'scan', planet: target.planet, text: `Next: scan ${target.planet.name}`, progressText: '' };
  }
  if (roll < 0.7) {
    return { kind: 'relic', text: 'Next: recover a relic on any surface', progressText: '' };
  }
  if (roll < 0.88) {
    return { kind: 'samples', need: 2, have: 0, text: 'Next: collect 2 surface samples', progressText: '0/2' };
  }
  const unvisited = g.world.systems.filter((s) => !s.visited);
  if (unvisited.length) {
    const target = unvisited[g.rng.int(0, unvisited.length - 1)];
    return { kind: 'visit', system: target, text: `Next: jump to ${target.name}`, progressText: '' };
  }
  return { kind: 'relic', text: 'Next: recover a relic on any surface', progressText: '' };
}

function completeMission() {
  game.credits += CONFIG.contractBonus;
  game.stats.contracts += 1;
  audio.discovery();
  addLog(`🎯 Contract complete: ${game.mission.text.replace('Next: ', '')}. +${CONFIG.contractBonus} credits.`);
  banner(`🎯 CONTRACT COMPLETE +${CONFIG.contractBonus} cr`);
  game.mission = nextMission(game);
}

function missionProgress(kind, payload) {
  const m = game.mission;
  if (!m) return;
  if (m.kind === 'scan' && kind === 'scan' && payload === m.planet) completeMission();
  else if (m.kind === 'relic' && kind === 'relic') completeMission();
  else if (m.kind === 'samples' && kind === 'sample') {
    m.have += 1;
    m.progressText = `${m.have}/${m.need}`;
    if (m.have >= m.need) completeMission();
  } else if (m.kind === 'visit' && kind === 'visit' && payload === m.system) completeMission();
}

// --- Particles -------------------------------------------------------------
function spawnParticle(x, y, vx, vy, life, size, color) {
  if (game.particles.length > 420) game.particles.shift();
  // Visual depth (0 far … 1 near): render scales size/alpha by it.
  const z = game.rng ? game.rng.range(0.25, 1) : 0.7;
  game.particles.push({ x, y, vx, vy, life, maxLife: life, size, color, z });
}

function updateParticles(dt) {
  for (const p of game.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
}

// --- Events ----------------------------------------------------------------
function triggerEvent() {
  const roll = game.rng.next();
  if (roll < 0.34) {
    // Solar flare: a warning flash and a little hull stress.
    game.ship.hull = Math.max(1, game.ship.hull - CONFIG.flareHullDamage);
    audio.alarm();
    banner(`☀ SOLAR FLARE — hull −${CONFIG.flareHullDamage}`);
    addLog(`☀ A solar flare raked the hull (−${CONFIG.flareHullDamage}). The Reach is restless today.`);
    for (let i = 0; i < 26; i++) {
      spawnParticle(game.ship.x + game.rng.range(-30, 30), game.ship.y + game.rng.range(-30, 30),
        game.rng.range(-40, 40), game.rng.range(-40, 40), game.rng.range(0.4, 1.1), game.rng.range(2, 4), 'rgba(255,190,90,A)');
    }
  } else if (roll < 0.67) {
    const a = game.rng.range(0, Math.PI * 2);
    game.event = {
      kind: 'derelict',
      x: game.ship.x + Math.cos(a) * 420,
      y: game.ship.y + Math.sin(a) * 420,
      angle: game.rng.range(0, Math.PI * 2),
      ttl: 90,
    };
    banner('🛰 DISTRESS BEACON — a derelict drifts nearby');
    addLog('🛰 A derelict survey ship is drifting nearby. Fly close and press F to salvage.');
  } else {
    const a = game.rng.range(0, Math.PI * 2);
    const speed = 130;
    game.event = {
      kind: 'comet',
      x: game.ship.x - Math.cos(a) * 700,
      y: game.ship.y - Math.sin(a) * 700,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      ttl: 16,
    };
    banner('☄ COMET INBOUND — scan it before it leaves');
    addLog('☄ A comet is crossing the Reach. Scan it (F) for bonus credits.');
  }
  game.eventTimer = game.rng.range(CONFIG.eventMinGap, CONFIG.eventMaxGap);
}

function updateEvent(dt) {
  if (game.mode !== 'space') return;
  if (!game.event) {
    game.eventTimer -= dt;
    if (game.eventTimer <= 0) triggerEvent();
    return;
  }
  const ev = game.event;
  ev.ttl -= dt;
  if (ev.kind === 'comet') {
    ev.x += ev.vx * dt;
    ev.y += ev.vy * dt;
    spawnParticle(ev.x, ev.y, -ev.vx * 0.15, -ev.vy * 0.15, 0.9, 2.4, 'rgba(170,230,255,A)');
  }
  if (ev.ttl <= 0) {
    addLog(ev.kind === 'comet' ? '☄ The comet slipped away into the dark.' : '🛰 The derelict drifted out of range.');
    game.event = null;
  }
}

function currentSystem() {
  return nearestSystem(game.world, game.ship.x, game.ship.y);
}

function nearestPlanet() {
  let best = null, bestD = Infinity, bestSystem = null;
  for (const system of game.world.systems) {
    for (const planet of system.planets) {
      planetPosition(system, planet, game.t);
      const d = Math.hypot(planet.x - game.ship.x, planet.y - game.ship.y);
      if (d < bestD) { bestD = d; best = planet; bestSystem = system; }
    }
  }
  return { planet: best, system: bestSystem, distance: bestD };
}

function openJumpPicker() {
  const from = { x: game.ship.x, y: game.ship.y };
  game.jumpOptions = game.world.systems
    .map((system) => {
      const cost = jumpCost(from, system);
      return { system, cost, affordable: cost <= game.ship.fuel, dist: Math.hypot(system.x - from.x, system.y - from.y) };
    })
    .filter((o) => o.dist > 200)
    .sort((a, b) => a.dist - b.dist)
    .slice(0, 8);
  game.mode = 'jump';
}

function doJump(option) {
  if (!option || !option.affordable) { audio.alarm(); return; }
  game.ship.fuel -= option.cost;
  game.ship.x = option.system.x + 190;
  game.ship.y = option.system.y;
  game.ship.vx = 0; game.ship.vy = 0;
  option.system.visited = true;
  game.stats.jumps += 1;
  game.jumpFx = 1;
  audio.jump();
  addLog(`Jumped to ${option.system.name} (−${option.cost} fuel). ${option.system.planets.length} worlds await.`);
  missionProgress('visit', option.system);
  game.mode = 'space';
}

function startScan() {
  // Event interactions take priority when close.
  const ev = game.event;
  if (ev && ev.kind === 'derelict' && Math.hypot(ev.x - game.ship.x, ev.y - game.ship.y) < 150) {
    game.credits += CONFIG.salvageCredits;
    game.ship.fuel = Math.min(game.ship.maxFuel, game.ship.fuel + 20);
    audio.discovery();
    addLog(`🛰 Salvaged the derelict: +${CONFIG.salvageCredits} credits, +20 fuel. Its crew logged off long ago.`);
    banner(`🛰 SALVAGE +${CONFIG.salvageCredits} cr · +20 fuel`);
    for (let i = 0; i < 18; i++) {
      spawnParticle(ev.x, ev.y, game.rng.range(-50, 50), game.rng.range(-50, 50), game.rng.range(0.4, 1), game.rng.range(2, 3.5), 'rgba(255,210,120,A)');
    }
    game.event = null;
    return;
  }
  if (ev && ev.kind === 'comet' && Math.hypot(ev.x - game.ship.x, ev.y - game.ship.y) < game.ship.scanRange + 80) {
    game.credits += CONFIG.cometCredits;
    audio.discovery();
    addLog(`☄ Comet spectra logged. +${CONFIG.cometCredits} credits.`);
    banner(`☄ COMET SCANNED +${CONFIG.cometCredits} cr`);
    game.event = null;
    return;
  }
  const { planet, distance } = nearestPlanet();
  if (!planet || distance > game.ship.scanRange || planet.scanned) return;
  game.ship.scanTarget = planet;
  game.ship.scanProgress = 0;
  audio.scanPing();
}

function finishScan(planet) {
  planet.scanned = true;
  game.discoveries += 1;
  game.credits += CONFIG.surveyValuePerWorld;
  audio.discovery();
  addLog(`✦ ${planet.name} catalogued: ${planet.trait}. +${CONFIG.surveyValuePerWorld} credits. Press L to land.`);
  for (let i = 0; i < 16; i++) {
    spawnParticle(planet.x, planet.y, game.rng.range(-60, 60), game.rng.range(-60, 60), game.rng.range(0.5, 1.2), game.rng.range(2, 4), 'rgba(140,220,255,A)');
  }
  missionProgress('scan', planet);
}

function land() {
  const { planet, distance } = nearestPlanet();
  if (!planet || !planet.scanned || planet.landed || distance > 140) return;
  game.surface = buildSurface(game.rng, planet);
  game.surfaceTime = CONFIG.surfaceTimeLimit;
  game.rover = createRover();
  game.tracks = [];
  game.stats.landings += 1;
  game.mode = 'surface';
  audio.landing();
  addLog(`Landed on ${planet.name}. Drive the rover to the beacon pillars; lift off from the lander.`);
}

function collectSite(site) {
  site.taken = true;
  for (let i = 0; i < 12; i++) {
    spawnParticle(site.x, site.y, game.rng.range(-45, 45), game.rng.range(-45, 45), game.rng.range(0.4, 0.9), game.rng.range(2, 3.5), 'rgba(255,225,150,A)');
  }
  if (site.kind === 'sample') {
    game.samples += 1;
    game.credits += CONFIG.sampleValue;
    audio.collect();
    addLog(`Sampled ${site.label} on ${game.surface.planet.name}. +${CONFIG.sampleValue} credits.`);
    missionProgress('sample', site);
  } else if (site.kind === 'relic') {
    game.credits += CONFIG.relicValue;
    game.stats.relics += 1;
    audio.discovery();
    addLog(`◆ Relic recovered: ${site.label}. +${CONFIG.relicValue} credits.`);
    missionProgress('relic', site);
  } else if (site.kind === 'fuel') {
    game.ship.fuel = Math.min(game.ship.maxFuel, game.ship.fuel + 25);
    audio.collect();
    addLog('⛽ Found a fuel cache in the regolith. +25 fuel.');
  } else if (site.kind === 'hazard') {
    game.ship.hull -= 12;
    audio.alarm();
    addLog('⚠ Unstable ground! Hull −12. The Reach bites back.');
  }
}

function liftOff() {
  const planet = game.surface.planet;
  planet.landed = true;
  game.mode = 'space';
  game.surface = null;
  game.jumpFx = 0.6;
  audio.jump();
  addLog(`Lifted off from ${planet.name}. Survey continues.`);
}

function buyUpgrade(key) {
  const tier = game.upgrades[key];
  if (tier >= CONFIG.upgradeTierMax) return;
  const cost = CONFIG.upgradeCost[key][tier];
  if (game.credits < cost) { audio.alarm(); return; }
  game.credits -= cost;
  game.upgrades[key] = tier + 1;
  if (key === 'tank') { game.ship.maxFuel += 40; game.ship.fuel += 40; }
  if (key === 'scanner') game.ship.scanRange += 120;
  if (key === 'thruster') game.ship.accel *= 1.4;
  if (key === 'plating') game.ship.hull = Math.min(CONFIG.startHull, game.ship.hull + 40);
  audio.discovery();
  addLog(`Upgrade installed: ${key} tier ${tier + 1}. −${cost} credits.`);
}

function checkEnd() {
  if (game.ended) return;
  if (game.credits >= game.goal) {
    game.won = true;
    game.ended = true;
    game.mode = 'end';
    audio.discovery();
  } else if (game.ship.fuel <= 0 && Math.hypot(game.ship.vx, game.ship.vy) < 4) {
    game.ended = true;
    game.mode = 'end';
  } else if (game.ship.hull <= 0) {
    game.ended = true;
    game.mode = 'end';
  }
}

function updateSpace(dt) {
  updateShip(game.ship, input, dt);
  audio.setThrust(game.ship.thrusting);
  game.cam.x = game.ship.x;
  game.cam.y = game.ship.y;
  if (game.jumpFx > 0) game.jumpFx = Math.max(0, game.jumpFx - dt * 1.6);
  // Engine exhaust particles
  if (game.ship.thrusting) {
    const back = game.ship.angle + Math.PI;
    for (let i = 0; i < 2; i++) {
      spawnParticle(
        game.ship.x + Math.cos(back) * 24, game.ship.y + Math.sin(back) * 24,
        Math.cos(back) * 90 + game.rng.range(-18, 18), Math.sin(back) * 90 + game.rng.range(-18, 18),
        game.rng.range(0.35, 0.8), game.rng.range(2.4, 4.2), 'rgba(255,170,80,A)',
      );
    }
  }
  // Scanning
  if (game.ship.scanTarget) {
    const planet = game.ship.scanTarget;
    const d = Math.hypot(planet.x - game.ship.x, planet.y - game.ship.y);
    if (d > game.ship.scanRange + 40) {
      game.ship.scanTarget = null;
      game.ship.scanProgress = 0;
      addLog('Scan lost — too far from the world.');
    } else {
      game.ship.scanProgress += dt / CONFIG.scanTime;
      if (game.ship.scanProgress >= 1) {
        finishScan(planet);
        game.ship.scanTarget = null;
        game.ship.scanProgress = 0;
      }
    }
  }
  updateEvent(dt);
  // Fuel caches at star systems
  const { system, distance } = currentSystem();
  if (system && system.fuelCache && !system.cacheTaken && distance < 100) {
    system.cacheTaken = true;
    game.ship.fuel = Math.min(game.ship.maxFuel, game.ship.fuel + 30);
    audio.collect();
    addLog(`⛽ Fuel cache at ${system.name}. +30 fuel.`);
  }
  // Prompt
  const near = nearestPlanet();
  const ev = game.event;
  if (ev && ev.kind === 'derelict' && Math.hypot(ev.x - game.ship.x, ev.y - game.ship.y) < 150) {
    game.prompt = 'Press F to salvage the derelict';
  } else if (near.planet && near.distance < 140 && near.planet.scanned && !near.planet.landed) {
    game.prompt = `Press L to land on ${near.planet.name}`;
  } else if (near.planet && near.distance <= game.ship.scanRange && !near.planet.scanned) {
    game.prompt = `Press F to scan ${near.planet.name}`;
  } else {
    game.prompt = `Nearest system: ${system ? system.name : '—'} · J to jump`;
  }
  if (input.justPressed('KeyF')) startScan();
  if (input.justPressed('KeyL')) land();
  if (input.justPressed('KeyJ')) openJumpPicker();
  if (input.justPressed('KeyU')) game.mode = 'upgrades';
}

function updateSurface(dt) {
  const prevX = game.rover.x, prevY = game.rover.y;
  updateRover(game.rover, input, game.surface, dt);
  game.cam.x = game.rover.x;
  game.cam.y = game.rover.y;
  game.surfaceTime -= dt;
  // Wheel tracks + dust while driving
  if (game.rover.moving && Math.hypot(game.rover.x - prevX, game.rover.y - prevY) > 2) {
    game.tracks.push({ x: prevX, y: prevY });
    if (game.tracks.length > 320) game.tracks.shift();
    spawnParticle(game.rover.x, game.rover.y + 8, game.rng.range(-14, 14), game.rng.range(-6, 16),
      game.rng.range(0.4, 0.9), game.rng.range(2, 3.6), 'rgba(230,215,190,A)');
  }
  const site = siteAt(game.rover, game.surface);
  const atLander = Math.hypot(game.rover.x, game.rover.y) < 70;
  if (site) {
    game.prompt = `Press E to investigate: ${site.kind === 'hazard' ? 'unstable ground?' : site.label}`;
    if (input.justPressed('KeyE')) collectSite(site);
  } else if (atLander) {
    game.prompt = 'Press E to lift off';
    if (input.justPressed('KeyE')) liftOff();
  } else {
    game.prompt = 'Drive to a beacon pillar — gold ◆ relics pay best';
  }
  if (game.surfaceTime <= 0 && game.mode === 'surface') {
    addLog('Surface window closed — emergency lift-off!');
    liftOff();
  }
}

function update(dt) {
  game.t += dt;
  if (game.mode === 'title') {
    if (input.justPressed('Enter') || input.mouseDown) {
      game.mode = 'space';
      audio.unlock();
    }
    return;
  }
  if (game.mode === 'end') {
    if (input.justPressed('KeyR')) game = newVoyage(), game.mode = 'space';
    return;
  }
  game.stats.time += dt;
  if (game.mode === 'jump') {
    for (let i = 0; i < game.jumpOptions.length; i++) {
      if (input.justPressed(`Digit${i + 1}`)) doJump(game.jumpOptions[i]);
    }
    if (input.mouseDown) {
      for (const opt of game.jumpOptions) {
        if (opt.y !== undefined && Math.abs(input.mouseY - (opt.y - 6)) < 18 && Math.abs(input.mouseX - canvas.width / 2) < 240) doJump(opt);
      }
    }
    if (input.justPressed('Escape')) game.mode = 'space';
    return;
  }
  if (game.mode === 'upgrades') {
    const keys = ['tank', 'scanner', 'thruster', 'plating'];
    keys.forEach((key, i) => { if (input.justPressed(`Digit${i + 1}`)) buyUpgrade(key); });
    if (input.justPressed('Escape') || input.justPressed('KeyU')) game.mode = 'space';
    return;
  }
  if (game.mode === 'space') updateSpace(dt);
  else if (game.mode === 'surface') updateSurface(dt);
  updateParticles(dt);
  checkEnd();
}

function draw(w, h) {
  if (game.mode === 'title') {
    drawStarfield(ctx, game.stars, game.cam, w, h, game.t);
    drawSpace(ctx, game, w, h);
    drawTitle(ctx, game, w, h);
    return;
  }
  if (game.mode === 'surface' && game.surface) {
    drawSurface(ctx, game, w, h);
  } else {
    drawStarfield(ctx, game.stars, game.cam, w, h, game.t);
    drawSpace(ctx, game, w, h);
    drawMinimap(ctx, game, w);
  }
  drawVignette(ctx, w, h);
  drawHud(ctx, game, w, h);
  if (game.mode === 'jump') drawJumpPicker(ctx, game, w, h);
  if (game.mode === 'upgrades') drawUpgradeMenu(ctx, game, w, h);
  if (game.mode === 'end') drawEnd(ctx, game, w, h);
}

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

game = newVoyage();
// Screenshot harness hook: ?shot=space|surface|jump|title stages a rich frame.
const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot);

function stageShot(kind) {
  const rng = makeRng(20261204);
  game.rng = rng;
  game.world = buildWorld(rng);
  game.mode = 'space';
  game.credits = 412;
  game.samples = 5;
  game.discoveries = 3;
  game.stats = { time: 754, jumps: 4, landings: 2, relics: 1, contracts: 2 };
  game.log = [
    'Departed Vela anchorage. Chart the Reach, Captain.',
    'Jumped to Ostra (−18 fuel). 2 worlds await.',
    '✦ Ostra Prime catalogued: global shallow seas. +120 credits.',
    'Sampled glass fern colonies on Ostra Prime. +18 credits.',
    '◆ Relic recovered: a buried relay mast. +60 credits.',
    '✦ Hark Deep catalogued: quartz highlands. +120 credits.',
  ];
  const sys = game.world.systems[3];
  sys.visited = true;
  sys.planets.forEach((p, i) => { if (i < 2) { p.scanned = true; } });
  sys.planets[0].ring = true; // ringed world for the mid-scan cover shot
  planetPosition(sys, sys.planets[0], game.t);
  // Ship parked inside scan range of the first world, mid-scan for the cover shot.
  game.ship.x = sys.planets[0].x - 190;
  game.ship.y = sys.planets[0].y + 110;
  game.ship.angle = Math.atan2(sys.planets[0].y - game.ship.y, sys.planets[0].x - game.ship.x);
  game.ship.thrusting = true;
  game.ship.scanTarget = sys.planets[0];
  game.ship.scanProgress = 0.62;
  game.cam.x = game.ship.x;
  game.cam.y = game.ship.y;
  game.mission = { kind: 'scan', planet: sys.planets[0], text: `Next: scan ${sys.planets[0].name}`, progressText: '' };
  game.event = { kind: 'derelict', x: game.ship.x + 430, y: game.ship.y - 300, angle: 0.7, ttl: 90 };
  game.prompt = `Scanning ${sys.planets[0].name}… hold position`;
  // Engine trail so the cover shot reads as motion.
  for (let i = 0; i < 26; i++) {
    const back = game.ship.angle + Math.PI;
    spawnParticle(
      game.ship.x + Math.cos(back) * (24 + i * 5), game.ship.y + Math.sin(back) * (24 + i * 5),
      Math.cos(back) * 60, Math.sin(back) * 60, 0.5 + i * 0.03, 4.2 - i * 0.1, 'rgba(255,170,80,A)',
    );
  }
  if (kind === 'surface') {
    const planet = sys.planets[0];
    planet.scanned = true;
    game.surface = buildSurface(rng, planet);
    game.surfaceTime = 58;
    game.ship.scanTarget = null;
    game.event = null;
    // Park a relic beacon right beside the rover for the selling shot.
    const relic = game.surface.sites.find((s) => s.kind === 'relic') || game.surface.sites[0];
    relic.kind = 'relic';
    relic.x = 210;
    relic.y = -90;
    game.rover.x = 120;
    game.rover.y = -60;
    game.rover.angle = 0.4;
    for (let i = 0; i < 18; i++) game.tracks.push({ x: 20 + i * 6, y: -30 - i * 2 });
    game.cam.x = game.rover.x;
    game.cam.y = game.rover.y;
    game.mode = 'surface';
    game.prompt = 'Press E to investigate: a buried relay mast';
  }
  if (kind === 'jump') {
    game.ship.scanTarget = null;
    game.event = null;
    game.ship.x = sys.x + 190;
    game.ship.y = sys.y;
    game.cam.x = game.ship.x;
    game.cam.y = game.ship.y;
    openJumpPicker();
    game.mode = 'jump';
  }
  if (kind === 'title') {
    game.ship.scanTarget = null;
    game.event = null;
    // Offset the camera so the ship + worlds sit clear of the title text.
    game.cam.x = game.ship.x + 330;
    game.cam.y = game.ship.y - 140;
    game.mode = 'title';
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw(canvas.width, canvas.height);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
