// Surface rover: drive the landing site, sample the planet, beat the clock.
import { CONFIG } from './config.js';

export function createRover() {
  return { x: 0, y: 0, angle: 0, moving: false };
}

export function updateRover(rover, input, surface, dt) {
  let ax = 0, ay = 0;
  if (input.down('KeyW') || input.down('ArrowUp')) ay -= 1;
  if (input.down('KeyS') || input.down('ArrowDown')) ay += 1;
  if (input.down('KeyA') || input.down('ArrowLeft')) ax -= 1;
  if (input.down('KeyD') || input.down('ArrowRight')) ax += 1;
  const len = Math.hypot(ax, ay);
  rover.moving = len > 0;
  if (rover.moving) {
    ax /= len; ay /= len;
    rover.x += ax * CONFIG.roverSpeed * dt;
    rover.y += ay * CONFIG.roverSpeed * dt;
    rover.angle = Math.atan2(ay, ax);
  }
  rover.x = Math.max(-surface.width / 2, Math.min(surface.width / 2, rover.x));
  rover.y = Math.max(-surface.height / 2, Math.min(surface.height / 2, rover.y));
  for (const rock of surface.rocks) {
    const d = Math.hypot(rover.x - rock.x, rover.y - rock.y);
    if (d < rock.r + 10 && d > 0.001) {
      rover.x = rock.x + ((rover.x - rock.x) / d) * (rock.r + 10);
      rover.y = rock.y + ((rover.y - rock.y) / d) * (rock.r + 10);
    }
  }
}

export function siteAt(rover, surface) {
  for (const site of surface.sites) {
    if (!site.taken && Math.hypot(rover.x - site.x, rover.y - site.y) < 34) return site;
  }
  return null;
}
