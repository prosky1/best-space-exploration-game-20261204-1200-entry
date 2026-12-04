// HUD: resource figures, mission tracker, survey ring, the discovery log,
// prompts, title and end screens. Maximized edition: larger type throughout.
import { CONFIG } from './config.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8,14,28,0.85)';
  ctx.strokeStyle = 'rgba(140,180,255,0.5)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 9);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color) {
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
}

function drawSurveyRing(ctx, game, cx, cy) {
  const frac = Math.min(1, game.credits / game.goal);
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(cx, cy, 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = frac >= 1 ? '#7CFFB2' : '#8fd0ff';
  ctx.beginPath();
  ctx.arc(cx, cy, 30, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.floor(frac * 100)}%`, cx, cy + 2);
  ctx.font = '9.5px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(200,220,255,0.8)';
  ctx.fillText('SURVEY', cx, cy + 15);
  ctx.textAlign = 'left';
}

export function drawHud(ctx, game, w, h) {
  const { ship, credits, samples, discoveries, log, goal } = game;
  panel(ctx, 14, 14, 336, 158);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SV VELA DRIFTER', 28, 42);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText(`⛽ Fuel ${Math.ceil(ship.fuel)} / ${ship.maxFuel}`, 28, 68);
  bar(ctx, 28, 75, 238, 9, ship.fuel / ship.maxFuel, ship.fuel < 20 ? '#ff5c5c' : '#ffd166');
  ctx.fillText(`🛡 Hull ${Math.ceil(ship.hull)}`, 28, 104);
  bar(ctx, 28, 111, 238, 9, ship.hull / CONFIG.startHull, '#7CFFB2');
  ctx.fillText(`💠 Credits ${credits} / ${goal}   ✦ Samples ${samples}`, 28, 140);
  bar(ctx, 28, 147, 238, 7, credits / goal, '#8fd0ff');
  drawSurveyRing(ctx, game, 308, 92);

  // Mission tracker (top centre)
  const mission = game.mission;
  if (mission) {
    ctx.font = 'bold 15px system-ui, sans-serif';
    const line = `🎯 ${mission.text}${mission.progressText ? ` — ${mission.progressText}` : ''} · +${CONFIG.contractBonus} cr`;
    const tw = ctx.measureText(line).width;
    panel(ctx, (w - tw) / 2 - 16, 14, tw + 32, 38);
    ctx.fillStyle = '#ffd166';
    ctx.textAlign = 'center';
    ctx.fillText(line, w / 2, 39);
    ctx.textAlign = 'left';
  }

  // Event banner
  if (game.eventBanner && game.t < game.eventBanner.until) {
    ctx.font = 'bold 17px system-ui, sans-serif';
    const tw = ctx.measureText(game.eventBanner.text).width;
    panel(ctx, (w - tw) / 2 - 16, 60, tw + 32, 40);
    ctx.fillStyle = '#ffb37f';
    ctx.textAlign = 'center';
    ctx.fillText(game.eventBanner.text, w / 2, 87);
    ctx.textAlign = 'left';
  }

  // Discovery log (bottom left)
  const logH = 28 + Math.min(log.length, 7) * 19;
  panel(ctx, 14, h - logH - 14, 400, logH);
  ctx.fillStyle = '#8fd0ff';
  ctx.font = 'bold 13.5px system-ui, sans-serif';
  ctx.fillText(`📡 DISCOVERY LOG — ${discoveries} worlds catalogued`, 28, h - logH + 10);
  ctx.font = '12.5px system-ui, sans-serif';
  const shown = log.slice(-7);
  shown.forEach((line, i) => {
    ctx.fillStyle = i === shown.length - 1 ? '#ffffff' : 'rgba(200,220,255,0.78)';
    ctx.fillText(line, 28, h - logH + 32 + i * 19);
  });

  // Context prompt (bottom centre)
  if (game.prompt) {
    ctx.font = 'bold 16px system-ui, sans-serif';
    const tw = ctx.measureText(game.prompt).width;
    panel(ctx, (w - tw) / 2 - 16, h - 58, tw + 32, 38);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(game.prompt, w / 2, h - 33);
    ctx.textAlign = 'left';
  }

  // Controls (bottom right)
  ctx.fillStyle = 'rgba(200,220,255,0.7)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  const help = game.mode === 'surface'
    ? 'WASD drive rover · E collect / lift off at lander'
    : 'WASD thrust · F scan · J jump · L land · U upgrades';
  ctx.fillText(help, w - 16, h - 16);
  ctx.textAlign = 'left';

  if (game.mode === 'surface') {
    ctx.fillStyle = game.surfaceTime < 15 ? '#ff5c5c' : '#ffd166';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`⏱ Surface window ${Math.ceil(game.surfaceTime)}s — ${game.surface.planet.name}`, w / 2, 108);
    ctx.textAlign = 'left';
  }
}

export function drawJumpPicker(ctx, game, w, h) {
  ctx.fillStyle = 'rgba(4,8,18,0.72)';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CHART A JUMP', w / 2, 84);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(200,220,255,0.85)';
  ctx.fillText('Click a system (or its number key). Fuel cost is shown; red means you cannot afford it.', w / 2, 110);
  ctx.textAlign = 'left';
  game.jumpOptions.forEach((opt, i) => {
    const y = 148 + i * 38;
    panel(ctx, w / 2 - 240, y - 24, 480, 34);
    ctx.fillStyle = opt.affordable ? '#ffffff' : '#ff8a8a';
    ctx.font = '15px system-ui, sans-serif';
    const belt = opt.system.belt ? ' · asteroid belt' : '';
    ctx.fillText(`${i + 1}. ${opt.system.name} — ${opt.system.planets.length} worlds${belt} · ⛽ ${opt.cost}${opt.system.visited ? ' · visited' : ''}`, w / 2 - 226, y);
    opt.y = y;
  });
}

export function drawUpgradeMenu(ctx, game, w, h) {
  ctx.fillStyle = 'rgba(4,8,18,0.72)';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SHIPYARD BEACON — UPGRADES', w / 2, 92);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(200,220,255,0.88)';
  ctx.fillText(`Credits: ${game.credits}. Two tiers per system. Press a number to buy, Esc to close.`, w / 2, 120);
  ctx.textAlign = 'left';
  const items = [
    ['tank', '⛽ Larger tank (+40 max fuel per tier)'],
    ['scanner', '📡 Long-range scanner (+120 scan range per tier)'],
    ['thruster', '🚀 Ion thruster (+40% thrust per tier)'],
    ['plating', '🛡 Hull plating (repair 40 hull per tier)'],
  ];
  items.forEach(([key, label], i) => {
    const y = 168 + i * 50;
    const tier = game.upgrades[key];
    const maxed = tier >= CONFIG.upgradeTierMax;
    const cost = maxed ? null : CONFIG.upgradeCost[key][tier];
    panel(ctx, w / 2 - 270, y - 30, 540, 42);
    ctx.fillStyle = maxed ? '#7CFFB2' : game.credits >= cost ? '#ffffff' : '#ff8a8a';
    ctx.font = '15.5px system-ui, sans-serif';
    const pips = '●'.repeat(tier) + '○'.repeat(CONFIG.upgradeTierMax - tier);
    ctx.fillText(`${i + 1}. ${label} ${pips} — ${maxed ? 'MAX TIER' : `${cost} credits`}`, w / 2 - 254, y);
  });
}

export function drawTitle(ctx, game, w, h) {
  // Translucent wash so the ship and its world stay visible behind the title.
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(10,18,38,0.62)');
  grad.addColorStop(0.5, 'rgba(6,10,24,0.45)');
  grad.addColorStop(1, 'rgba(5,7,13,0.72)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8fd0ff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('A SURVEY OF THE HOLLOW REACH', w / 2, h / 2 - 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 76px system-ui, sans-serif';
  ctx.fillText('VELA DRIFTER', w / 2, h / 2 - 84);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(220,235,255,0.92)';
  ctx.fillText('Fly. Scan. Land. Drive. Catalogue twelve star systems before your fuel runs dry.', w / 2, h / 2 - 40);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(200,220,255,0.78)';
  ctx.fillText('WASD thrust · F scan · J jump · L land · E collect · U upgrades', w / 2, h / 2 + 4);
  ctx.fillText('Goal: earn 900 survey credits. Watch the fuel gauge — the Reach is wide.', w / 2, h / 2 + 30);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', w / 2, h / 2 + 102);
  ctx.textAlign = 'left';
}

export function drawEnd(ctx, game, w, h) {
  ctx.fillStyle = 'rgba(4,8,18,0.85)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = game.won ? '#7CFFB2' : '#ff8a8a';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText(game.won ? 'SURVEY COMPLETE' : 'ADRIFT IN THE REACH', w / 2, h / 2 - 150);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(
    game.won
      ? 'The Hollow Reach is charted. The Drifter turns for home.'
      : 'The Drifter drifts silent among the stars.',
    w / 2, h / 2 - 108,
  );
  const mins = Math.floor(game.stats.time / 60);
  const secs = Math.floor(game.stats.time % 60);
  const rows = [
    ['Worlds catalogued', `${game.discoveries}`],
    ['Surface samples', `${game.samples}`],
    ['Relics recovered', `${game.stats.relics}`],
    ['Landings', `${game.stats.landings}`],
    ['Jumps charted', `${game.stats.jumps}`],
    ['Contracts completed', `${game.stats.contracts}`],
    ['Survey credits', `${game.credits} / ${game.goal}`],
    ['Voyage time', `${mins}m ${String(secs).padStart(2, '0')}s`],
  ];
  const bw = 420;
  const bh = rows.length * 30 + 28;
  panel(ctx, w / 2 - bw / 2, h / 2 - 78, bw, bh);
  rows.forEach(([label, value], i) => {
    const y = h / 2 - 48 + i * 30;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(200,220,255,0.85)';
    ctx.textAlign = 'left';
    ctx.fillText(label, w / 2 - bw / 2 + 24, y);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(value, w / 2 + bw / 2 - 24, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('PRESS R FOR A NEW VOYAGE', w / 2, h / 2 - 78 + bh + 44);
  ctx.textAlign = 'left';
}
