// Canvas rendering: starfield, systems, textured planets, the ship with its
// engine trail, scan beams, jump streaks, events, surfaces and the rover.
import { CONFIG } from './config.js';
import { planetPosition, moonPosition } from './world.js';

function toScreen(cam, w, h, x, y) {
  return { x: x - cam.x + w / 2, y: y - cam.y + h / 2 };
}

// Small deterministic hash so planet textures are stable frame to frame.
function hash(n) {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function drawStarfield(ctx, stars, cam, w, h, t) {
  ctx.fillStyle = '#05070d';
  ctx.fillRect(0, 0, w, h);
  // Layered nebula: a wide wash plus a brighter core, so deep space glows.
  const nebulae = [
    { x: 600, y: 300, r: 520, color: 'rgba(90,50,170,0.20)', core: 'rgba(150,90,255,0.16)' },
    { x: 2400, y: 1200, r: 640, color: 'rgba(25,110,170,0.18)', core: 'rgba(70,170,255,0.14)' },
    { x: 1400, y: 2400, r: 560, color: 'rgba(170,60,100,0.14)', core: 'rgba(255,110,150,0.10)' },
    { x: -800, y: 1600, r: 580, color: 'rgba(35,140,140,0.16)', core: 'rgba(80,230,200,0.10)' },
    { x: 3200, y: -400, r: 480, color: 'rgba(60,80,190,0.16)', core: 'rgba(120,150,255,0.12)' },
  ];
  for (const neb of nebulae) {
    const px = neb.x - cam.x * 0.08;
    const py = neb.y - cam.y * 0.08;
    let grad = ctx.createRadialGradient(px, py, 0, px, py, neb.r);
    grad.addColorStop(0, neb.color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(px - neb.r, py - neb.r, neb.r * 2, neb.r * 2);
    grad = ctx.createRadialGradient(px, py, 0, px, py, neb.r * 0.45);
    grad.addColorStop(0, neb.core);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(px - neb.r * 0.45, py - neb.r * 0.45, neb.r * 0.9, neb.r * 0.9);
  }
  for (const s of stars) {
    const px = ((s.x - cam.x * s.parallax) % (w + 40) + w + 40) % (w + 40) - 20;
    const py = ((s.y - cam.y * s.parallax) % (h + 40) + h + 40) % (h + 40) - 20;
    const twinkle = 0.72 + 0.28 * Math.sin(t * (1.2 + s.parallax * 5) + s.x * 0.13 + s.y * 0.07);
    ctx.fillStyle = `rgba(205,225,255,${(s.alpha * twinkle).toFixed(3)})`;
    ctx.fillRect(px, py, s.size, s.size);
    if (s.size > 2.1) {
      ctx.fillStyle = `rgba(180,210,255,${(s.alpha * twinkle * 0.35).toFixed(3)})`;
      ctx.fillRect(px - s.size * 1.6, py + s.size * 0.35, s.size * 4.2, 1);
      ctx.fillRect(px + s.size * 0.35, py - s.size * 1.6, 1, s.size * 4.2);
    }
  }
}

function drawBelt(ctx, system, sp, t) {
  if (!system.belt) return;
  ctx.strokeStyle = 'rgba(170,160,140,0.10)';
  ctx.beginPath();
  ctx.arc(sp.x, sp.y, system.belt.radius, 0, Math.PI * 2);
  ctx.stroke();
  for (const rock of system.belt.rocks) {
    const a = rock.angle + t * 0.012;
    const r = system.belt.radius + rock.jitter;
    const x = sp.x + Math.cos(a) * r;
    const y = sp.y + Math.sin(a) * r;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rock.spin + t * 0.05);
    ctx.fillStyle = `rgba(${150 + rock.shade * 60},${140 + rock.shade * 50},${120 + rock.shade * 40},0.9)`;
    ctx.beginPath();
    ctx.moveTo(-rock.size, 0);
    ctx.lineTo(-rock.size * 0.3, -rock.size * 0.8);
    ctx.lineTo(rock.size * 0.9, -rock.size * 0.3);
    ctx.lineTo(rock.size * 0.5, rock.size * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

// Per-kind surface detail, clipped to the planet disc. Light comes from the
// upper left; the terminator gradient is applied afterwards.
function drawPlanetTexture(ctx, planet, px, py, t) {
  const r = planet.radius;
  const seed = planet.textureSeed;
  ctx.save();
  ctx.beginPath();
  ctx.arc(px, py, r, 0, Math.PI * 2);
  ctx.clip();
  if (planet.kind === 'ocean') {
    for (let i = 0; i < 5; i++) {
      const y = py - r + (i + 0.5) * (r * 2 / 5) + Math.sin(seed + i) * 3;
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(0,40,110,0.16)';
      ctx.fillRect(px - r, y - r * 0.09, r * 2, r * 0.18);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 4; i++) {
      const cx = px - r * 0.6 + hash(seed + i * 7) * r * 1.2;
      const cy = py - r * 0.5 + hash(seed + i * 13) * r;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 0.34, r * 0.09, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(px, py - r * 0.94, r * 0.5, r * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (planet.kind === 'desert') {
    ctx.strokeStyle = 'rgba(120,70,20,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const y = py - r * 0.8 + i * r * 0.32;
      ctx.beginPath();
      ctx.moveTo(px - r, y);
      ctx.quadraticCurveTo(px, y - r * 0.18 - hash(seed + i) * r * 0.1, px + r, y);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,240,200,0.25)';
    ctx.beginPath();
    ctx.ellipse(px - r * 0.3, py - r * 0.3, r * 0.5, r * 0.22, -0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (planet.kind === 'jungle') {
    for (let i = 0; i < 9; i++) {
      const cx = px - r * 0.75 + hash(seed + i * 3) * r * 1.5;
      const cy = py - r * 0.75 + hash(seed + i * 11) * r * 1.5;
      ctx.fillStyle = i % 2 ? 'rgba(20,90,40,0.35)' : 'rgba(140,255,170,0.22)';
      ctx.beginPath();
      ctx.arc(cx, cy, r * (0.16 + hash(seed + i) * 0.14), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(140,220,255,0.5)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(px - r * 0.8, py + r * 0.5);
    ctx.bezierCurveTo(px - r * 0.2, py - r * 0.1, px + r * 0.3, py + r * 0.2, px + r * 0.8, py - r * 0.4);
    ctx.stroke();
  } else if (planet.kind === 'ice') {
    ctx.strokeStyle = 'rgba(90,150,210,0.55)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 7; i++) {
      const sx = px - r * 0.8 + hash(seed + i * 5) * r * 1.6;
      const sy = py - r * 0.8 + hash(seed + i * 17) * r * 1.6;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (hash(seed + i * 23) - 0.5) * r * 0.9, sy + (hash(seed + i * 29) - 0.5) * r * 0.9);
      ctx.lineTo(sx + (hash(seed + i * 31) - 0.5) * r * 1.2, sy + (hash(seed + i * 37) - 0.5) * r * 1.2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.ellipse(px, py - r * 0.9, r * 0.62, r * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (planet.kind === 'volcanic') {
    ctx.fillStyle = 'rgba(40,14,10,0.45)';
    for (let i = 0; i < 6; i++) {
      const cx = px - r * 0.7 + hash(seed + i * 7) * r * 1.4;
      const cy = py - r * 0.7 + hash(seed + i * 19) * r * 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, r * (0.2 + hash(seed + i) * 0.18), 0, Math.PI * 2);
      ctx.fill();
    }
    const pulse = 0.65 + 0.35 * Math.sin(t * 2 + seed);
    ctx.strokeStyle = `rgba(255,${Math.floor(120 + pulse * 70)},40,${pulse.toFixed(2)})`;
    ctx.lineWidth = 2.2;
    ctx.shadowColor = 'rgba(255,110,30,0.9)';
    ctx.shadowBlur = 8;
    for (let i = 0; i < 5; i++) {
      const sx = px - r * 0.8 + hash(seed + i * 41) * r * 1.6;
      const sy = py - r * 0.8 + hash(seed + i * 43) * r * 1.6;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (hash(seed + i * 47) - 0.5) * r, sy + (hash(seed + i * 53) - 0.5) * r);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
  } else if (planet.kind === 'crystal') {
    for (let i = 0; i < 8; i++) {
      const cx = px - r * 0.7 + hash(seed + i * 3) * r * 1.4;
      const cy = py - r * 0.7 + hash(seed + i * 11) * r * 1.4;
      const s = r * (0.14 + hash(seed + i) * 0.16);
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.28)' : 'rgba(70,40,140,0.30)';
      ctx.beginPath();
      ctx.moveTo(cx, cy - s);
      ctx.lineTo(cx + s * 0.8, cy + s * 0.6);
      ctx.lineTo(cx - s * 0.8, cy + s * 0.6);
      ctx.closePath();
      ctx.fill();
    }
    const tw = 0.5 + 0.5 * Math.sin(t * 3 + seed);
    ctx.fillStyle = `rgba(255,255,255,${(0.35 + tw * 0.4).toFixed(2)})`;
    for (let i = 0; i < 3; i++) {
      const cx = px - r * 0.5 + hash(seed + i * 61) * r;
      const cy = py - r * 0.5 + hash(seed + i * 67) * r;
      ctx.fillRect(cx - 1, cy - 5, 2, 10);
      ctx.fillRect(cx - 5, cy - 1, 10, 2);
    }
  }
  // Terminator: night side lower right.
  const term = ctx.createLinearGradient(px - r * 0.5, py - r * 0.5, px + r, py + r);
  term.addColorStop(0, 'rgba(0,0,0,0)');
  term.addColorStop(0.62, 'rgba(0,0,0,0.12)');
  term.addColorStop(1, 'rgba(0,0,0,0.62)');
  ctx.fillStyle = term;
  ctx.fillRect(px - r, py - r, r * 2, r * 2);
  ctx.restore();
}

function drawPlanet(ctx, planet, pp, t) {
  const r = planet.radius;
  // Ring back half
  if (planet.ring) {
    ctx.strokeStyle = 'rgba(230,215,170,0.55)';
    ctx.lineWidth = Math.max(3, r * 0.14);
    ctx.beginPath();
    ctx.ellipse(pp.x, pp.y, r * 1.85, r * 0.52, -0.35, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
  // Atmosphere rim
  const atm = ctx.createRadialGradient(pp.x, pp.y, r * 0.85, pp.x, pp.y, r * 1.22);
  atm.addColorStop(0, 'rgba(0,0,0,0)');
  atm.addColorStop(0.8, planet.glow + '55');
  atm.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = atm;
  ctx.beginPath();
  ctx.arc(pp.x, pp.y, r * 1.22, 0, Math.PI * 2);
  ctx.fill();
  // Body
  const grad = ctx.createRadialGradient(pp.x - r * 0.4, pp.y - r * 0.4, 2, pp.x, pp.y, r);
  grad.addColorStop(0, planet.glow);
  grad.addColorStop(0.55, planet.color);
  grad.addColorStop(1, planet.color);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(pp.x, pp.y, r, 0, Math.PI * 2);
  ctx.fill();
  drawPlanetTexture(ctx, planet, pp.x, pp.y, t);
  // Ring front half
  if (planet.ring) {
    ctx.strokeStyle = 'rgba(245,232,190,0.85)';
    ctx.lineWidth = Math.max(3, r * 0.14);
    ctx.beginPath();
    ctx.ellipse(pp.x, pp.y, r * 1.85, r * 0.52, -0.35, 0, Math.PI);
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  // Moons
  for (const moon of planet.moons) {
    const mp = moonPosition(planet, moon, t);
    const ms = { x: mp.x - (planet.x - pp.x), y: mp.y - (planet.y - pp.y) };
    const mg = ctx.createRadialGradient(ms.x - moon.radius * 0.4, ms.y - moon.radius * 0.4, 1, ms.x, ms.y, moon.radius);
    mg.addColorStop(0, '#ffffff');
    mg.addColorStop(0.5, moon.color);
    mg.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(ms.x, ms.y, moon.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawSpace(ctx, game, w, h) {
  const { world, ship, cam, t } = game;
  for (const system of world.systems) {
    const sp = toScreen(cam, w, h, system.x, system.y);
    if (sp.x < -700 || sp.x > w + 700 || sp.y < -700 || sp.y > h + 700) continue;
    drawBelt(ctx, system, sp, t);
    for (const planet of system.planets) {
      ctx.strokeStyle = 'rgba(120,160,255,0.15)';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, planet.orbit, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Star glow, layered
    let glow = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, system.starRadius * 5.5);
    glow.addColorStop(0, system.starColor);
    glow.addColorStop(0.3, 'rgba(255,210,130,0.32)');
    glow.addColorStop(1, 'rgba(255,210,130,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, system.starRadius * 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = system.starColor;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, system.starRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(sp.x - system.starRadius * 0.25, sp.y - system.starRadius * 0.25, system.starRadius * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(220,235,255,0.92)';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(system.name.toUpperCase(), sp.x, sp.y - system.starRadius - 14);
    if (system.fuelCache && !system.cacheTaken) {
      ctx.fillStyle = '#ffd166';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText('⛽ cache', sp.x, sp.y + system.starRadius + 20);
    }
    for (const planet of system.planets) {
      planetPosition(system, planet, t);
      const pp = toScreen(cam, w, h, planet.x, planet.y);
      if (pp.x < -160 || pp.x > w + 160 || pp.y < -160 || pp.y > h + 160) continue;
      drawPlanet(ctx, planet, pp, t);
      if (planet.scanned) {
        ctx.strokeStyle = planet.landed ? '#7CFFB2' : '#8fd0ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pp.x, pp.y, planet.radius + 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 1;
      }
      ctx.fillStyle = 'rgba(230,240,255,0.9)';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText(planet.name, pp.x, pp.y - planet.radius - 10);
    }
  }
  // Scan beam + pulses + progress arc
  if (ship.scanTarget) {
    const planet = ship.scanTarget;
    const sp = toScreen(cam, w, h, ship.x, ship.y);
    const pp = toScreen(cam, w, h, planet.x, planet.y);
    const beam = ctx.createLinearGradient(sp.x, sp.y, pp.x, pp.y);
    beam.addColorStop(0, 'rgba(140,220,255,0.85)');
    beam.addColorStop(1, 'rgba(140,220,255,0.15)');
    ctx.strokeStyle = beam;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sp.x, sp.y);
    ctx.lineTo(pp.x, pp.y);
    ctx.stroke();
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const phase = (t * 0.7 + i / 3) % 1;
      ctx.strokeStyle = `rgba(140,220,255,${(0.55 * (1 - phase)).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pp.x, pp.y, planet.radius + 6 + phase * 46, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = '#8fd0ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(pp.x, pp.y, planet.radius + 12, -Math.PI / 2, -Math.PI / 2 + ship.scanProgress * Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.fillStyle = '#cfeaff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`SCANNING ${Math.floor(ship.scanProgress * 100)}%`, pp.x, pp.y + planet.radius + 32);
  }
  drawEvent(ctx, game, w, h);
  drawParticles(ctx, game, w, h);
  drawShip(ctx, game, w, h);
  if (game.jumpFx > 0) drawJumpStreaks(ctx, game, w, h);
}

function drawEvent(ctx, game, w, h) {
  const ev = game.event;
  if (!ev) return;
  const p = toScreen(game.cam, w, h, ev.x, ev.y);
  if (ev.kind === 'derelict') {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ev.angle);
    ctx.fillStyle = '#8a94a6';
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(6, -11);
    ctx.lineTo(-18, -8);
    ctx.lineTo(-24, 2);
    ctx.lineTo(-10, 10);
    ctx.lineTo(8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(20,26,40,0.8)';
    ctx.fillRect(-6, -5, 14, 9);
    ctx.restore();
    const blink = Math.sin(game.t * 4) > 0;
    ctx.fillStyle = blink ? '#ff5c5c' : 'rgba(255,92,92,0.25)';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 16, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd9d9';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DERELICT — fly close + F to salvage', p.x, p.y + 34);
  } else if (ev.kind === 'comet') {
    const tail = ctx.createLinearGradient(p.x, p.y, p.x - ev.vx * 1.6, p.y - ev.vy * 1.6);
    tail.addColorStop(0, 'rgba(180,240,255,0.9)');
    tail.addColorStop(1, 'rgba(180,240,255,0)');
    ctx.strokeStyle = tail;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - ev.vx * 1.6, p.y - ev.vy * 1.6);
    ctx.stroke();
    ctx.lineWidth = 1;
    const head = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 12);
    head.addColorStop(0, '#ffffff');
    head.addColorStop(0.5, '#aee6ff');
    head.addColorStop(1, 'rgba(174,230,255,0)');
    ctx.fillStyle = head;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dff4ff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('COMET — scan it (F) before it leaves', p.x, p.y + 30);
  }
}

function drawParticles(ctx, game, w, h) {
  for (const pt of game.particles) {
    const p = toScreen(game.cam, w, h, pt.x, pt.y);
    const a = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color.replace('A', a.toFixed(2));
    ctx.beginPath();
    ctx.arc(p.x, p.y, pt.size * a + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawJumpStreaks(ctx, game, w, h) {
  const p = toScreen(game.cam, w, h, game.ship.x, game.ship.y);
  const fade = game.jumpFx;
  ctx.save();
  ctx.strokeStyle = `rgba(170,220,255,${(0.8 * fade).toFixed(2)})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + hash(i * 7) * 0.3;
    const r0 = 30 + hash(i * 13) * 40;
    const r1 = r0 + 90 + hash(i * 19) * 160 * fade;
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(a) * r0, p.y + Math.sin(a) * r0);
    ctx.lineTo(p.x + Math.cos(a) * r1, p.y + Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.fillStyle = `rgba(200,235,255,${(0.35 * fade).toFixed(2)})`;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 60 + (1 - fade) * 160, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = 1;
}

function drawShip(ctx, game, w, h) {
  const { ship, cam } = game;
  const p = toScreen(cam, w, h, ship.x, ship.y);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.angle);
  ctx.scale(1.55, 1.55);
  if (ship.thrusting) {
    const flame = 16 + Math.random() * 10;
    const grad = ctx.createLinearGradient(-14, 0, -14 - flame, 0);
    grad.addColorStop(0, '#ffd166');
    grad.addColorStop(0.5, 'rgba(255,140,60,0.8)');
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
  const hull = ctx.createLinearGradient(0, -10, 0, 10);
  hull.addColorStop(0, '#f4f9ff');
  hull.addColorStop(0.5, '#dfe9f5');
  hull.addColorStop(1, '#9fb4cc');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(3, -10);
  ctx.lineTo(-13, -8);
  ctx.lineTo(-17, 0);
  ctx.lineTo(-13, 8);
  ctx.lineTo(3, 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,50,90,0.5)';
  ctx.stroke();
  ctx.fillStyle = '#3a6fd8';
  ctx.beginPath();
  ctx.arc(6, 0, 4.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  ctx.arc(4.5, -1.5, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff8a5c';
  ctx.fillRect(-15, -12, 9, 3.5);
  ctx.fillRect(-15, 8.5, 9, 3.5);
  ctx.fillStyle = '#2c3e5e';
  ctx.fillRect(-6, -2.5, 6, 5);
  ctx.restore();
  // Name tag
  ctx.fillStyle = 'rgba(220,235,255,0.85)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SV VELA DRIFTER', p.x, p.y - 34);
}

export function drawSurface(ctx, game, w, h) {
  const { surface, rover, cam } = game;
  const planet = surface.planet;
  ctx.fillStyle = planet.color;
  ctx.fillRect(0, 0, w, h);
  const shade = ctx.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, 'rgba(255,255,255,0.20)');
  shade.addColorStop(1, 'rgba(0,0,0,0.38)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);
  // Distant mountain silhouettes (parallax band along the top)
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.moveTo(0, 150);
  for (const m of surface.mountains) {
    const mx = ((m.x - cam.x * 0.25) % (w + 400) + w + 400) % (w + 400) - 200;
    ctx.lineTo(mx, 150 - m.h * 0.55);
    ctx.lineTo(mx + m.w / 2, 150);
  }
  ctx.lineTo(w, 150);
  ctx.closePath();
  ctx.fill();
  // Terrain speckle
  for (const s of surface.speckles) {
    const p = toScreen(cam, w, h, s.x, s.y);
    if (p.x < -10 || p.x > w + 10 || p.y < -10 || p.y > h + 10) continue;
    ctx.fillStyle = s.dark ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.13)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Craters: dark bowl, bright rim
  for (const c of surface.craters) {
    const p = toScreen(cam, w, h, c.x, c.y);
    if (p.x < -120 || p.x > w + 120 || p.y < -120 || p.y > h + 120) continue;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, c.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.20)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, c.r, Math.PI * 0.9, Math.PI * 1.7);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, c.r, Math.PI * 0.05, Math.PI * 0.8);
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  for (const rock of surface.rocks) {
    const p = toScreen(cam, w, h, rock.x, rock.y);
    if (p.x < -60 || p.x > w + 60 || p.y < -60 || p.y > h + 60) continue;
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(p.x + rock.r * 0.3, p.y + rock.r * 0.45, rock.r * 1.05, rock.r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(30,30,40,0.55)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, rock.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.arc(p.x - rock.r * 0.3, p.y - rock.r * 0.3, rock.r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  // Rover wheel tracks
  ctx.fillStyle = 'rgba(0,0,0,0.20)';
  for (const tr of game.tracks) {
    const p = toScreen(cam, w, h, tr.x, tr.y);
    if (p.x < -10 || p.x > w + 10 || p.y < -10 || p.y > h + 10) continue;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Sites with beacon light pillars + labels
  for (const site of surface.sites) {
    if (site.taken) continue;
    const p = toScreen(cam, w, h, site.x, site.y);
    if (p.x < -80 || p.x > w + 80 || p.y < -220 || p.y > h + 80) continue;
    const pulse = 13 + Math.sin(game.t * 3) * 3;
    const color = site.kind === 'relic' ? '#ffd166' : site.kind === 'fuel' ? '#ffb37f' : site.kind === 'hazard' ? '#ff5c5c' : '#7CFFB2';
    const pillar = ctx.createLinearGradient(p.x, p.y, p.x, p.y - 150);
    pillar.addColorStop(0, color + 'cc');
    pillar.addColorStop(1, color + '00');
    ctx.fillStyle = pillar;
    ctx.fillRect(p.x - 3, p.y - 150, 6, 150);
    const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, pulse * 2.6);
    halo.addColorStop(0, color + '66');
    halo.addColorStop(1, color + '00');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(p.x, p.y, pulse * 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(10,16,28,0.9)';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(site.kind === 'relic' ? '◆' : site.kind === 'fuel' ? '⛽' : site.kind === 'hazard' ? '!' : '✦', p.x, p.y + 4);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = 'bold 12px system-ui, sans-serif';
    const label = site.kind === 'relic' ? 'RELIC' : site.kind === 'fuel' ? 'FUEL CACHE' : site.kind === 'hazard' ? 'HAZARD' : 'SAMPLE';
    ctx.fillText(label, p.x, p.y - pulse - 10);
  }
  drawParticles(ctx, game, w, h);
  // Lander: body, legs, dish, blinking beacon
  const lp = toScreen(cam, w, h, 0, 0);
  ctx.strokeStyle = '#5a6a82';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(lp.x - 26, lp.y + 10);
  ctx.lineTo(lp.x - 38, lp.y + 30);
  ctx.moveTo(lp.x + 26, lp.y + 10);
  ctx.lineTo(lp.x + 38, lp.y + 30);
  ctx.stroke();
  ctx.lineWidth = 1;
  const body = ctx.createLinearGradient(lp.x, lp.y - 22, lp.x, lp.y + 16);
  body.addColorStop(0, '#f4f9ff');
  body.addColorStop(1, '#9fb4cc');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.roundRect(lp.x - 34, lp.y - 22, 68, 38, 6);
  ctx.fill();
  ctx.fillStyle = '#3a6fd8';
  ctx.fillRect(lp.x - 34, lp.y - 22, 68, 10);
  ctx.fillStyle = '#22314d';
  ctx.fillRect(lp.x - 16, lp.y - 6, 32, 14);
  ctx.strokeStyle = '#dfe9f5';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(lp.x + 22, lp.y - 22);
  ctx.lineTo(lp.x + 33, lp.y - 42);
  ctx.stroke();
  ctx.fillStyle = '#eaf2ff';
  ctx.beginPath();
  ctx.ellipse(lp.x + 40, lp.y - 47, 11, 5.5, -0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a6fd8';
  ctx.beginPath();
  ctx.arc(lp.x + 40, lp.y - 47, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1;
  const beaconOn = Math.sin(game.t * 4) > 0;
  ctx.fillStyle = beaconOn ? '#7CFFB2' : 'rgba(124,255,178,0.3)';
  ctx.beginPath();
  ctx.arc(lp.x, lp.y - 28, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(10,16,28,0.9)';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LANDER — return here to lift off (E)', lp.x, lp.y + 52);
  // Rover, bigger, with mast camera
  const rp = toScreen(cam, w, h, rover.x, rover.y);
  ctx.save();
  ctx.translate(rp.x, rp.y);
  ctx.rotate(rover.angle);
  ctx.scale(1.5, 1.5);
  ctx.fillStyle = '#222a38';
  ctx.fillRect(-14, -12, 8, 6);
  ctx.fillRect(6, -12, 8, 6);
  ctx.fillRect(-14, 6, 8, 6);
  ctx.fillRect(6, 6, 8, 6);
  const rbody = ctx.createLinearGradient(0, -9, 0, 9);
  rbody.addColorStop(0, '#ffffff');
  rbody.addColorStop(1, '#b9c9de');
  ctx.fillStyle = rbody;
  ctx.beginPath();
  ctx.roundRect(-13, -9, 26, 18, 3);
  ctx.fill();
  ctx.fillStyle = '#ff8a5c';
  ctx.fillRect(2, -3.5, 9, 7);
  ctx.fillStyle = '#3a6fd8';
  ctx.fillRect(-11, -3.5, 6, 7);
  ctx.strokeStyle = '#22314d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-4, -9);
  ctx.lineTo(-4, -18);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = '#22314d';
  ctx.fillRect(-8, -22, 8, 5);
  ctx.restore();
}

export function drawMinimap(ctx, game, w) {
  const { world, ship } = game;
  const size = 170;
  const x0 = w - size - 16;
  const y0 = 16;
  const scale = size / (CONFIG.worldRadius * 2.4);
  ctx.fillStyle = 'rgba(8,14,28,0.85)';
  ctx.strokeStyle = 'rgba(140,180,255,0.5)';
  ctx.beginPath();
  ctx.roundRect(x0, y0, size, size, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(220,235,255,0.9)';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HOLLOW REACH', x0 + 9, y0 + 16);
  for (const s of world.systems) {
    const px = x0 + size / 2 + s.x * scale;
    const py = y0 + size / 2 + s.y * scale;
    if (s.belt) {
      ctx.strokeStyle = 'rgba(180,170,150,0.35)';
      ctx.beginPath();
      ctx.arc(px, py, s.belt.radius * scale, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = s.starColor;
    ctx.beginPath();
    ctx.arc(px, py, 3.2, 0, Math.PI * 2);
    ctx.fill();
    if (s.visited) {
      ctx.strokeStyle = 'rgba(143,208,255,0.7)';
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const sx = x0 + size / 2 + ship.x * scale;
  const sy = y0 + size / 2 + ship.y * scale;
  ctx.fillStyle = '#7CFFB2';
  ctx.beginPath();
  ctx.arc(sx, sy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(124,255,178,0.6)';
  ctx.beginPath();
  ctx.arc(sx, sy, 8, 0, Math.PI * 2);
  ctx.stroke();
}
