// HUD: resource figures, mission tracker, survey ring, the discovery log,
// prompts, title and end screens. Visual-max edition: glowing translucent
// panels with corner accents, glossy resource bars, letter-spaced headers,
// and a dramatic title treatment over a ringed world.
import { CONFIG } from './config.js';

function panel(ctx, x, y, w, h) {
  ctx.save();
  ctx.shadowColor = 'rgba(120,180,255,0.30)';
  ctx.shadowBlur = 14;
  const fill = ctx.createLinearGradient(x, y, x, y + h);
  fill.addColorStop(0, 'rgba(16,28,52,0.88)');
  fill.addColorStop(1, 'rgba(6,10,24,0.88)');
  ctx.fillStyle = fill;
  ctx.strokeStyle = 'rgba(150,190,255,0.55)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 9);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // Top highlight + corner accents for a machined-glass feel.
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.moveTo(x + 10, y + 1.5);
  ctx.lineTo(x + w - 10, y + 1.5);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(160,210,255,0.8)';
  ctx.lineWidth = 2;
  const c = 9;
  ctx.beginPath();
  ctx.moveTo(x + 2, y + c);
  ctx.lineTo(x + 2, y + 2);
  ctx.lineTo(x + c, y + 2);
  ctx.moveTo(x + w - c, y + 2);
  ctx.lineTo(x + w - 2, y + 2);
  ctx.lineTo(x + w - 2, y + c);
  ctx.moveTo(x + w - 2, y + h - c);
  ctx.lineTo(x + w - 2, y + h - 2);
  ctx.lineTo(x + w - c, y + h - 2);
  ctx.moveTo(x + c, y + h - 2);
  ctx.lineTo(x + 2, y + h - 2);
  ctx.lineTo(x + 2, y + h - c);
  ctx.stroke();
  ctx.lineWidth = 1;
}

function bar(ctx, x, y, w, h, frac, color) {
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
  const fw = Math.max(0, Math.min(1, frac)) * w;
  if (fw > 1) {
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, color);
    grad.addColorStop(0.5, color);
    grad.addColorStop(1, 'rgba(0,0,0,0.25)');
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, fw, h, h / 2);
    ctx.fill();
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x, y, fw, h, h / 2);
    ctx.fill();
    // Gloss line along the top of the fill.
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(x + 3, y + 1.5, Math.max(0, fw - 6), 1.6);
  }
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
  try { ctx.letterSpacing = '2px'; } catch { /* older canvas */ }
  ctx.fillText('SV VELA DRIFTER', 28, 42);
  try { ctx.letterSpacing = '0px'; } catch { /* older canvas */ }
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
    const line = `🎯 ${mission.text}${mission.progressText ? ` — ${mission.progressText}` : ''} · +${mission.bonus ?? CONFIG.contractBonus} cr`;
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
  panel(ctx, 14, h - logH - 14, 560, logH);
  ctx.fillStyle = '#8fd0ff';
  ctx.font = 'bold 13.5px system-ui, sans-serif';
  try { ctx.letterSpacing = '1px'; } catch { /* older canvas */ }
  const cat = game.catalog;
  ctx.fillText(`📡 DISCOVERY LOG — ${discoveries} worlds · catalog ${cat.species.length} species / ${cat.minerals.length} minerals / ${cat.artifacts.length} artifacts`, 28, h - logH + 10);
  try { ctx.letterSpacing = '0px'; } catch { /* older canvas */ }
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
  // Hero art: a great ringed world rising from the lower right, with a
  // sweeping orbit line and a small moon — the Reach at a glance.
  const hx = w * 0.86;
  const hy = h * 1.02;
  const hr = Math.min(w, h) * 0.42;
  ctx.strokeStyle = 'rgba(140,180,255,0.16)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(w * 0.62, h * 0.78, w * 0.42, h * 0.2, -0.35, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1;
  const heroAtm = ctx.createRadialGradient(hx, hy, hr * 0.85, hx, hy, hr * 1.3);
  heroAtm.addColorStop(0, 'rgba(140,190,255,0)');
  heroAtm.addColorStop(0.8, 'rgba(140,190,255,0.20)');
  heroAtm.addColorStop(1, 'rgba(140,190,255,0)');
  ctx.fillStyle = heroAtm;
  ctx.beginPath();
  ctx.arc(hx, hy, hr * 1.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(235,220,180,0.45)';
  ctx.lineWidth = Math.max(4, hr * 0.07);
  ctx.beginPath();
  ctx.ellipse(hx, hy, hr * 1.8, hr * 0.5, -0.35, Math.PI, Math.PI * 2);
  ctx.stroke();
  const hero = ctx.createRadialGradient(hx - hr * 0.4, hy - hr * 0.45, 4, hx, hy, hr);
  hero.addColorStop(0, '#cfe6ff');
  hero.addColorStop(0.35, '#5b8fe0');
  hero.addColorStop(0.75, '#2c4f9e');
  hero.addColorStop(1, '#12244f');
  ctx.fillStyle = hero;
  ctx.beginPath();
  ctx.arc(hx, hy, hr, 0, Math.PI * 2);
  ctx.fill();
  // Cloud bands + terminator on the hero world.
  ctx.save();
  ctx.beginPath();
  ctx.arc(hx, hy, hr, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  for (let i = 0; i < 5; i++) {
    const cy = hy - hr * 0.6 + i * hr * 0.3;
    ctx.beginPath();
    ctx.ellipse(hx - hr * 0.15 + i * 8, cy, hr * 0.55, hr * 0.07, 0.15, 0, Math.PI * 2);
    ctx.fill();
  }
  const heroTerm = ctx.createLinearGradient(hx - hr * 0.5, hy - hr * 0.5, hx + hr, hy + hr);
  heroTerm.addColorStop(0, 'rgba(0,0,0,0)');
  heroTerm.addColorStop(0.6, 'rgba(2,4,14,0.25)');
  heroTerm.addColorStop(1, 'rgba(2,4,14,0.7)');
  ctx.fillStyle = heroTerm;
  ctx.fillRect(hx - hr, hy - hr, hr * 2, hr * 2);
  ctx.restore();
  ctx.strokeStyle = 'rgba(250,238,200,0.8)';
  ctx.lineWidth = Math.max(4, hr * 0.07);
  ctx.beginPath();
  ctx.ellipse(hx, hy, hr * 1.8, hr * 0.5, -0.35, 0, Math.PI);
  ctx.stroke();
  ctx.lineWidth = 1;
  // Small moon on the orbit line.
  const moonA = -0.9 + Math.sin(game.t * 0.1) * 0.05;
  const mx = w * 0.62 + Math.cos(moonA) * w * 0.42;
  const my = h * 0.78 + Math.sin(moonA) * h * 0.2;
  const moonG = ctx.createRadialGradient(mx - 3, my - 3, 1, mx, my, 9);
  moonG.addColorStop(0, '#ffffff');
  moonG.addColorStop(0.6, '#c9d4e6');
  moonG.addColorStop(1, 'rgba(40,50,80,0.9)');
  ctx.fillStyle = moonG;
  ctx.beginPath();
  ctx.arc(mx, my, 9, 0, Math.PI * 2);
  ctx.fill();
  // Vignette to seat the composition.
  const vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.5)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8fd0ff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  try { ctx.letterSpacing = '4px'; } catch { /* older canvas */ }
  ctx.fillText('A SURVEY OF THE HOLLOW REACH', w / 2, h / 2 - 150);
  try { ctx.letterSpacing = '0px'; } catch { /* older canvas */ }
  // Gradient title with a soft glow.
  ctx.save();
  ctx.shadowColor = 'rgba(120,190,255,0.55)';
  ctx.shadowBlur = 26;
  const titleGrad = ctx.createLinearGradient(0, h / 2 - 150, 0, h / 2 - 60);
  titleGrad.addColorStop(0, '#ffffff');
  titleGrad.addColorStop(0.55, '#cfe6ff');
  titleGrad.addColorStop(1, '#7fb2ff');
  ctx.fillStyle = titleGrad;
  ctx.font = 'bold 80px system-ui, sans-serif';
  ctx.fillText('VELA DRIFTER', w / 2, h / 2 - 84);
  ctx.restore();
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(220,235,255,0.95)';
  ctx.fillText('Fly. Scan. Land. Drive. Catalogue twelve star systems before your fuel runs dry.', w / 2, h / 2 - 40);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(200,220,255,0.82)';
  ctx.fillText('WASD thrust · F scan · J jump · L land · E collect · U upgrades', w / 2, h / 2 + 4);
  ctx.fillText('Goal: earn 900 survey credits. Watch the fuel gauge — the Reach is wide.', w / 2, h / 2 + 30);
  const pulse = 0.75 + 0.25 * Math.sin(game.t * 2.4);
  ctx.fillStyle = `rgba(255,209,102,${pulse.toFixed(2)})`;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', w / 2, h / 2 + 102);
  ctx.textAlign = 'left';
}

// The choice at the goal line: bank the survey and head home a winner,
// or push into a deep survey for a bigger prize with everything at risk.
export function drawChoice(ctx, game, w, h) {
  ctx.fillStyle = 'rgba(4,8,18,0.78)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7CFFB2';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText('SURVEY GOAL REACHED', w / 2, h / 2 - 170);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(`You hold ${game.credits} survey credits — the contract is fulfilled.`, w / 2, h / 2 - 128);
  const bw = 640;
  panel(ctx, w / 2 - bw / 2, h / 2 - 100, bw, 196);
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillStyle = '#7CFFB2';
  ctx.fillText('H — HEAD HOME', w / 2, h / 2 - 62);
  ctx.font = '14.5px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(220,235,255,0.9)';
  ctx.fillText('Bank the data and end the voyage a winner. Safe. Certain.', w / 2, h / 2 - 38);
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('K — DEEP SURVEY', w / 2, h / 2 + 12);
  ctx.font = '14.5px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(220,235,255,0.9)';
  ctx.fillText(`Push on: the goal rises to ${Math.floor(game.goal * CONFIG.deepGoalMult)} credits.`, w / 2, h / 2 + 36);
  ctx.fillText('Run dry or break up out there and the survey is lost.', w / 2, h / 2 + 58);
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Choose, Captain — H to head home · K for the deep survey', w / 2, h / 2 + 128);
  ctx.textAlign = 'left';
}

export function drawEnd(ctx, game, w, h) {
  ctx.fillStyle = 'rgba(4,8,18,0.85)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = game.won ? '#7CFFB2' : '#ff8a8a';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText(game.won ? (game.deepSurvey ? 'DEEP SURVEY COMPLETE' : 'SURVEY COMPLETE') : 'ADRIFT IN THE REACH', w / 2, h / 2 - 150);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(
    game.won
      ? (game.deepSurvey
        ? 'Beyond the contract, beyond the charts — the Reach gives up its last secrets.'
        : 'The Hollow Reach is charted. The Drifter turns for home.')
      : 'The Drifter drifts silent among the stars.',
    w / 2, h / 2 - 108,
  );
  const mins = Math.floor(game.stats.time / 60);
  const secs = Math.floor(game.stats.time % 60);
  const rows = [
    ['Worlds catalogued', `${game.discoveries}`],
    ['Surface samples', `${game.samples}`],
    ['Relics recovered', `${game.stats.relics}`],
    ['Anomalies recovered', `${game.stats.anomalies}`],
    ['Species in catalog', `${game.catalog.species.length}`],
    ['Minerals in catalog', `${game.catalog.minerals.length}`],
    ['Landings', `${game.stats.landings}`],
    ['Jumps charted', `${game.stats.jumps}`],
    ['Chain legs completed', `${game.stats.contracts}`],
    ['Survey chains completed', `${game.stats.chains}`],
    ['Survey credits', `${game.credits} / ${game.goal}${game.deepSurvey ? ' (deep survey)' : ''}`],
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
