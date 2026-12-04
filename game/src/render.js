// Canvas rendering: starfield, systems, planets, the ship, surfaces, the rover.
import { CONFIG } from './config.js';
import { planetPosition } from './world.js';

export function drawStarfield(ctx, stars, cam, w, h) {
  ctx.fillStyle = '#05070d';
  ctx.fillRect(0, 0, w, h);
  // Faint nebula wash so deep space reads as a place, not a void.
  const nebulae = [
    { x: 600, y: 300, r: 420, color: 'rgba(70,40,140,0.16)' },
    { x: 2400, y: 1200, r: 520, color: 'rgba(20,90,140,0.14)' },
    { x: 1400, y: 2400, r: 460, color: 'rgba(140,50,80,0.10)' },
    { x: -800, y: 1600, r: 480, color: 'rgba(30,110,110,0.12)' },
  ];
  for (const neb of nebulae) {
    const px = neb.x - cam.x * 0.08;
    const py = neb.y - cam.y * 0.08;
    const grad = ctx.createRadialGradient(px, py, 0, px, py, neb.r);
    grad.addColorStop(0, neb.color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(px - neb.r, py - neb.r, neb.r * 2, neb.r * 2);
  }
  for (const s of stars) {
    const px = ((s.x - cam.x * s.parallax) % (w + 40) + w + 40) % (w + 40) - 20;
    const py = ((s.y - cam.y * s.parallax) % (h + 40) + h + 40) % (h + 40) - 20;
    ctx.fillStyle = `rgba(200,220,255,${s.alpha})`;
    ctx.fillRect(px, py, s.size, s.size);
  }
}

function toScreen(cam, w, h, x, y) {
  return { x: x - cam.x + w / 2, y: y - cam.y + h / 2 };
}

export function drawSpace(ctx, game, w, h) {
  const { world, ship, cam, t } = game;
  for (const system of world.systems) {
    const sp = toScreen(cam, w, h, system.x, system.y);
    if (sp.x < -400 || sp.x > w + 400 || sp.y < -400 || sp.y > h + 400) continue;
    // Orbit rings
    for (const planet of system.planets) {
      ctx.strokeStyle = 'rgba(120,160,255,0.16)';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, planet.orbit, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Star glow
    const glow = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, system.starRadius * 4);
    glow.addColorStop(0, system.starColor);
    glow.addColorStop(0.35, 'rgba(255,210,130,0.35)');
    glow.addColorStop(1, 'rgba(255,210,130,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, system.starRadius * 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = system.starColor;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, system.starRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(220,235,255,0.9)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(system.name.toUpperCase(), sp.x, sp.y - system.starRadius - 12);
    if (system.fuelCache && !system.cacheTaken) {
      ctx.fillStyle = '#ffd166';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText('⛽ cache', sp.x, sp.y + system.starRadius + 18);
    }
    // Planets
    for (const planet of system.planets) {
      planetPosition(system, planet, t);
      const pp = toScreen(cam, w, h, planet.x, planet.y);
      const grad = ctx.createRadialGradient(pp.x - planet.radius * 0.4, pp.y - planet.radius * 0.4, 2, pp.x, pp.y, planet.radius);
      grad.addColorStop(0, planet.glow);
      grad.addColorStop(0.6, planet.color);
      grad.addColorStop(1, 'rgba(0,0,0,0.55)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(pp.x, pp.y, planet.radius, 0, Math.PI * 2);
      ctx.fill();
      if (planet.scanned) {
        ctx.strokeStyle = planet.landed ? '#7CFFB2' : '#8fd0ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pp.x, pp.y, planet.radius + 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 1;
      }
      ctx.fillStyle = 'rgba(230,240,255,0.85)';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(planet.name, pp.x, pp.y - planet.radius - 8);
    }
  }
  // Scan ring
  if (ship.scanTarget) {
    const sp = toScreen(cam, w, h, ship.x, ship.y);
    ctx.strokeStyle = 'rgba(140,220,255,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 40 + ship.scanProgress * 60, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  drawShip(ctx, game, w, h);
}

function drawShip(ctx, game, w, h) {
  const { ship, cam } = game;
  const p = toScreen(cam, w, h, ship.x, ship.y);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flame = 16 + Math.random() * 10;
    const grad = ctx.createLinearGradient(-14, 0, -14 - flame, 0);
    grad.addColorStop(0, '#ffd166');
    grad.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-13, -5);
    ctx.lineTo(-14 - flame, 0);
    ctx.lineTo(-13, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a survey dart with a sensor dome — the Vela Drifter silhouette
  ctx.fillStyle = '#dfe9f5';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(2, -9);
  ctx.lineTo(-12, -7);
  ctx.lineTo(-16, 0);
  ctx.lineTo(-12, 7);
  ctx.lineTo(2, 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3a6fd8';
  ctx.beginPath();
  ctx.arc(6, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff8a5c';
  ctx.fillRect(-14, -11, 8, 3);
  ctx.fillRect(-14, 8, 8, 3);
  ctx.restore();
}

export function drawSurface(ctx, game, w, h) {
  const { surface, rover, cam } = game;
  const planet = surface.planet;
  ctx.fillStyle = planet.color;
  ctx.fillRect(0, 0, w, h);
  const shade = ctx.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, 'rgba(255,255,255,0.18)');
  shade.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);
  for (const rock of surface.rocks) {
    const p = toScreen(cam, w, h, rock.x, rock.y);
    if (p.x < -60 || p.x > w + 60 || p.y < -60 || p.y > h + 60) continue;
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, rock.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    ctx.arc(p.x - rock.r * 0.3, p.y - rock.r * 0.3, rock.r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const site of surface.sites) {
    if (site.taken) continue;
    const p = toScreen(cam, w, h, site.x, site.y);
    const pulse = 12 + Math.sin(game.t * 3) * 3;
    const color = site.kind === 'relic' ? '#ffd166' : site.kind === 'fuel' ? '#ffb37f' : site.kind === 'hazard' ? '#ff5c5c' : '#7CFFB2';
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(10,16,28,0.9)';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(site.kind === 'relic' ? '◆' : site.kind === 'fuel' ? '⛽' : site.kind === 'hazard' ? '!' : '✦', p.x, p.y + 4);
  }
  // Lander + rover
  const lp = toScreen(cam, w, h, 0, 0);
  ctx.fillStyle = '#dfe9f5';
  ctx.fillRect(lp.x - 22, lp.y - 14, 44, 28);
  ctx.fillStyle = '#3a6fd8';
  ctx.fillRect(lp.x - 22, lp.y - 14, 44, 8);
  ctx.fillStyle = 'rgba(10,16,28,0.85)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('LANDER — return here to lift off (E)', lp.x, lp.y - 22);
  const rp = toScreen(cam, w, h, rover.x, rover.y);
  ctx.save();
  ctx.translate(rp.x, rp.y);
  ctx.rotate(rover.angle);
  ctx.fillStyle = '#f2f6ff';
  ctx.fillRect(-12, -8, 24, 16);
  ctx.fillStyle = '#222a38';
  ctx.fillRect(-13, -11, 7, 5);
  ctx.fillRect(6, -11, 7, 5);
  ctx.fillRect(-13, 6, 7, 5);
  ctx.fillRect(6, 6, 7, 5);
  ctx.fillStyle = '#ff8a5c';
  ctx.fillRect(2, -3, 8, 6);
  ctx.restore();
}

export function drawMinimap(ctx, game, w) {
  const { world, ship } = game;
  const size = 150;
  const x0 = w - size - 16;
  const y0 = 16;
  const scale = size / (CONFIG.worldRadius * 2.4);
  ctx.fillStyle = 'rgba(8,14,28,0.82)';
  ctx.strokeStyle = 'rgba(140,180,255,0.5)';
  ctx.beginPath();
  ctx.roundRect(x0, y0, size, size, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(220,235,255,0.9)';
  ctx.font = '10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HOLLOW REACH', x0 + 8, y0 + 14);
  for (const s of world.systems) {
    const px = x0 + size / 2 + s.x * scale;
    const py = y0 + size / 2 + s.y * scale;
    ctx.fillStyle = s.starColor;
    ctx.beginPath();
    ctx.arc(px, py, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  const sx = x0 + size / 2 + ship.x * scale;
  const sy = y0 + size / 2 + ship.y * scale;
  ctx.fillStyle = '#7CFFB2';
  ctx.beginPath();
  ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(124,255,178,0.6)';
  ctx.beginPath();
  ctx.arc(sx, sy, 7, 0, Math.PI * 2);
  ctx.stroke();
}
