// The survey ship: drift physics, jumps between systems, scanning.
import { CONFIG } from './config.js';

export function createShip() {
  return {
    x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: CONFIG.startFuel,
    maxFuel: CONFIG.maxFuel,
    hull: CONFIG.startHull,
    thrusting: false,
    scanTarget: null,
    scanProgress: 0,
    scanRange: CONFIG.scanRange,
    accel: CONFIG.shipAccel,
  };
}

export function updateShip(ship, input, dt) {
  let ax = 0, ay = 0;
  if (input.down('KeyW') || input.down('ArrowUp')) ay -= 1;
  if (input.down('KeyS') || input.down('ArrowDown')) ay += 1;
  if (input.down('KeyA') || input.down('ArrowLeft')) ax -= 1;
  if (input.down('KeyD') || input.down('ArrowRight')) ax += 1;
  const len = Math.hypot(ax, ay);
  ship.thrusting = len > 0 && ship.fuel > 0;
  if (ship.thrusting) {
    ax /= len; ay /= len;
    ship.vx += ax * ship.accel * dt;
    ship.vy += ay * ship.accel * dt;
    ship.fuel = Math.max(0, ship.fuel - dt * 1.1);
    ship.angle = Math.atan2(ay, ax);
  }
  const damp = Math.pow(1 - CONFIG.shipDamping * 0.12, dt * 60);
  ship.vx *= damp;
  ship.vy *= damp;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.shipMaxSpeed) {
    ship.vx = (ship.vx / speed) * CONFIG.shipMaxSpeed;
    ship.vy = (ship.vy / speed) * CONFIG.shipMaxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  const r = Math.hypot(ship.x, ship.y);
  const maxR = CONFIG.worldRadius + 500;
  if (r > maxR) {
    ship.x = (ship.x / r) * maxR;
    ship.y = (ship.y / r) * maxR;
    ship.vx *= 0.4; ship.vy *= 0.4;
  }
}

export function jumpCost(from, to) {
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  return Math.ceil(CONFIG.jumpBaseFuel + d * CONFIG.jumpFuelPerUnit);
}

export function nearestSystem(world, x, y) {
  let best = null, bestD = Infinity;
  for (const s of world.systems) {
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return { system: best, distance: bestD };
}
