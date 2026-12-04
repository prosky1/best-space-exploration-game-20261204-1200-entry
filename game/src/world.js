// The Hollow Reach: twelve star systems, each with worlds worth a survey.
// Maximized edition: bigger worlds with moons and rings, asteroid belts,
// cratered surfaces with distant mountain silhouettes.
import { CONFIG } from './config.js';

const STAR_NAMES = ['Vela', 'Ostra', 'Minnow', 'Hark', 'Tessel', 'Rook', 'Ilya', 'Bruma', 'Cinder', 'Sable', 'Ondine', 'Fallow'];
const WORLD_SUFFIX = ['Prime', 'Minor', 'Reach', 'Deep', 'Verge', 'Spire', 'Shoal', 'Crown'];
const WORLD_KINDS = [
  { kind: 'ocean', color: '#2e7fd9', glow: '#7fd0ff', trait: 'global shallow seas' },
  { kind: 'desert', color: '#d99a4e', glow: '#ffd9a0', trait: 'glass-dune basins' },
  { kind: 'jungle', color: '#3fae6a', glow: '#a5ffb8', trait: 'canopy rivers' },
  { kind: 'ice', color: '#bfe9ff', glow: '#ffffff', trait: 'fractured ice shelves' },
  { kind: 'volcanic', color: '#e0563a', glow: '#ffb37f', trait: 'slow lava rivers' },
  { kind: 'crystal', color: '#9a6ee0', glow: '#d8bfff', trait: 'quartz highlands' },
];
const FINDINGS = [
  'glass fern colonies', 'a buried relay mast', 'singing basalt columns', 'fossil tide-lines',
  'a warm brine spring', 'obsidian ring shards', 'lichen that glows at dusk', 'a hollowed mesa',
  'amber storm deposits', 'a chain of sinkhole lakes', 'ironwood groves', 'a dormant geyser field',
  'crystal chorus caves', 'magnetic sand ripples', 'a fallen survey beacon', 'pale coral terraces',
];

function buildMoons(rng, planetRadius) {
  const count = rng.chance(0.45) ? rng.int(1, 2) : 0;
  const moons = [];
  for (let m = 0; m < count; m++) {
    moons.push({
      orbit: planetRadius + rng.range(16, 30) + m * 18,
      radius: rng.range(4, 8),
      phase: rng.range(0, Math.PI * 2),
      speed: rng.range(0.35, 0.8),
      color: rng.pick(['#c9d4e6', '#e6d9c9', '#aebfd6', '#d9c9e6']),
    });
  }
  return moons;
}

function buildBelt(rng) {
  if (!rng.chance(0.55)) return null;
  const rocks = [];
  const count = rng.int(26, 44);
  for (let i = 0; i < count; i++) {
    rocks.push({
      angle: rng.range(0, Math.PI * 2),
      jitter: rng.range(-16, 16),
      size: rng.range(2.5, 6.5),
      shade: rng.range(0.35, 0.85),
      spin: rng.range(0, Math.PI * 2),
    });
  }
  return { radius: rng.range(230, 330), rocks };
}

export function buildWorld(rng) {
  const systems = [];
  for (let i = 0; i < CONFIG.systemCount; i++) {
    const angle = (i / CONFIG.systemCount) * Math.PI * 2 + rng.range(-0.2, 0.2);
    const dist = rng.range(300, CONFIG.worldRadius);
    const x = Math.cos(angle) * dist;
    const y = Math.sin(angle) * dist;
    const planets = [];
    const planetCount = rng.int(1, 3);
    for (let p = 0; p < planetCount; p++) {
      const kind = WORLD_KINDS[rng.int(0, WORLD_KINDS.length - 1)];
      const radius = rng.range(26, 46);
      planets.push({
        name: `${STAR_NAMES[i]} ${WORLD_SUFFIX[p]}`,
        kind: kind.kind,
        color: kind.color,
        glow: kind.glow,
        trait: kind.trait,
        orbit: 110 + p * 90 + rng.range(-14, 14),
        radius,
        phase: rng.range(0, Math.PI * 2),
        scanned: false,
        landed: false,
        ring: rng.chance(0.35),
        moons: buildMoons(rng, radius),
        textureSeed: Math.floor(rng.range(1, 100000)),
        finding: FINDINGS[rng.int(0, FINDINGS.length - 1)],
        x: 0, y: 0,
      });
    }
    systems.push({
      name: STAR_NAMES[i],
      x, y,
      starRadius: rng.range(14, 24),
      starColor: rng.pick(['#ffd98a', '#ffb37f', '#bfe3ff', '#fff3c4']),
      planets,
      belt: buildBelt(rng),
      visited: false,
      fuelCache: rng.chance(0.45),
    });
  }
  return { systems };
}

export function planetPosition(system, planet, t) {
  const a = planet.phase + t * 0.05;
  planet.x = system.x + Math.cos(a) * planet.orbit;
  planet.y = system.y + Math.sin(a) * planet.orbit;
  return planet;
}

export function moonPosition(planet, moon, t) {
  const a = moon.phase + t * moon.speed;
  return { x: planet.x + Math.cos(a) * moon.orbit, y: planet.y + Math.sin(a) * moon.orbit * 0.82 };
}

export function buildSurface(rng, planet) {
  const sites = [];
  for (let i = 0; i < CONFIG.sitesPerSurface; i++) {
    sites.push({
      x: rng.range(-900, 900),
      y: rng.range(-520, 520),
      kind: rng.pick(['sample', 'sample', 'relic', 'fuel', 'hazard']),
      taken: false,
      label: rng.pick(FINDINGS),
    });
  }
  const rocks = [];
  for (let i = 0; i < 46; i++) rocks.push({ x: rng.range(-1000, 1000), y: rng.range(-580, 580), r: rng.range(7, 30) });
  const craters = [];
  for (let i = 0; i < 10; i++) craters.push({ x: rng.range(-1000, 1000), y: rng.range(-580, 580), r: rng.range(28, 74) });
  const speckles = [];
  for (let i = 0; i < 420; i++) speckles.push({ x: rng.range(-1000, 1000), y: rng.range(-580, 580), r: rng.range(1, 3.4), dark: rng.chance(0.6) });
  const mountains = [];
  for (let i = 0; i < 14; i++) mountains.push({ x: -1100 + i * 165 + rng.range(-40, 40), h: rng.range(60, 150), w: rng.range(120, 220) });
  return { planet, sites, rocks, craters, speckles, mountains, width: 2000, height: 1160 };
}
