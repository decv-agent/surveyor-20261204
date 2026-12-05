// HUD and screens: resource bar, discovery log, minimap, cards, dock, title, endings.
import { VIEW_W, VIEW_H, PALETTE, FONT } from './config.js';
import { chartCount, fuelCap, hullCap, objectiveText, scoreOf } from './state.js';
import { formatClock, formatUnits } from './random.js';
import { UPGRADE_TRACKS, upgradeCost } from './upgrades.js';
import { drawSpace } from './render-space.js';

export function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1.6; ctx.strokeRect(x, y, w, h);
}

export function drawHud(ctx, state) {
  drawTopBar(ctx, state);
  drawDiscoveryLog(ctx, state);
  drawMinimap(ctx, state);
  drawObjective(ctx, state);
  if (state.prompt && state.screen === 'flight' && !state.dockOpen && !state.chartOpen) drawPrompt(ctx, state.prompt);
  if (state.discoveryCard) drawDiscoveryCard(ctx, state);
  if (state.dockOpen) drawDockPanel(ctx, state);
  if (state.paused) drawPause(ctx);
}

export function drawTopBar(ctx, state) {
  panel(ctx, 12, 10, 800, 64);
  ctx.textAlign = 'left';
  barStat(ctx, 28, 24, 'FUEL', state.fuel, fuelCap(state), state.fuel < 20 ? PALETTE.danger : PALETTE.teal);
  barStat(ctx, 218, 24, 'HULL', state.hull, hullCap(state), state.hull < 30 ? PALETTE.danger : PALETTE.cyan);
  numStat(ctx, 408, 24, 'ALLOYS', state.alloys, '#ffd23c');
  numStat(ctx, 500, 24, 'DATA', state.data, PALETTE.cyan);
  numStat(ctx, 578, 24, 'HE-3', state.he3, PALETTE.teal);
  numStat(ctx, 656, 24, 'CHART', `${chartCount(state)}/12`, '#ffffff');
  ctx.fillStyle = PALETTE.dim; ctx.font = `700 13px ${FONT}`; ctx.fillText('MISSION', 740, 30);
  ctx.fillStyle = PALETTE.ink; ctx.font = `700 22px ${FONT}`; ctx.fillText(formatClock(state.clock), 732, 56);
  ctx.font = `600 12px ${FONT}`; ctx.fillStyle = PALETTE.dim;
  ctx.fillText(`Engine ${state.upgrades.engine} · Scanner ${state.upgrades.scanner} · Shield ${state.upgrades.shield} · Scoop ${state.upgrades.scoop} · Tanks ${state.upgrades.tanks}`, 28, 68);
}

function barStat(ctx, x, y, name, value, cap, color) {
  ctx.fillStyle = PALETTE.dim; ctx.font = `700 13px ${FONT}`; ctx.fillText(name, x, y + 6);
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x, y + 12, 120, 12);
  ctx.fillStyle = color; ctx.fillRect(x, y + 12, 120 * Math.max(0, Math.min(1, value / cap)), 12);
  ctx.fillStyle = PALETTE.ink; ctx.font = `700 20px ${FONT}`; ctx.fillText(`${Math.ceil(value)}`, x + 128, y + 23);
}

function numStat(ctx, x, y, name, value, color) {
  ctx.fillStyle = PALETTE.dim; ctx.font = `700 13px ${FONT}`; ctx.fillText(name, x, y + 6);
  ctx.fillStyle = color; ctx.font = `700 24px ${FONT}`; ctx.fillText(`${value}`, x, y + 32);
}

export function drawDiscoveryLog(ctx, state) {
  const x = VIEW_W - 348, y = 10, w = 336, h = 196;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.cyan; ctx.font = `700 16px ${FONT}`; ctx.fillText('DISCOVERY LOG', x + 14, y + 26);
  ctx.fillStyle = PALETTE.dim; ctx.font = `600 12px ${FONT}`; ctx.fillText('what the survey has found', x + 160, y + 26);
  const entries = state.log.slice(-8);
  entries.forEach((e, i) => {
    const ly = y + 52 + i * 17.5;
    ctx.fillStyle = e.kind === 'discovery' ? '#ffd23c' : e.kind === 'warn' ? PALETTE.danger : e.kind === 'scan' ? PALETTE.teal : PALETTE.ink;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText(`${formatClock(e.t)}  ${truncate(e.text, 36)}`, x + 14, ly);
  });
}

function truncate(s, n) { return s.length > n ? `${s.slice(0, n - 1)}…` : s; }

export function drawMinimap(ctx, state) {
  const w = 196, h = 196, x = VIEW_W - w - 14, y = VIEW_H - h - 48;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'left'; ctx.fillStyle = PALETTE.cyan; ctx.font = `700 13px ${FONT}`; ctx.fillText('SYSTEM MAP', x + 10, y + 20);
  const s = (w - 20) / 3600;
  const mx = (wx) => x + 10 + wx * s, my = (wy) => y + 26 + wy * s * 0.82;
  ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(mx(state.system.star.x), my(state.system.star.y), 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.cyan; ctx.fillRect(mx(state.system.station.x) - 3, my(state.system.station.y) - 3, 6, 6);
  for (const p of state.system.planets) {
    ctx.fillStyle = p.charted ? p.colors[0] : p.scanned ? PALETTE.amber : 'rgba(157,184,214,0.45)';
    ctx.beginPath(); ctx.arc(mx(p.x), my(p.y), p.charted ? 4.5 : 3.2, 0, Math.PI * 2); ctx.fill();
  }
  for (const d of state.system.derelicts) if (d.scanned && !d.claimed) { ctx.fillStyle = PALETTE.amber; ctx.fillRect(mx(d.x) - 2.5, my(d.y) - 2.5, 5, 5); }
  if (state.course) { ctx.strokeStyle = '#ffd23c'; ctx.beginPath(); ctx.arc(mx(state.course.x), my(state.course.y), 7, 0, Math.PI * 2); ctx.stroke(); }
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(mx(state.ship.x), my(state.ship.y), 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.shipAccent; ctx.beginPath(); ctx.arc(mx(state.ship.x), my(state.ship.y), 6.5, 0, Math.PI * 2); ctx.stroke();
}

export function drawObjective(ctx, state) {
  panel(ctx, 12, VIEW_H - 96, 760, 46);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.amber; ctx.font = `700 13px ${FONT}`; ctx.fillText('OBJECTIVE', 26, VIEW_H - 76);
  ctx.fillStyle = PALETTE.ink; ctx.font = `700 16px ${FONT}`;
  ctx.fillText(objectiveText(state), 26, VIEW_H - 56);
  ctx.fillStyle = 'rgba(157,184,214,0.95)'; ctx.font = `600 13px ${FONT}`;
  const controls = state.screen === 'surface'
    ? 'WASD drive rover · E lift off · collect glowing nodes · craters slow you down'
    : 'WASD thrust · Shift boost · Space/click scan · E discover/dock · L land rover · M star chart · P pause · 0 mute';
  ctx.fillText(controls, 14, VIEW_H - 14);
}

export function drawPrompt(ctx, text) {
  const w = Math.min(640, 90 + text.length * 8.2);
  panel(ctx, VIEW_W / 2 - w / 2, VIEW_H - 150, w, 42);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.font = `700 17px ${FONT}`;
  ctx.fillText(text, VIEW_W / 2, VIEW_H - 123);
}

export function drawDiscoveryCard(ctx, state) {
  const { planet, gained, lead } = state.discoveryCard;
  const w = 600, h = 204, x = VIEW_W / 2 - w / 2, y = 100;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = planet.colors[0]; ctx.fillRect(x, y, w, 8);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.teal; ctx.font = `700 15px ${FONT}`; ctx.fillText('— DISCOVERED —', VIEW_W / 2, y + 36);
  ctx.fillStyle = '#ffffff'; ctx.font = `700 34px ${FONT}`; ctx.fillText(planet.name.toUpperCase(), VIEW_W / 2, y + 74);
  ctx.fillStyle = PALETTE.cyan; ctx.font = `700 16px ${FONT}`; ctx.fillText(planet.kind, VIEW_W / 2, y + 98);
  ctx.font = `700 19px ${FONT}`;
  ctx.fillStyle = '#ffd23c'; ctx.fillText(`+${gained.alloys} ALLOYS`, VIEW_W / 2 - 160, y + 128);
  ctx.fillStyle = PALETTE.cyan; ctx.fillText(`+${gained.data} DATA`, VIEW_W / 2, y + 128);
  ctx.fillStyle = PALETTE.teal; ctx.fillText(`+${gained.he3} HE-3`, VIEW_W / 2 + 160, y + 128);
  ctx.fillStyle = PALETTE.ink; ctx.font = `italic 600 14px ${FONT}`;
  ctx.fillText(truncate(planet.lore, 78), VIEW_W / 2, y + 152);
  if (lead) {
    ctx.fillStyle = PALETTE.amber; ctx.font = `700 15px ${FONT}`;
    ctx.fillText(`NEW LEAD → ${lead.name} · ${lead.dist.toLocaleString('en-US')}u — echo triangulated${lead.plotted ? ', course plotted' : ', marked on your chart'}`, VIEW_W / 2, y + 180);
  }
  ctx.fillStyle = PALETTE.amber; ctx.font = `700 14px ${FONT}`;
  ctx.fillText('Press L to land the rover and harvest surface nodes · M charts the lead', VIEW_W / 2, y + h + 24);
}

export function drawDockPanel(ctx, state) {
  state.buttons = [];
  const w = 700, h = 470, x = VIEW_W / 2 - w / 2, y = 110;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.cyan; ctx.font = `700 24px ${FONT}`; ctx.fillText('MERIDIAN STATION — DOCKED', VIEW_W / 2, y + 38);
  ctx.fillStyle = PALETTE.ink; ctx.font = `600 15px ${FONT}`; ctx.fillText(state.dockMessage || 'He-3 converts to fuel on docking.', VIEW_W / 2, y + 64);
  ctx.textAlign = 'left'; ctx.font = `700 16px ${FONT}`; ctx.fillStyle = PALETTE.ink;
  ctx.fillText(`Fuel ${Math.ceil(state.fuel)}/${fuelCap(state)}    Hull ${Math.ceil(state.hull)}/${hullCap(state)}    Alloys ${state.alloys}    Data ${state.data}    He-3 ${state.he3}`, x + 36, y + 96);
  dockButton(ctx, state, x + 36, y + 112, 300, 40, 'F — Refuel (Alloys → fuel)', 'refuel');
  dockButton(ctx, state, x + 364, y + 112, 300, 40, 'R — Repair hull (Alloys)', 'repair');
  ctx.fillStyle = PALETTE.cyan; ctx.font = `700 17px ${FONT}`; ctx.fillText('UPGRADES — press 1–5 or click', x + 36, y + 186);
  UPGRADE_TRACKS.forEach((track, i) => {
    const level = state.upgrades[track.id];
    const cost = upgradeCost(state, track);
    const labelText = `${i + 1}. ${track.name} Lv${level}/3 — ${track.desc}${cost === null ? ' · MAX' : ` · ${cost} ${track.currency === 'alloys' ? 'Alloys' : 'Data'}`}`;
    dockButton(ctx, state, x + 36, y + 198 + i * 44, w - 72, 38, labelText, `buy:${track.id}`, cost !== null && state[track.currency] >= cost);
  });
  ctx.textAlign = 'center'; ctx.fillStyle = PALETTE.dim; ctx.font = `600 14px ${FONT}`;
  ctx.fillText('E or Esc — undock and continue the survey', VIEW_W / 2, y + h - 18);
}

function dockButton(ctx, state, x, y, w, h, text, action, enabled = true) {
  ctx.fillStyle = enabled ? 'rgba(47,185,216,0.18)' : 'rgba(255,255,255,0.05)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = enabled ? PALETTE.cyan : 'rgba(157,184,214,0.4)'; ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = enabled ? '#ffffff' : PALETTE.dim; ctx.font = `700 15px ${FONT}`; ctx.textAlign = 'left';
  ctx.fillText(text, x + 14, y + h / 2 + 5);
  state.buttons.push({ x, y, w, h, action });
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(3,6,16,0.72)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.font = `700 40px ${FONT}`;
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
  ctx.font = `600 17px ${FONT}`; ctx.fillStyle = PALETTE.dim; ctx.fillText('Press P to resume the survey', VIEW_W / 2, VIEW_H / 2 + 36);
}

export function drawTitleScreen(ctx, state) {
  drawSpace(ctx, state);
  ctx.fillStyle = 'rgba(3,6,16,0.55)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 380, 96, 760, 430);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.cyan; ctx.font = `700 16px ${FONT}`; ctx.fillText('MERIDIAN SURVEY PROGRAM', VIEW_W / 2, 142);
  ctx.fillStyle = '#ffffff'; ctx.font = `700 56px ${FONT}`; ctx.fillText('STARLANE SURVEYOR', VIEW_W / 2, 202);
  ctx.fillStyle = PALETTE.ink; ctx.font = `600 17px ${FONT}`;
  ctx.fillText('Chart all 12 worlds of the Solace system.', VIEW_W / 2, 244);
  ctx.fillText('Scan to reveal planets, fly fuel-hungry routes, discover and log every world,', VIEW_W / 2, 272);
  ctx.fillText('land your rover to harvest, and dock to upgrade — then come home.', VIEW_W / 2, 298);
  ctx.fillStyle = PALETTE.amber; ctx.font = `700 15px ${FONT}`;
  ctx.fillText('Far worlds pay more. Fuel and hull decide how brave a route can be.', VIEW_W / 2, 332);
  ctx.fillStyle = PALETTE.dim; ctx.font = `600 15px ${FONT}`;
  ctx.fillText('WASD thrust · Shift boost · Space scan · E discover / dock · L land rover', VIEW_W / 2, 378);
  ctx.fillText('M star chart (click a world to set course) · P pause · 0 mute', VIEW_W / 2, 404);
  ctx.fillStyle = '#ffffff'; ctx.font = `700 22px ${FONT}`;
  if (Math.sin(state.time * 2.4) > -0.35) ctx.fillText('Press Enter or click to launch', VIEW_W / 2, 468);
  drawDiscoveryLog(ctx, state);
}

export function drawEndScreen(ctx, state) {
  drawSpace(ctx, state);
  ctx.fillStyle = 'rgba(3,6,16,0.68)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 360, 130, 720, 400);
  ctx.textAlign = 'center';
  const win = state.endKind === 'victory';
  ctx.fillStyle = win ? PALETTE.teal : PALETTE.danger; ctx.font = `700 40px ${FONT}`;
  ctx.fillText(win ? 'SURVEY COMPLETE' : state.endKind === 'destroyed' ? 'SHIP LOST' : 'STRANDED', VIEW_W / 2, 196);
  ctx.fillStyle = PALETTE.ink; ctx.font = `600 17px ${FONT}`;
  ctx.fillText(win ? 'Twelve worlds charted and filed at Meridian Station.' : state.endKind === 'destroyed' ? 'The hull gave out among the belts and radiation.' : 'Out of fuel, far from home. The chart stays unfinished.', VIEW_W / 2, 232);
  ctx.font = `700 20px ${FONT}`; ctx.fillStyle = '#ffffff';
  ctx.fillText(`Chart ${chartCount(state)}/12 · Time ${formatClock(state.clock)} · Score ${formatUnits(scoreOf(state))}`, VIEW_W / 2, 282);
  ctx.font = `600 16px ${FONT}`; ctx.fillStyle = PALETTE.dim;
  ctx.fillText(`Alloys ${state.alloys} · Data ${state.data} · He-3 ${state.he3} · Scans ${state.stats.scans} · Landings ${state.stats.landings}`, VIEW_W / 2, 316);
  ctx.fillText(`Surface nodes harvested ${state.stats.nodesHarvested} · Derelicts salvaged ${state.stats.derelictsClaimed}`, VIEW_W / 2, 344);
  ctx.fillStyle = PALETTE.amber; ctx.font = `700 20px ${FONT}`;
  ctx.fillText('Press R to fly a new survey', VIEW_W / 2, 420);
  drawDiscoveryLog(ctx, state);
}
