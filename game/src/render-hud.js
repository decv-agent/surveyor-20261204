// HUD and screens: resource bar, discovery log, contracts, minimap, cards, dock, title, endings.
import { VIEW_W, VIEW_H, PALETTE, FONT } from './config.js';
import { chartCount, fuelCap, hullCap, objectiveText, scoreOf, routePlan } from './state.js';
import { formatClock, formatUnits } from './random.js';
import { UPGRADE_TRACKS, upgradeCost } from './upgrades.js';
import { drawSpace } from './render-space.js';
import { contractForPlanet, contractTargetPlanet } from './contracts.js';

export function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1.6; ctx.strokeRect(x, y, w, h);
}

export function drawHud(ctx, state) {
  drawTopBar(ctx, state);
  drawDiscoveryLog(ctx, state);
  drawContractsPanel(ctx, state);
  drawMinimap(ctx, state);
  drawTargetCard(ctx, state);
  drawApproachBanner(ctx, state);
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
  ctx.fillText(`Engine ${state.upgrades.engine} · Scanner ${state.upgrades.scanner} · Shield ${state.upgrades.shield} · Scoop ${state.upgrades.scoop} · Tanks ${state.upgrades.tanks} · Contracts paid ${state.stats.contractsDone || 0}`, 28, 68);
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
  const x = VIEW_W - 348, y = 10, w = 336, h = 238;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.cyan; ctx.font = `700 16px ${FONT}`; ctx.fillText('DISCOVERY LOG', x + 14, y + 26);
  ctx.fillStyle = PALETTE.dim; ctx.font = `600 12px ${FONT}`; ctx.fillText('what the survey has found', x + 160, y + 26);
  // Full sentences, wrapped — a log that truncates every find reads as
  // unfinished; wrapped entries show the survey actually happened.
  const entries = state.log.slice(-5);
  let ly = y + 52;
  for (const e of entries) {
    ctx.fillStyle = PALETTE.dim; ctx.font = `700 12px ${FONT}`;
    ctx.fillText(formatClock(e.t), x + 14, ly);
    ctx.fillStyle = e.kind === 'discovery' ? '#ffd23c' : e.kind === 'warn' ? PALETTE.danger : e.kind === 'scan' ? PALETTE.teal : PALETTE.ink;
    ctx.font = `600 13px ${FONT}`;
    const lines = wrapText(ctx, e.text, w - 86).slice(0, 2);
    lines.forEach((line, li) => ctx.fillText(line, x + 76, ly + li * 15));
    ly += Math.max(2, lines.length) * 15 + 7;
  }
}

export function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) { lines.push(line); line = word; }
    else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}

function truncate(s, n) { return s.length > n ? `${s.slice(0, n - 1)}…` : s; }

// Three paid survey jobs under the top bar. Each row shows the payout and
// progress, so the next route is a choice between jobs, not just worlds.
export function drawContractsPanel(ctx, state) {
  if (!state.contracts || state.chartOpen || state.dockOpen) return;
  // While a discovery card holds the top centre, the board drops below it
  // so the two panels never stack text over text.
  const x = 12, y = state.discoveryCard ? 352 : 84, w = 392, h = 118;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.amber; ctx.font = `700 14px ${FONT}`;
  ctx.fillText('SURVEY CONTRACTS', x + 12, y + 22);
  ctx.fillStyle = PALETTE.dim; ctx.font = `600 11.5px ${FONT}`;
  ctx.fillText('paid on completion · station posts a new job', x + 168, y + 22);
  state.contracts.forEach((c, i) => {
    const ry = y + 44 + i * 25;
    ctx.fillStyle = '#ffd23c'; ctx.font = `700 13px ${FONT}`;
    ctx.fillText('▸', x + 12, ry);
    ctx.fillStyle = PALETTE.ink; ctx.font = `700 13.5px ${FONT}`;
    ctx.fillText(c.title, x + 30, ry);
    ctx.fillStyle = PALETTE.teal; ctx.font = `700 12.5px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(c.rewardText, x + w - 12, ry);
    ctx.textAlign = 'left';
    if (c.need > 1) {
      ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(x + 30, ry + 5, 120, 5);
      ctx.fillStyle = PALETTE.teal; ctx.fillRect(x + 30, ry + 5, 120 * Math.min(1, c.have / c.need), 5);
      ctx.fillStyle = PALETTE.dim; ctx.font = `600 11px ${FONT}`;
      ctx.fillText(`${c.have}/${c.need}`, x + 158, ry + 11);
    } else {
      ctx.fillStyle = PALETTE.dim; ctx.font = `600 11px ${FONT}`;
      ctx.fillText(c.detail, x + 30, ry + 11);
    }
  });
}

// Big approach banner when the course world comes into range: the moment
// a long route turns into a discovery, named in the middle of the frame.
export function drawApproachBanner(ctx, state) {
  if (!state.course || state.discoveryCard || state.chartOpen || state.dockOpen) return;
  const planet = state.system.planets.find((p) => p.id === state.course.id);
  if (!planet || planet.charted) return;
  const d = Math.hypot(planet.x - state.ship.x, planet.y - state.ship.y);
  if (d > 820) return;
  const contract = contractForPlanet(state, planet);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(3,6,16,0.45)';
  ctx.fillRect(VIEW_W / 2 - 330, 92, 660, 74);
  ctx.fillStyle = '#ffffff'; ctx.font = `700 34px ${FONT}`;
  ctx.strokeStyle = 'rgba(0,0,10,0.8)'; ctx.lineWidth = 5;
  const title = `${planet.name.toUpperCase()} IN RANGE`;
  ctx.strokeText(title, VIEW_W / 2, 128); ctx.fillText(title, VIEW_W / 2, 128);
  ctx.fillStyle = PALETTE.cyan; ctx.font = `700 15px ${FONT}`;
  const sub = contract
    ? `${planet.kind} · contract pays ${contract.rewardText} · E discovers in orbit`
    : `${planet.kind} · yields ≈ ${planet.yields.alloys} Alloys · ${planet.yields.data} Data · ${planet.yields.he3} He-3 · E discovers in orbit`;
  ctx.strokeText(sub, VIEW_W / 2, 152); ctx.fillText(sub, VIEW_W / 2, 152);
}

// Course-target card under the log: what this world is, what it pays, and
// whether the round trip home still works — the route decision in one card.
export function drawTargetCard(ctx, state) {
  if (!state.course || state.chartOpen || state.dockOpen) return;
  const planet = state.system.planets.find((p) => p.id === state.course.id);
  if (!planet) return;
  const plan = routePlan(state, planet.x, planet.y);
  if (plan.dist > 2000) return;
  const x = VIEW_W - 348, y = 258, w = 336, h = 184;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = '#040a18'; ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = planet.colors[0]; ctx.fillRect(x, y, w, 6);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff'; ctx.font = `700 21px ${FONT}`;
  ctx.fillText(planet.name, x + 14, y + 34);
  ctx.fillStyle = PALETTE.cyan; ctx.font = `700 13px ${FONT}`;
  ctx.fillText(`${planet.kind.toUpperCase()} · ${Math.round(plan.dist).toLocaleString('en-US')}u`, x + 14, y + 54);
  ctx.fillStyle = PALETTE.ink; ctx.font = `600 13.5px ${FONT}`;
  ctx.fillText(planet.charted ? 'Charted ✓ — L lands the rover for surface sites' : `Yields ≈ ${planet.yields.alloys} Alloys · ${planet.yields.data} Data · ${planet.yields.he3} He-3`, x + 14, y + 76);
  ctx.font = `italic 600 12.5px ${FONT}`; ctx.fillStyle = PALETTE.dim;
  wrapText(ctx, planet.lore, w - 28).slice(0, 2).forEach((line, i) => ctx.fillText(line, x + 14, y + 96 + i * 16));
  const verdictColor = plan.verdict === 'SAFE RETURN' ? PALETTE.teal : plan.verdict === 'TIGHT RETURN' ? PALETTE.amber : PALETTE.danger;
  ctx.fillStyle = PALETTE.ink; ctx.font = `700 13.5px ${FONT}`;
  ctx.fillText(`Round trip ~${plan.out} out + ~${plan.home} home = ${plan.total} fuel`, x + 14, y + 136);
  ctx.fillStyle = verdictColor; ctx.font = `700 14px ${FONT}`;
  ctx.fillText(`Reserve ${plan.reserve} — ${plan.verdict}`, x + 14, y + 156);
  const contract = contractForPlanet(state, planet);
  ctx.fillStyle = PALETTE.amber; ctx.font = `700 12.5px ${FONT}`;
  ctx.fillText(contract ? `★ Contract target — pays ${contract.rewardText}` : 'E discovers in orbit · M opens the chart', x + 14, y + 174);
}

export function drawMinimap(ctx, state) {
  const w = 216, h = 216, x = VIEW_W - w - 14, y = VIEW_H - h - 48;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'left'; ctx.fillStyle = PALETTE.cyan; ctx.font = `700 13px ${FONT}`; ctx.fillText('SOLACE REACH MAP', x + 10, y + 20);
  ctx.fillStyle = PALETTE.dim; ctx.font = `600 10px ${FONT}`; ctx.textAlign = 'right'; ctx.fillText('far = rich', x + w - 10, y + 20); ctx.textAlign = 'left';
  const s = (w - 20) / 3600;
  const mx = (wx) => x + 10 + wx * s, my = (wy) => y + 26 + wy * s * 0.9;
  // reach rings: inner, belt and outer reaches the route planner prices
  ctx.strokeStyle = 'rgba(87,230,255,0.16)'; ctx.lineWidth = 1;
  for (const r of [710, 1190, 1635]) { ctx.beginPath(); ctx.arc(mx(1800), my(1800), r * s, 0, Math.PI * 2); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(255,120,80,0.4)'; ctx.setLineDash([3, 3]);
  ctx.beginPath(); ctx.arc(mx(1800), my(1800), state.system.star.radiationRadius * s, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(mx(state.system.star.x), my(state.system.star.y), 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.cyan; ctx.fillRect(mx(state.system.station.x) - 3.5, my(state.system.station.y) - 3.5, 7, 7);
  for (const p of state.system.planets) {
    ctx.fillStyle = p.charted ? p.colors[0] : p.scanned ? PALETTE.amber : 'rgba(157,184,214,0.4)';
    ctx.beginPath(); ctx.arc(mx(p.x), my(p.y), p.charted ? 5.5 : 4, 0, Math.PI * 2); ctx.fill();
    if (p.charted) { ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(mx(p.x), my(p.y), 5.5, 0, Math.PI * 2); ctx.stroke(); }
  }
  for (const d of state.system.derelicts) if (d.scanned && !d.claimed) { ctx.fillStyle = PALETTE.amber; ctx.fillRect(mx(d.x) - 3, my(d.y) - 3, 6, 6); }
  // contract targets carry a star so paid work is visible at a glance
  ctx.fillStyle = '#ffd23c'; ctx.font = `700 13px ${FONT}`; ctx.textAlign = 'center';
  for (const c of state.contracts || []) {
    const t = contractTargetPlanet(state, c);
    if (t) ctx.fillText('★', mx(t.x) + 9, my(t.y) - 6);
  }
  if (state.course) { ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(mx(state.course.x), my(state.course.y), 8.5, 0, Math.PI * 2); ctx.stroke(); }
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(mx(state.ship.x), my(state.ship.y), 4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.shipAccent; ctx.beginPath(); ctx.arc(mx(state.ship.x), my(state.ship.y), 7.5, 0, Math.PI * 2); ctx.stroke();
  ctx.textAlign = 'left'; ctx.fillStyle = PALETTE.dim; ctx.font = `600 10px ${FONT}`;
  ctx.fillText('✓ charted · ● scanned · ★ job', x + 10, y + h - 8);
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
  const { planet, gained, lead, contractDone } = state.discoveryCard;
  const w = 620, h = contractDone ? 224 : 200, x = VIEW_W / 2 - w / 2, y = 92;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = '#040a18'; ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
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
  let ly = y + 172;
  if (contractDone) {
    ctx.fillStyle = '#ffd23c'; ctx.font = `700 16px ${FONT}`;
    ctx.fillText(`★ CONTRACT PAID — ${contractDone.title}: ${contractDone.rewardText}`, VIEW_W / 2, ly);
    ly += 24;
  }
  if (lead) {
    ctx.fillStyle = PALETTE.amber; ctx.font = `700 15px ${FONT}`;
    ctx.fillText(`NEW LEAD → ${lead.name} · ${lead.dist.toLocaleString('en-US')}u — echo triangulated${lead.plotted ? ', course plotted' : ', marked on your chart'}`, VIEW_W / 2, ly);
  }
  ctx.fillStyle = PALETTE.amber; ctx.font = `700 13.5px ${FONT}`;
  ctx.fillText('Press L to land the rover and harvest surface sites · M charts the lead', VIEW_W / 2, y + h - 12);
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
  ctx.fillText('Scan to reveal planets, work paid survey contracts, discover and log every world,', VIEW_W / 2, 272);
  ctx.fillText('land your rover on 48 surface sites, dock to upgrade — then come home.', VIEW_W / 2, 298);
  ctx.fillStyle = PALETTE.amber; ctx.font = `700 15px ${FONT}`;
  ctx.fillText('Far worlds pay more. Every route is priced round-trip: out, home, reserve.', VIEW_W / 2, 332);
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
  ctx.fillText(`Surface sites harvested ${state.stats.nodesHarvested} · Derelicts salvaged ${state.stats.derelictsClaimed} · Contracts paid ${state.stats.contractsDone || 0}`, VIEW_W / 2, 344);
  ctx.fillStyle = PALETTE.amber; ctx.font = `700 20px ${FONT}`;
  ctx.fillText('Press R to fly a new survey', VIEW_W / 2, 420);
  drawDiscoveryLog(ctx, state);
}
