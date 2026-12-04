// Vela Drifter — Survey of the Hollow Reach.
// A complete space exploration game: fly between twelve star systems, scan
// their worlds, land and drive a rover for samples, and catalogue discoveries
// before the fuel gauge runs dry. Keyboard + mouse, offline, no network.
import { CONFIG } from './config.js';
import { makeRng } from './random.js';
import { createInput } from './input.js';
import { buildWorld, buildSurface, planetPosition } from './world.js';
import { createShip, updateShip, jumpCost, nearestSystem } from './ship.js';
import { createRover, updateRover, siteAt } from './rover.js';
import { drawStarfield, drawSpace, drawSurface, drawMinimap } from './render.js';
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
    stars.push({ x: rng.range(0, 4000), y: rng.range(0, 3000), size: rng.range(1, 2.6), alpha: rng.range(0.25, 0.95), parallax: rng.range(0.05, 0.3) });
  }
  const start = world.systems[0];
  const ship = createShip();
  ship.x = start.x + 160;
  ship.y = start.y;
  start.visited = true;
  return {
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
    upgrades: { tank: false, scanner: false, thruster: false, plating: false },
    won: false,
    ended: false,
  };
}

function addLog(line) {
  game.log.push(line);
  if (game.log.length > 40) game.log.shift();
  statusEl.textContent = line;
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
  game.ship.x = option.system.x + 170;
  game.ship.y = option.system.y;
  game.ship.vx = 0; game.ship.vy = 0;
  option.system.visited = true;
  audio.jump();
  addLog(`Jumped to ${option.system.name} (−${option.cost} fuel). ${option.system.planets.length} worlds await.`);
  game.mode = 'space';
}

function startScan() {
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
}

function land() {
  const { planet, distance } = nearestPlanet();
  if (!planet || !planet.scanned || planet.landed || distance > 120) return;
  game.surface = buildSurface(game.rng, planet);
  game.surfaceTime = CONFIG.surfaceTimeLimit;
  game.rover = createRover();
  game.mode = 'surface';
  audio.landing();
  addLog(`Landed on ${planet.name}. Drive the rover to the markers; lift off from the lander.`);
}

function collectSite(site) {
  site.taken = true;
  if (site.kind === 'sample') {
    game.samples += 1;
    game.credits += CONFIG.sampleValue;
    audio.collect();
    addLog(`Sampled ${site.label} on ${game.surface.planet.name}. +${CONFIG.sampleValue} credits.`);
  } else if (site.kind === 'relic') {
    game.credits += 60;
    audio.discovery();
    addLog(`◆ Relic recovered: ${site.label}. +60 credits.`);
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
  audio.jump();
  addLog(`Lifted off from ${planet.name}. Survey continues.`);
}

function buyUpgrade(key) {
  if (game.upgrades[key]) return;
  const cost = CONFIG.upgradeCost[key];
  if (game.credits < cost) { audio.alarm(); return; }
  game.credits -= cost;
  game.upgrades[key] = true;
  if (key === 'tank') { game.ship.maxFuel += 40; game.ship.fuel += 40; }
  if (key === 'scanner') game.ship.scanRange += 120;
  if (key === 'thruster') game.ship.accel *= 1.4;
  if (key === 'plating') game.ship.hull = Math.min(CONFIG.startHull, game.ship.hull + 40);
  audio.discovery();
  addLog(`Upgrade installed: ${key}. −${cost} credits.`);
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
  // Fuel caches at star systems
  const { system, distance } = currentSystem();
  if (system && system.fuelCache && !system.cacheTaken && distance < 90) {
    system.cacheTaken = true;
    game.ship.fuel = Math.min(game.ship.maxFuel, game.ship.fuel + 30);
    audio.collect();
    addLog(`⛽ Fuel cache at ${system.name}. +30 fuel.`);
  }
  // Prompt
  const near = nearestPlanet();
  if (near.planet && near.distance < 120 && near.planet.scanned && !near.planet.landed) {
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
  updateRover(game.rover, input, game.surface, dt);
  game.cam.x = game.rover.x;
  game.cam.y = game.rover.y;
  game.surfaceTime -= dt;
  const site = siteAt(game.rover, game.surface);
  const atLander = Math.hypot(game.rover.x, game.rover.y) < 60;
  if (site) {
    game.prompt = `Press E to investigate: ${site.kind === 'hazard' ? 'unstable ground?' : site.label}`;
    if (input.justPressed('KeyE')) collectSite(site);
  } else if (atLander) {
    game.prompt = 'Press E to lift off';
    if (input.justPressed('KeyE')) liftOff();
  } else {
    game.prompt = 'Drive to a marker — gold ◆ relics pay best';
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
  if (game.mode === 'jump') {
    for (let i = 0; i < game.jumpOptions.length; i++) {
      if (input.justPressed(`Digit${i + 1}`)) doJump(game.jumpOptions[i]);
    }
    if (input.mouseDown) {
      for (const opt of game.jumpOptions) {
        if (opt.y !== undefined && Math.abs(input.mouseY - (opt.y - 6)) < 16 && Math.abs(input.mouseX - canvas.width / 2) < 220) doJump(opt);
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
  checkEnd();
}

function draw(w, h) {
  if (game.mode === 'title') {
    drawStarfield(ctx, game.stars, game.cam, w, h);
    drawTitle(ctx, w, h);
    return;
  }
  if (game.mode === 'surface' && game.surface) {
    drawSurface(ctx, game, w, h);
  } else {
    drawStarfield(ctx, game.stars, game.cam, w, h);
    drawSpace(ctx, game, w, h);
    drawMinimap(ctx, game, w);
  }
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
// Screenshot harness hook: ?shot=space|surface|jump stages a rich mid-voyage frame.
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
  game.ship.x = sys.x + 60;
  game.ship.y = sys.y + 40;
  game.ship.angle = -0.5;
  game.ship.thrusting = true;
  game.cam.x = game.ship.x;
  game.cam.y = game.ship.y;
  if (kind === 'surface') {
    const planet = sys.planets[0];
    planet.scanned = true;
    game.surface = buildSurface(rng, planet);
    game.surfaceTime = 58;
    game.rover.x = 120;
    game.rover.y = -60;
    game.rover.angle = 0.4;
    game.cam.x = game.rover.x;
    game.cam.y = game.rover.y;
    game.mode = 'surface';
  }
  if (kind === 'jump') {
    game.ship.x = sys.x + 170;
    game.ship.y = sys.y;
    game.cam.x = game.ship.x;
    game.cam.y = game.ship.y;
    openJumpPicker();
    game.mode = 'jump';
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
