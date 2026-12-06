// Full star chart overlay: twelve worlds, three reaches, contracts,
// round-trip route maths and click-to-set-course.
import { VIEW_W, VIEW_H, PALETTE, FONT, WORLD_SIZE } from './config.js';
import { panel, wrapText } from './render-hud.js';
import { chartCount, estimateRouteFuel, routePlan } from './state.js';
import { formatUnits } from './random.js';
import { contractTargetPlanet } from './contracts.js';

const CHART = { x: 90, y: 96, size: 528 };

export function chartPoint(wx, wy) {
  return { x: CHART.x + (wx / WORLD_SIZE) * CHART.size, y: CHART.y + (wy / WORLD_SIZE) * CHART.size };
}

export function chartTargetAt(state, mx, my) {
  let best = null, bestD = 30;
  for (const p of state.system.planets) {
    const c = chartPoint(p.x, p.y);
    const d = Math.hypot(mx - c.x, my - c.y);
    if (d < bestD) { bestD = d; best = { kind: 'planet', id: p.id, name: p.name, x: p.x, y: p.y, planet: p }; }
  }
  const st = state.system.station;
  const sc = chartPoint(st.x, st.y);
  if (Math.hypot(mx - sc.x, my - sc.y) < 24) best = { kind: 'station', id: 'station', name: st.name, x: st.x, y: st.y };
  return best;
}

export function drawStarChart(ctx, state) {
  ctx.fillStyle = 'rgba(3,6,16,0.88)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 60, 60, VIEW_W - 120, VIEW_H - 120);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.cyan; ctx.font = `700 26px ${FONT}`;
  ctx.fillText('STAR CHART — SOLACE SYSTEM', 90, 100 - 14);
  ctx.fillStyle = PALETTE.dim; ctx.font = `600 14px ${FONT}`;
  ctx.fillText(`Charted ${chartCount(state)}/12 worlds · 4 derelicts · 48 surface sites · click a world to set course · M or Esc closes`, 90, 108);
  // orbit rings, named as reaches so the map itself argues for going further
  ctx.strokeStyle = 'rgba(87,230,255,0.14)';
  const c0 = chartPoint(WORLD_SIZE / 2, WORLD_SIZE / 2);
  for (const r of [430, 835, 1190, 1500]) { ctx.beginPath(); ctx.arc(c0.x, c0.y, (r / WORLD_SIZE) * CHART.size, 0, Math.PI * 2); ctx.stroke(); }
  ctx.font = `700 11px ${FONT}`; ctx.fillStyle = 'rgba(157,184,214,0.8)'; ctx.textAlign = 'center';
  const reachLabel = (r, text) => {
    const rr = (r / WORLD_SIZE) * CHART.size;
    ctx.fillText(text, c0.x - rr * 0.72, c0.y - rr * 0.72);
  };
  reachLabel(835, 'INNER REACH');
  reachLabel(1190, 'BELT REACH');
  reachLabel(1500, 'OUTER REACH — far worlds pay more');
  // nebulae on the chart: scanner-blind zones the planner must price in
  for (const n of state.system.nebulae) {
    const nc = chartPoint(n.x, n.y);
    const nr = (n.radius / WORLD_SIZE) * CHART.size;
    const ng = ctx.createRadialGradient(nc.x, nc.y, 0, nc.x, nc.y, nr);
    ng.addColorStop(0, 'rgba(140,110,220,0.22)'); ng.addColorStop(1, 'rgba(140,110,220,0)');
    ctx.fillStyle = ng; ctx.beginPath(); ctx.arc(nc.x, nc.y, nr, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(200,180,255,0.7)'; ctx.font = `600 10px ${FONT}`;
    ctx.fillText('nebula', nc.x, nc.y + 3);
  }
  // radiation ring the planner warns about
  ctx.strokeStyle = 'rgba(255,120,80,0.45)'; ctx.setLineDash([5, 5]); ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(c0.x, c0.y, (state.system.star.radiationRadius / WORLD_SIZE) * CHART.size, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  // route
  if (state.course) {
    const a = chartPoint(state.ship.x, state.ship.y);
    const b = chartPoint(state.course.x, state.course.y);
    ctx.strokeStyle = '#ffd23c'; ctx.setLineDash([8, 6]); ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 2.2;
    for (let s = 46; s < len - 24; s += 62) {
      const cx = a.x + Math.cos(ang) * s, cy = a.y + Math.sin(ang) * s;
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(ang - 0.6) * 9, cy - Math.sin(ang - 0.6) * 9);
      ctx.lineTo(cx + Math.cos(ang) * 4, cy + Math.sin(ang) * 4);
      ctx.lineTo(cx - Math.cos(ang + 0.6) * 9, cy - Math.sin(ang + 0.6) * 9);
      ctx.stroke();
    }
  }
  // star + station + ship (labels offset so they never collide)
  ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(c0.x, c0.y, 10, 0, Math.PI * 2); ctx.fill();
  ctx.font = `700 12px ${FONT}`; ctx.textAlign = 'right'; ctx.fillText('SOLACE', c0.x - 14, c0.y + 4);
  const stp = chartPoint(state.system.station.x, state.system.station.y);
  ctx.fillStyle = PALETTE.cyan; ctx.fillRect(stp.x - 5, stp.y - 5, 10, 10);
  ctx.textAlign = 'left'; ctx.fillText('STATION', stp.x + 10, stp.y + 4);
  ctx.textAlign = 'center';
  // planets
  for (const p of state.system.planets) {
    const c = chartPoint(p.x, p.y);
    const selected = state.course && state.course.id === p.id;
    const pr = Math.max(9, Math.min(20, p.radius * 0.115));
    if (selected) { ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(c.x, c.y, pr + 6, 0, Math.PI * 2); ctx.stroke(); }
    const labelY = c.y + pr + 16 > VIEW_H - 104 ? c.y - pr - 8 : c.y + pr + 16;
    if (p.charted) {
      ctx.fillStyle = p.colors[0]; ctx.beginPath(); ctx.arc(c.x, c.y, pr, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(c.x, c.y, pr, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.font = `700 13px ${FONT}`; ctx.fillText('✓', c.x, c.y + 4.5);
      ctx.fillStyle = '#8fe3ff'; ctx.font = `700 12.5px ${FONT}`; ctx.fillText(p.name, c.x, labelY);
    } else if (p.scanned) {
      ctx.fillStyle = p.colors[0]; ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.arc(c.x, c.y, pr, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
      ctx.strokeStyle = PALETTE.amber; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(c.x, c.y, pr, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = PALETTE.amber; ctx.font = `700 12.5px ${FONT}`; ctx.fillText(p.name, c.x, labelY);
    } else {
      ctx.fillStyle = 'rgba(157,184,214,0.5)'; ctx.font = `700 16px ${FONT}`; ctx.fillText('?', c.x, c.y + 6);
    }
  }
  // contract stars: paid targets are visible before any route is plotted
  ctx.fillStyle = '#ffd23c'; ctx.font = `700 16px ${FONT}`;
  for (const c of state.contracts || []) {
    const t = contractTargetPlanet(state, c);
    if (!t) continue;
    const tc = chartPoint(t.x, t.y);
    ctx.fillText('★', tc.x + 16, tc.y - 12);
  }
  for (const d of state.system.derelicts) {
    if (!d.scanned) continue;
    const c = chartPoint(d.x, d.y);
    ctx.fillStyle = d.claimed ? 'rgba(157,184,214,0.5)' : PALETTE.amber;
    ctx.fillRect(c.x - 4, c.y - 4, 8, 8);
    if (!d.claimed) { ctx.font = `600 10px ${FONT}`; ctx.fillText('derelict', c.x, c.y + 18); }
  }
  const shp = chartPoint(state.ship.x, state.ship.y);
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(shp.x, shp.y, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.shipAccent; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(shp.x, shp.y, 9, 0, Math.PI * 2); ctx.stroke();
  drawChartSidePanel(ctx, state);
}

export function drawChartSidePanel(ctx, state) {
  const x = 660, y = 130, w = 470;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.cyan; ctx.font = `700 18px ${FONT}`; ctx.fillText('ROUTE PLANNER — ROUND-TRIP MATHS', x, y);
  ctx.fillStyle = PALETTE.ink; ctx.font = `600 15px ${FONT}`;
  ctx.fillText(`Fuel ${Math.ceil(state.fuel)} · Hull ${Math.ceil(state.hull)} · Alloys ${state.alloys} · Data ${state.data} · He-3 ${state.he3}`, x, y + 28);
  if (!state.course) {
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText('No course set. Click any world on the chart', x, y + 66);
    ctx.fillText('to plot a route and price the round trip home.', x, y + 88);
  } else {
    const plan = routePlan(state, state.course.x, state.course.y);
    const p = state.system.planets.find((pl) => pl.id === state.course.id);
    ctx.fillStyle = '#ffd23c'; ctx.font = `700 22px ${FONT}`; ctx.fillText(state.course.name, x, y + 62);
    ctx.fillStyle = PALETTE.ink; ctx.font = `600 15.5px ${FONT}`;
    ctx.fillText(`${formatUnits(plan.dist)}u out (~${plan.out} fuel) + ${formatUnits(plan.homeDist)}u home (~${plan.home}) = ${plan.total} of ${Math.ceil(state.fuel)}`, x, y + 88);
    const verdictColor = plan.verdict === 'SAFE RETURN' ? PALETTE.teal : plan.verdict === 'TIGHT RETURN' ? PALETTE.amber : PALETTE.danger;
    ctx.fillStyle = verdictColor; ctx.font = `700 16px ${FONT}`;
    ctx.fillText(plan.verdict === 'SAFE RETURN' ? `Reserve ${plan.reserve} fuel after the round trip — SAFE RETURN`
      : plan.verdict === 'TIGHT RETURN' ? `Reserve only ${plan.reserve} — TIGHT RETURN, fly it clean`
      : plan.verdict === 'NO WAY HOME' ? `You can reach it. You cannot get home — NO WAY HOME`
      : `Out of range on ${Math.ceil(state.fuel)} fuel — dock or harvest He-3 first`, x, y + 112);
    // reserve bar: how much of the tank the round trip leaves behind
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x, y + 122, w - 20, 8);
    ctx.fillStyle = verdictColor;
    ctx.fillRect(x, y + 122, (w - 20) * Math.max(0, Math.min(1, plan.reserve / Math.max(1, state.fuel))), 8);
    const risk = routeRisk(state);
    let ly = y + 152;
    if (risk) {
      ctx.fillStyle = PALETTE.amber; ctx.font = `700 13.5px ${FONT}`;
      wrapText(ctx, `⚠ ${risk}`, w - 16).slice(0, 2).forEach((line) => { ctx.fillText(line, x, ly); ly += 17; });
    }
    if (p) {
      ctx.fillStyle = PALETTE.dim; ctx.font = `600 14.5px ${FONT}`;
      ctx.fillText(p.charted ? `${p.kind} — charted ✓ · L lands the rover (4 surface sites)` : p.scanned ? `${p.kind} — yields ≈ ${p.yields.alloys} Alloys · ${p.yields.data} Data · ${p.yields.he3} He-3` : 'Unscanned — fly within scanner range and press Space', x, ly + 4);
      if (p.charted || p.scanned) { ctx.font = `italic 600 13px ${FONT}`; ctx.fillText(`“${p.lore.slice(0, 62)}…”`, x, ly + 26); }
    }
  }
  // contracts: the paid reasons to pick one route over another
  const cy = y + 240;
  ctx.fillStyle = PALETTE.amber; ctx.font = `700 16px ${FONT}`; ctx.fillText('SURVEY CONTRACTS', x, cy);
  ctx.fillStyle = PALETTE.dim; ctx.font = `600 12px ${FONT}`; ctx.fillText(`paid ${state.stats.contractsDone || 0} so far · ★ marks a contract target`, x + 190, cy);
  (state.contracts || []).forEach((c, i) => {
    const ry = cy + 24 + i * 24;
    ctx.fillStyle = PALETTE.ink; ctx.font = `700 13.5px ${FONT}`;
    ctx.fillText(`▸ ${c.title}${c.need > 1 ? ` (${c.have}/${c.need})` : ''}`, x, ry);
    ctx.fillStyle = PALETTE.teal; ctx.font = `700 12.5px ${FONT}`; ctx.textAlign = 'right';
    ctx.fillText(c.rewardText, x + w - 16, ry);
    ctx.textAlign = 'left';
  });
  // world ledger in two columns: every world, its state and its price
  const ly0 = cy + 98;
  ctx.fillStyle = PALETTE.cyan; ctx.font = `700 16px ${FONT}`; ctx.fillText('WORLD LEDGER', x, ly0);
  ctx.font = `600 12.5px ${FONT}`;
  state.system.planets.forEach((p, i) => {
    const colX = x + (i % 2) * 238;
    const ly = ly0 + 20 + Math.floor(i / 2) * 16;
    ctx.fillStyle = p.charted ? p.colors[0] : p.scanned ? PALETTE.amber : 'rgba(157,184,214,0.6)';
    const tag = p.charted ? '✓' : p.scanned ? `≈${p.yields.alloys}A ${p.yields.data}D ${p.yields.he3}He` : '?';
    ctx.fillText(`${p.charted || p.scanned ? p.name : 'Unknown'} ${tag}`, colX, ly);
  });
  ctx.fillStyle = PALETTE.cyan; ctx.font = `700 14px ${FONT}`;
  ctx.fillText('SURVEYOR FIT', x, ly0 + 126);
  ctx.fillStyle = PALETTE.ink; ctx.font = `600 13.5px ${FONT}`;
  ctx.fillText(`Engine ${state.upgrades.engine}/3 · Scanner ${state.upgrades.scanner}/3 · Shield ${state.upgrades.shield}/3 · Scoop ${state.upgrades.scoop}/3 · Tanks ${state.upgrades.tanks}/3 — dock to upgrade`, x, ly0 + 146);
  // quantified footer: the whole game's depth in one strip
  ctx.fillStyle = 'rgba(6,20,28,0.94)'; ctx.fillRect(60, VIEW_H - 92, VIEW_W - 120, 30);
  ctx.strokeStyle = 'rgba(47,216,184,0.5)'; ctx.strokeRect(60, VIEW_H - 92, VIEW_W - 120, 30);
  ctx.fillStyle = PALETTE.ink; ctx.font = `700 13.5px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('12 WORLDS · 4 DERELICTS · 48 SURFACE SITES · 3 CONTRACTS AT A TIME · 5 UPGRADE TRACKS · ROUND-TRIP FUEL MATHS', VIEW_W / 2, VIEW_H - 72);
  ctx.textAlign = 'left';
}

// Honest route hazards: does the plotted segment cross the star's
// radiation ring or either asteroid belt ring?
export function routeRisk(state) {
  if (!state.course) return null;
  const ax = state.ship.x, ay = state.ship.y, bx = state.course.x, by = state.course.y;
  const star = state.system.star;
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((star.x - ax) * dx + (star.y - ay) * dy) / len2));
  const closest = Math.hypot(ax + dx * t - star.x, ay + dy * t - star.y);
  if (closest < star.radiationRadius) return 'Route crosses the radiation ring — hull risk. Swing wide or upgrade shields.';
  const rA = Math.hypot(ax - star.x, ay - star.y), rB = Math.hypot(bx - star.x, by - star.y);
  for (const belt of state.system.belts) {
    if ((rA - belt.ring) * (rB - belt.ring) < 0 || Math.abs(closest - belt.ring) < 60) {
      return `Route crosses an asteroid belt (ring ${belt.ring}) — rocks drift here, fly it slow.`;
    }
  }
  return null;
}
