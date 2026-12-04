// HUD: resource figures, the discovery log, prompts, title and end screens.
import { CONFIG } from './config.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8,14,28,0.82)';
  ctx.strokeStyle = 'rgba(140,180,255,0.45)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color) {
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
}

export function drawHud(ctx, game, w, h) {
  const { ship, credits, samples, discoveries, log, goal } = game;
  panel(ctx, 14, 14, 264, 132);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SV VELA DRIFTER', 26, 38);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`⛽ Fuel ${Math.ceil(ship.fuel)} / ${ship.maxFuel}`, 26, 60);
  bar(ctx, 26, 66, 238, 8, ship.fuel / ship.maxFuel, ship.fuel < 20 ? '#ff5c5c' : '#ffd166');
  ctx.fillText(`🛡 Hull ${Math.ceil(ship.hull)}`, 26, 92);
  bar(ctx, 26, 98, 238, 8, ship.hull / CONFIG.startHull, '#7CFFB2');
  ctx.fillText(`💠 Survey credits ${credits} / ${goal}   ✦ Samples ${samples}`, 26, 126);
  bar(ctx, 26, 132, 238, 6, credits / goal, '#8fd0ff');

  // Discovery log (bottom left)
  const logH = 24 + Math.min(log.length, 7) * 17;
  panel(ctx, 14, h - logH - 14, 360, logH);
  ctx.fillStyle = '#8fd0ff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(`📡 DISCOVERY LOG — ${discoveries} worlds catalogued`, 26, h - logH + 8);
  ctx.font = '11.5px system-ui, sans-serif';
  const shown = log.slice(-7);
  shown.forEach((line, i) => {
    ctx.fillStyle = i === shown.length - 1 ? '#ffffff' : 'rgba(200,220,255,0.75)';
    ctx.fillText(line, 26, h - logH + 28 + i * 17);
  });

  // Context prompt (bottom centre)
  if (game.prompt) {
    ctx.font = 'bold 14px system-ui, sans-serif';
    const tw = ctx.measureText(game.prompt).width;
    panel(ctx, (w - tw) / 2 - 14, h - 52, tw + 28, 32);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(game.prompt, w / 2, h - 31);
    ctx.textAlign = 'left';
  }

  // Controls (bottom right)
  ctx.fillStyle = 'rgba(200,220,255,0.65)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'right';
  const help = game.mode === 'surface'
    ? 'WASD drive rover · E collect / lift off at lander'
    : 'WASD thrust · F scan planet · J jump to clicked system · L land · U upgrades';
  ctx.fillText(help, w - 16, h - 16);
  ctx.textAlign = 'left';

  if (game.mode === 'surface') {
    ctx.fillStyle = game.surfaceTime < 15 ? '#ff5c5c' : '#ffd166';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`⏱ Surface window ${Math.ceil(game.surfaceTime)}s — ${game.surface.planet.name}`, w / 2, 36);
    ctx.textAlign = 'left';
  }
}

export function drawJumpPicker(ctx, game, w, h) {
  ctx.fillStyle = 'rgba(4,8,18,0.72)';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CHART A JUMP', w / 2, 80);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(200,220,255,0.8)';
  ctx.fillText('Click a system (or its number key). Fuel cost is shown; red means you cannot afford it.', w / 2, 104);
  ctx.textAlign = 'left';
  game.jumpOptions.forEach((opt, i) => {
    const y = 140 + i * 34;
    panel(ctx, w / 2 - 220, y - 22, 440, 30);
    ctx.fillStyle = opt.affordable ? '#ffffff' : '#ff8a8a';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`${i + 1}. ${opt.system.name} — ${opt.system.planets.length} worlds · ⛽ ${opt.cost}${opt.system.visited ? ' · visited' : ''}`, w / 2 - 208, y);
    opt.y = y;
  });
}

export function drawUpgradeMenu(ctx, game, w, h) {
  ctx.fillStyle = 'rgba(4,8,18,0.72)';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SHIPYARD BEACON — UPGRADES', w / 2, 90);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(200,220,255,0.85)';
  ctx.fillText(`Credits: ${game.credits}. Press a number to buy, Esc to close.`, w / 2, 116);
  ctx.textAlign = 'left';
  const items = [
    ['tank', '⛽ Larger tank (+40 max fuel)'],
    ['scanner', '📡 Long-range scanner (+120 scan range)'],
    ['thruster', '🚀 Ion thruster (+40% thrust)'],
    ['plating', '🛡 Hull plating (repair 40 hull)'],
  ];
  items.forEach(([key, label], i) => {
    const y = 160 + i * 44;
    const owned = game.upgrades[key];
    const cost = CONFIG.upgradeCost[key];
    panel(ctx, w / 2 - 240, y - 26, 480, 36);
    ctx.fillStyle = owned ? '#7CFFB2' : game.credits >= cost ? '#ffffff' : '#ff8a8a';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(`${i + 1}. ${label} — ${owned ? 'INSTALLED' : `${cost} credits`}`, w / 2 - 228, y);
  });
}

export function drawTitle(ctx, w, h) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#0a1226');
  grad.addColorStop(1, '#05070d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8fd0ff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('A SURVEY OF THE HOLLOW REACH', w / 2, h / 2 - 130);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('VELA DRIFTER', w / 2, h / 2 - 70);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(220,235,255,0.9)';
  ctx.fillText('Fly. Scan. Land. Drive. Catalogue twelve star systems before your fuel runs dry.', w / 2, h / 2 - 30);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(200,220,255,0.75)';
  ctx.fillText('WASD thrust · F scan · J jump · L land · E collect · U upgrades', w / 2, h / 2 + 12);
  ctx.fillText('Goal: earn 900 survey credits. Watch the fuel gauge — the Reach is wide.', w / 2, h / 2 + 36);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', w / 2, h / 2 + 96);
  ctx.textAlign = 'left';
}

export function drawEnd(ctx, game, w, h) {
  ctx.fillStyle = 'rgba(4,8,18,0.82)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = game.won ? '#7CFFB2' : '#ff8a8a';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(game.won ? 'SURVEY COMPLETE' : 'ADRIFT IN THE REACH', w / 2, h / 2 - 60);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(
    game.won
      ? `The Hollow Reach is charted: ${game.discoveries} worlds, ${game.samples} samples, ${game.credits} credits.`
      : `The Drifter drifts silent. ${game.discoveries} worlds catalogued, ${game.credits} of ${game.goal} credits earned.`,
    w / 2, h / 2 - 16,
  );
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('PRESS R FOR A NEW VOYAGE', w / 2, h / 2 + 48);
  ctx.textAlign = 'left';
}
