// Canvas rendering: starfield, systems, textured planets, the ship with its
// engine trail, scan beams, jump streaks, events, surfaces and the rover.
// Visual-max edition: three-layer nebulae in purple/teal/orange, coloured
// stars with glow halos, foreground space dust, specular planet highlights,
// slow-drifting cloud decks, a dramatic triple scan beam with a surface
// sweep, nav-lit ship, gradient skies over the surface, glowing HUD panels.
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

// Foreground space dust: faint motes drifting past the camera, so flight
// reads as motion even between stars. Precomputed once, wrapped on screen.
const DUST = [];
for (let i = 0; i < 80; i++) {
  DUST.push({
    x: hash(i * 3.7 + 1) * 4000,
    y: hash(i * 9.1 + 2) * 3000,
    r: 0.7 + hash(i * 5.3 + 3) * 1.7,
    par: 0.45 + hash(i * 7.7 + 4) * 0.35,
    drift: hash(i * 11.3 + 5) * Math.PI * 2,
  });
}

export function drawStarfield(ctx, stars, cam, w, h, t) {
  ctx.fillStyle = '#05070d';
  ctx.fillRect(0, 0, w, h);
  // Three-layer nebula: wide wash, mid bloom, bright core — deep purple,
  // teal and ember-orange clouds so every system sits in its own sky.
  const nebulae = [
    { x: 600, y: 300, r: 560, color: 'rgba(96,52,180,0.22)', mid: 'rgba(130,80,230,0.15)', core: 'rgba(175,120,255,0.17)' },
    { x: 2400, y: 1200, r: 680, color: 'rgba(20,120,180,0.20)', mid: 'rgba(45,170,220,0.13)', core: 'rgba(90,210,255,0.15)' },
    { x: 1400, y: 2400, r: 600, color: 'rgba(190,70,110,0.16)', mid: 'rgba(230,100,140,0.11)', core: 'rgba(255,140,170,0.11)' },
    { x: -800, y: 1600, r: 620, color: 'rgba(30,150,150,0.18)', mid: 'rgba(50,200,180,0.12)', core: 'rgba(100,240,210,0.11)' },
    { x: 3200, y: -400, r: 520, color: 'rgba(65,85,200,0.18)', mid: 'rgba(100,130,240,0.12)', core: 'rgba(140,170,255,0.13)' },
    { x: 900, y: -900, r: 500, color: 'rgba(200,110,45,0.15)', mid: 'rgba(240,150,70,0.10)', core: 'rgba(255,190,110,0.10)' },
    { x: -1400, y: -600, r: 540, color: 'rgba(120,60,190,0.16)', mid: 'rgba(160,90,240,0.11)', core: 'rgba(200,140,255,0.10)' },
  ];
  for (const neb of nebulae) {
    const px = neb.x - cam.x * 0.08;
    const py = neb.y - cam.y * 0.08;
    let grad = ctx.createRadialGradient(px, py, 0, px, py, neb.r);
    grad.addColorStop(0, neb.color);
    grad.addColorStop(0.55, neb.color.replace(/[\d.]+\)$/, '0.08)'));
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(px - neb.r, py - neb.r, neb.r * 2, neb.r * 2);
    grad = ctx.createRadialGradient(px, py, 0, px, py, neb.r * 0.62);
    grad.addColorStop(0, neb.mid);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(px - neb.r * 0.62, py - neb.r * 0.62, neb.r * 1.24, neb.r * 1.24);
    grad = ctx.createRadialGradient(px, py, 0, px, py, neb.r * 0.4);
    grad.addColorStop(0, neb.core);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(px - neb.r * 0.4, py - neb.r * 0.4, neb.r * 0.8, neb.r * 0.8);
  }
  // Distant galaxy smudges: faint tilted ellipses with a bright nucleus.
  const galaxies = [
    { x: 1800, y: 600, r: 90, rot: 0.6, tint: '190,200,255' },
    { x: -400, y: 2600, r: 70, rot: -0.4, tint: '255,220,180' },
    { x: 2800, y: 2100, r: 80, rot: 1.1, tint: '180,240,230' },
  ];
  for (const g of galaxies) {
    const px = g.x - cam.x * 0.05;
    const py = g.y - cam.y * 0.05;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(g.rot);
    const gg = ctx.createRadialGradient(0, 0, 0, 0, 0, g.r);
    gg.addColorStop(0, `rgba(${g.tint},0.20)`);
    gg.addColorStop(0.5, `rgba(${g.tint},0.07)`);
    gg.addColorStop(1, `rgba(${g.tint},0)`);
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.ellipse(0, 0, g.r, g.r * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,0.28)`;
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Stars: tinted (blue-white, warm amber, cyan), bright ones with glow
  // halos and diffraction spikes.
  for (const s of stars) {
    const px = ((s.x - cam.x * s.parallax) % (w + 40) + w + 40) % (w + 40) - 20;
    const py = ((s.y - cam.y * s.parallax) % (h + 40) + h + 40) % (h + 40) - 20;
    const twinkle = 0.72 + 0.28 * Math.sin(t * (1.2 + s.parallax * 5) + s.x * 0.13 + s.y * 0.07);
    const tintRoll = hash(s.x * 0.37 + s.y * 0.91);
    const tint = tintRoll < 0.62 ? '205,225,255' : tintRoll < 0.82 ? '255,224,178' : '178,240,255';
    const a = s.alpha * twinkle;
    if (s.size > 2.2) {
      const halo = ctx.createRadialGradient(px, py, 0, px, py, s.size * 5);
      halo.addColorStop(0, `rgba(${tint},${(a * 0.30).toFixed(3)})`);
      halo.addColorStop(1, `rgba(${tint},0)`);
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(px, py, s.size * 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = `rgba(${tint},${a.toFixed(3)})`;
    ctx.fillRect(px, py, s.size, s.size);
    if (s.size > 2.1) {
      ctx.fillStyle = `rgba(${tint},${(a * 0.35).toFixed(3)})`;
      ctx.fillRect(px - s.size * 1.6, py + s.size * 0.35, s.size * 4.2, 1);
      ctx.fillRect(px + s.size * 0.35, py - s.size * 1.6, 1, s.size * 4.2);
    }
  }
  // Foreground dust motes, drifting slowly with time.
  for (const d of DUST) {
    const dx = d.x + Math.sin(t * 0.12 + d.drift) * 14;
    const dy = d.y + Math.cos(t * 0.09 + d.drift) * 10;
    const px = ((dx - cam.x * d.par) % (w + 30) + w + 30) % (w + 30) - 15;
    const py = ((dy - cam.y * d.par) % (h + 30) + h + 30) % (h + 30) - 15;
    ctx.fillStyle = 'rgba(190,210,240,0.16)';
    ctx.beginPath();
    ctx.arc(px, py, d.r, 0, Math.PI * 2);
    ctx.fill();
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
    // Slow-drifting cloud deck, wrapped inside the clipped disc.
    ctx.fillStyle = 'rgba(255,255,255,0.38)';
    for (let i = 0; i < 6; i++) {
      const span = r * 2.6;
      const cx = px - r * 1.3 + ((hash(seed + i * 7) * span + t * (2.2 + i * 0.5)) % span);
      const cy = py - r * 0.62 + hash(seed + i * 13) * r * 1.24;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 0.36, r * 0.09, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx + r * 0.2, cy + r * 0.05, r * 0.2, r * 0.06, 0.2, 0, Math.PI * 2);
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
    // Rain-band clouds drifting over the canopy.
    ctx.fillStyle = 'rgba(255,255,255,0.26)';
    for (let i = 0; i < 4; i++) {
      const span = r * 2.6;
      const cx = px - r * 1.3 + ((hash(seed + i * 19) * span + t * (1.6 + i * 0.4)) % span);
      const cy = py - r * 0.55 + hash(seed + i * 23) * r * 1.1;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 0.3, r * 0.08, -0.15, 0, Math.PI * 2);
      ctx.fill();
    }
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
  // Terminator: smooth five-stop falloff into the night side, lower right.
  const term = ctx.createLinearGradient(px - r * 0.6, py - r * 0.6, px + r * 1.05, py + r * 1.05);
  term.addColorStop(0, 'rgba(0,0,0,0)');
  term.addColorStop(0.42, 'rgba(0,0,0,0.03)');
  term.addColorStop(0.64, 'rgba(2,4,14,0.18)');
  term.addColorStop(0.84, 'rgba(2,4,14,0.42)');
  term.addColorStop(1, 'rgba(2,4,14,0.68)');
  ctx.fillStyle = term;
  ctx.fillRect(px - r, py - r, r * 2, r * 2);
  // Specular sheen: a soft highlight where the starlight catches the limb.
  const spec = ctx.createRadialGradient(px - r * 0.42, py - r * 0.42, 0, px - r * 0.42, py - r * 0.42, r * 0.55);
  spec.addColorStop(0, 'rgba(255,255,255,0.34)');
  spec.addColorStop(0.5, 'rgba(255,255,255,0.10)');
  spec.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = spec;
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
  // Scan beam: triple-layer beam (wide glow, mid, hot core), a rotating
  // sweep across the planet's face, impact sparkles, pulses, progress arc.
  if (ship.scanTarget) {
    const planet = ship.scanTarget;
    const sp = toScreen(cam, w, h, ship.x, ship.y);
    const pp = toScreen(cam, w, h, planet.x, planet.y);
    const flicker = 0.85 + 0.15 * Math.sin(t * 22);
    const beamLayers = [
      { width: 11, alpha: 0.16 },
      { width: 5, alpha: 0.42 },
      { width: 1.8, alpha: 0.95 },
    ];
    for (const layer of beamLayers) {
      const beam = ctx.createLinearGradient(sp.x, sp.y, pp.x, pp.y);
      beam.addColorStop(0, `rgba(190,235,255,${(layer.alpha * flicker).toFixed(2)})`);
      beam.addColorStop(1, `rgba(120,200,255,${(layer.alpha * 0.45).toFixed(2)})`);
      ctx.strokeStyle = beam;
      ctx.lineWidth = layer.width;
      ctx.beginPath();
      ctx.moveTo(sp.x, sp.y);
      ctx.lineTo(pp.x, pp.y);
      ctx.stroke();
    }
    ctx.lineWidth = 1;
    // Impact glow + sparkles where the beam meets the world.
    const impact = ctx.createRadialGradient(pp.x, pp.y, 0, pp.x, pp.y, planet.radius * 0.9);
    impact.addColorStop(0, 'rgba(180,230,255,0.30)');
    impact.addColorStop(1, 'rgba(180,230,255,0)');
    ctx.fillStyle = impact;
    ctx.beginPath();
    ctx.arc(pp.x, pp.y, planet.radius * 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(220,245,255,0.9)';
    for (let i = 0; i < 7; i++) {
      const a = hash(i * 3.1) * Math.PI * 2 + t * (1.5 + hash(i * 7.3));
      const rr = planet.radius * (0.35 + 0.55 * ((t * 0.8 + hash(i * 5.7)) % 1));
      ctx.fillRect(pp.x + Math.cos(a) * rr - 1, pp.y + Math.sin(a) * rr - 1, 2, 2);
    }
    // Rotating sweep line across the scanned face.
    ctx.save();
    ctx.beginPath();
    ctx.arc(pp.x, pp.y, planet.radius, 0, Math.PI * 2);
    ctx.clip();
    const sweepA = t * 2.4;
    ctx.strokeStyle = 'rgba(200,240,255,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pp.x, pp.y);
    ctx.lineTo(pp.x + Math.cos(sweepA) * planet.radius, pp.y + Math.sin(sweepA) * planet.radius);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(160,220,255,0.16)';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(pp.x, pp.y);
    ctx.lineTo(pp.x + Math.cos(sweepA - 0.35) * planet.radius, pp.y + Math.sin(sweepA - 0.35) * planet.radius);
    ctx.stroke();
    ctx.restore();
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
  const { ship, cam, t } = game;
  const p = toScreen(cam, w, h, ship.x, ship.y);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.angle);
  ctx.scale(1.7, 1.7);
  if (ship.thrusting) {
    // Engine glow halo behind the hull, then the flame itself.
    const glow = ctx.createRadialGradient(-18, 0, 0, -18, 0, 30);
    glow.addColorStop(0, 'rgba(255,170,80,0.45)');
    glow.addColorStop(0.5, 'rgba(255,120,50,0.16)');
    glow.addColorStop(1, 'rgba(255,100,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(-18, 0, 30, 0, Math.PI * 2);
    ctx.fill();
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
  // Panel lines and a survey stripe.
  ctx.strokeStyle = 'rgba(50,80,130,0.35)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(12, -5);
  ctx.lineTo(-10, -4);
  ctx.moveTo(12, 5);
  ctx.lineTo(-10, 4);
  ctx.moveTo(-2, -8.5);
  ctx.lineTo(-2, 8.5);
  ctx.stroke();
  ctx.fillStyle = 'rgba(58,111,216,0.75)';
  ctx.fillRect(-11, -1.2, 16, 2.4);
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
  // Sensor antenna with a slowly pulsing tip.
  ctx.strokeStyle = '#8fa8c8';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(10, -6);
  ctx.lineTo(15, -12);
  ctx.stroke();
  const tipPulse = 0.5 + 0.5 * Math.sin(t * 2.2);
  ctx.fillStyle = `rgba(143,208,255,${(0.4 + tipPulse * 0.6).toFixed(2)})`;
  ctx.beginPath();
  ctx.arc(15, -12, 1.4, 0, Math.PI * 2);
  ctx.fill();
  // Navigation lights: red port, green starboard, white tail strobe.
  const strobe = (t * 1.4) % 1 < 0.12;
  ctx.fillStyle = 'rgba(255,80,80,0.95)';
  ctx.beginPath();
  ctx.arc(-13, -9.5, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(90,255,150,0.95)';
  ctx.beginPath();
  ctx.arc(-13, 9.5, 1.5, 0, Math.PI * 2);
  ctx.fill();
  if (strobe) {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.arc(-17, 0, 1.8, 0, Math.PI * 2);
    ctx.fill();
    const sg = ctx.createRadialGradient(-17, 0, 0, -17, 0, 9);
    sg.addColorStop(0, 'rgba(255,255,255,0.5)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(-17, 0, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Name tag
  ctx.fillStyle = 'rgba(220,235,255,0.85)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SV VELA DRIFTER', p.x, p.y - 38);
}

export function drawSurface(ctx, game, w, h) {
  const { surface, rover, cam, t } = game;
  const planet = surface.planet;
  ctx.fillStyle = planet.color;
  ctx.fillRect(0, 0, w, h);
  const shade = ctx.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, 'rgba(255,255,255,0.20)');
  shade.addColorStop(1, 'rgba(0,0,0,0.38)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);
  // Sky band: gradient atmosphere, faint stars, and a ringed sister world
  // hanging over the horizon (slow parallax against the camera).
  const sky = ctx.createLinearGradient(0, 0, 0, 175);
  sky.addColorStop(0, 'rgba(8,12,32,0.72)');
  sky.addColorStop(0.55, 'rgba(30,40,80,0.38)');
  sky.addColorStop(1, 'rgba(60,70,120,0)');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, 175);
  for (let i = 0; i < 46; i++) {
    const sx = ((hash(i * 3.3) * 1600 - cam.x * 0.12) % (w + 20) + w + 20) % (w + 20) - 10;
    const sy = hash(i * 7.9) * 120;
    const tw = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 1.5 + i));
    ctx.fillStyle = `rgba(220,235,255,${(0.5 * tw).toFixed(2)})`;
    ctx.fillRect(sx, sy, hash(i * 5.1) > 0.8 ? 2 : 1.2, hash(i * 5.1) > 0.8 ? 2 : 1.2);
  }
  const skyPlanetX = w * 0.78 - cam.x * 0.06;
  const skyPlanetY = 62 - cam.y * 0.03;
  const skyR = 34;
  const skyGrad = ctx.createRadialGradient(skyPlanetX - 12, skyPlanetY - 12, 2, skyPlanetX, skyPlanetY, skyR);
  skyGrad.addColorStop(0, 'rgba(210,225,255,0.85)');
  skyGrad.addColorStop(0.55, 'rgba(130,150,210,0.75)');
  skyGrad.addColorStop(1, 'rgba(60,70,130,0.65)');
  ctx.fillStyle = skyGrad;
  ctx.beginPath();
  ctx.arc(skyPlanetX, skyPlanetY, skyR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(230,225,200,0.5)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(skyPlanetX, skyPlanetY, skyR * 1.7, skyR * 0.42, -0.3, Math.PI * 0.05, Math.PI * 0.95);
  ctx.stroke();
  ctx.lineWidth = 1;
  const skyAtm = ctx.createRadialGradient(skyPlanetX, skyPlanetY, skyR * 0.9, skyPlanetX, skyPlanetY, skyR * 1.35);
  skyAtm.addColorStop(0, 'rgba(160,190,255,0)');
  skyAtm.addColorStop(0.8, 'rgba(160,190,255,0.18)');
  skyAtm.addColorStop(1, 'rgba(160,190,255,0)');
  ctx.fillStyle = skyAtm;
  ctx.beginPath();
  ctx.arc(skyPlanetX, skyPlanetY, skyR * 1.35, 0, Math.PI * 2);
  ctx.fill();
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
  // Broad soft terrain blotches for ground variation.
  surface.speckles.forEach((s, i) => {
    if (i % 31 !== 0) return;
    const p = toScreen(cam, w, h, s.x, s.y);
    if (p.x < -180 || p.x > w + 180 || p.y < -180 || p.y > h + 180) return;
    const blotch = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 120);
    blotch.addColorStop(0, s.dark ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.07)');
    blotch.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = blotch;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 120, 70, hash(i * 1.7) * 3, 0, Math.PI * 2);
    ctx.fill();
  });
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
    // Expanding ground ring so the site reads from a distance.
    const ringPhase = (game.t * 0.55 + hash(site.x) * 0.5) % 1;
    ctx.strokeStyle = color + Math.floor(140 * (1 - ringPhase)).toString(16).padStart(2, '0');
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 16 + ringPhase * 52, (16 + ringPhase * 52) * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
    const pillar = ctx.createLinearGradient(p.x, p.y, p.x, p.y - 195);
    pillar.addColorStop(0, color + 'dd');
    pillar.addColorStop(0.6, color + '55');
    pillar.addColorStop(1, color + '00');
    ctx.fillStyle = pillar;
    ctx.fillRect(p.x - 3.5, p.y - 195, 7, 195);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(p.x - 1, p.y - 195, 2, 195);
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
  // Lander: soft ground shadow, body, legs, dish, blinking beacon
  const lp = toScreen(cam, w, h, 0, 0);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(lp.x + 6, lp.y + 30, 52, 14, 0, 0, Math.PI * 2);
  ctx.fill();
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
  if (beaconOn) {
    const bg = ctx.createRadialGradient(lp.x, lp.y - 28, 0, lp.x, lp.y - 28, 16);
    bg.addColorStop(0, 'rgba(124,255,178,0.55)');
    bg.addColorStop(1, 'rgba(124,255,178,0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(lp.x, lp.y - 28, 16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = beaconOn ? '#7CFFB2' : 'rgba(124,255,178,0.3)';
  ctx.beginPath();
  ctx.arc(lp.x, lp.y - 28, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(10,16,28,0.9)';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LANDER — return here to lift off (E)', lp.x, lp.y + 52);
  // Rover, bigger, with mast camera and spinning wheel spokes
  const rp = toScreen(cam, w, h, rover.x, rover.y);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(rp.x + 3, rp.y + 10, 24, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(rp.x, rp.y);
  ctx.rotate(rover.angle);
  ctx.scale(1.5, 1.5);
  const wheelSpin = (rover.x + rover.y) / 7;
  for (const [wx, wy] of [[-10, -9], [10, -9], [-10, 9], [10, 9]]) {
    ctx.fillStyle = '#222a38';
    ctx.beginPath();
    ctx.arc(wx, wy, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(190,205,230,0.7)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(wx - Math.cos(wheelSpin) * 3.4, wy - Math.sin(wheelSpin) * 3.4);
    ctx.lineTo(wx + Math.cos(wheelSpin) * 3.4, wy + Math.sin(wheelSpin) * 3.4);
    ctx.moveTo(wx - Math.cos(wheelSpin + Math.PI / 2) * 3.4, wy - Math.sin(wheelSpin + Math.PI / 2) * 3.4);
    ctx.lineTo(wx + Math.cos(wheelSpin + Math.PI / 2) * 3.4, wy + Math.sin(wheelSpin + Math.PI / 2) * 3.4);
    ctx.stroke();
    ctx.lineWidth = 1;
  }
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
  const size = 178;
  const x0 = w - size - 16;
  const y0 = 16;
  const scale = size / (CONFIG.worldRadius * 2.4);
  ctx.save();
  ctx.shadowColor = 'rgba(120,180,255,0.35)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = 'rgba(8,14,28,0.88)';
  ctx.strokeStyle = 'rgba(140,180,255,0.55)';
  ctx.beginPath();
  ctx.roundRect(x0, y0, size, size, 8);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // Range rings for orientation.
  ctx.strokeStyle = 'rgba(120,160,255,0.14)';
  for (const rr of [0.33, 0.66, 1]) {
    ctx.beginPath();
    ctx.arc(x0 + size / 2, y0 + size / 2, (size / 2 - 8) * rr, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(220,235,255,0.95)';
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
    const dotGlow = ctx.createRadialGradient(px, py, 0, px, py, 9);
    dotGlow.addColorStop(0, s.starColor);
    dotGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = dotGlow;
    ctx.beginPath();
    ctx.arc(px, py, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = s.starColor;
    ctx.beginPath();
    ctx.arc(px, py, 3.2, 0, Math.PI * 2);
    ctx.fill();
    if (s.visited) {
      ctx.strokeStyle = 'rgba(143,208,255,0.8)';
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(200,225,255,0.85)';
      ctx.font = '8px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(s.name, px, py - 9);
      ctx.textAlign = 'left';
    }
  }
  const sx = x0 + size / 2 + ship.x * scale;
  const sy = y0 + size / 2 + ship.y * scale;
  // Ship as a heading arrow with a soft pulse ring.
  ctx.strokeStyle = 'rgba(124,255,178,0.55)';
  ctx.beginPath();
  ctx.arc(sx, sy, 8 + Math.sin(game.t * 3) * 1.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  ctx.fillStyle = '#7CFFB2';
  ctx.beginPath();
  ctx.moveTo(7, 0);
  ctx.lineTo(-5, -4);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-5, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
