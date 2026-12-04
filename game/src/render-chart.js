// Full star chart overlay: twelve worlds, route line and click-to-set-course.
import { VIEW_W, VIEW_H, PALETTE, FONT, WORLD_SIZE } from './config.js';
import { panel } from './render-hud.js';
import { chartCount, estimateRouteFuel } from './state.js';
import { formatUnits } from './random.js';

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
  ctx.fillText(`Charted ${chartCount(state)}/12 · click a world to set course · M or Esc closes`, 90, 108);
  // orbit rings
  ctx.strokeStyle = 'rgba(87,230,255,0.14)';
  const c0 = chartPoint(WORLD_SIZE / 2, WORLD_SIZE / 2);
  for (const r of [430, 835, 1190, 1500]) { ctx.beginPath(); ctx.arc(c0.x, c0.y, (r / WORLD_SIZE) * CHART.size, 0, Math.PI * 2); ctx.stroke(); }
  // route
  if (state.course) {
    const a = chartPoint(state.ship.x, state.ship.y);
    const b = chartPoint(state.course.x, state.course.y);
    ctx.strokeStyle = '#ffd23c'; ctx.setLineDash([8, 6]); ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
  }
  // star + station + ship
  ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(c0.x, c0.y, 10, 0, Math.PI * 2); ctx.fill();
  ctx.font = `700 12px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('SOLACE', c0.x, c0.y + 24);
  const stp = chartPoint(state.system.station.x, state.system.station.y);
  ctx.fillStyle = PALETTE.cyan; ctx.fillRect(stp.x - 5, stp.y - 5, 10, 10);
  ctx.fillText('STATION', stp.x, stp.y + 22);
  // planets
  for (const p of state.system.planets) {
    const c = chartPoint(p.x, p.y);
    const selected = state.course && state.course.id === p.id;
    if (selected) { ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(c.x, c.y, 17, 0, Math.PI * 2); ctx.stroke(); }
    if (p.charted) {
      ctx.fillStyle = p.colors[0]; ctx.beginPath(); ctx.arc(c.x, c.y, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.font = `700 12px ${FONT}`; ctx.fillText('✓', c.x, c.y + 4);
      ctx.fillStyle = '#8fe3ff'; ctx.font = `700 12px ${FONT}`; ctx.fillText(p.name, c.x, c.y + 28);
    } else if (p.scanned) {
      ctx.strokeStyle = PALETTE.amber; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(c.x, c.y, 11, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = PALETTE.amber; ctx.font = `700 12px ${FONT}`; ctx.fillText(p.name, c.x, c.y + 28);
    } else {
      ctx.fillStyle = 'rgba(157,184,214,0.5)'; ctx.font = `700 16px ${FONT}`; ctx.fillText('?', c.x, c.y + 6);
    }
  }
  for (const d of state.system.derelicts) {
    if (!d.scanned) continue;
    const c = chartPoint(d.x, d.y);
    ctx.fillStyle = d.claimed ? 'rgba(157,184,214,0.5)' : PALETTE.amber;
    ctx.fillRect(c.x - 4, c.y - 4, 8, 8);
  }
  const shp = chartPoint(state.ship.x, state.ship.y);
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(shp.x, shp.y, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.shipAccent; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(shp.x, shp.y, 9, 0, Math.PI * 2); ctx.stroke();
  drawChartSidePanel(ctx, state);
}

export function drawChartSidePanel(ctx, state) {
  const x = 660, y = 130, w = 470;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.cyan; ctx.font = `700 18px ${FONT}`; ctx.fillText('ROUTE PLANNER', x, y);
  ctx.fillStyle = PALETTE.ink; ctx.font = `600 15px ${FONT}`;
  ctx.fillText(`Fuel ${Math.ceil(state.fuel)} · Hull ${Math.ceil(state.hull)} · Alloys ${state.alloys} · Data ${state.data} · He-3 ${state.he3}`, x, y + 28);
  if (!state.course) {
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText('No course set. Click any world on the chart', x, y + 66);
    ctx.fillText('to plot a route and see its fuel cost.', x, y + 88);
  } else {
    const d = Math.hypot(state.course.x - state.ship.x, state.course.y - state.ship.y);
    const est = estimateRouteFuel(state, d);
    const p = state.system.planets.find((pl) => pl.id === state.course.id);
    ctx.fillStyle = '#ffd23c'; ctx.font = `700 22px ${FONT}`; ctx.fillText(state.course.name, x, y + 66);
    ctx.fillStyle = PALETTE.ink; ctx.font = `600 16px ${FONT}`;
    ctx.fillText(`Distance ${formatUnits(d)}u · estimated fuel ${est} (have ${Math.ceil(state.fuel)})`, x, y + 94);
    ctx.fillStyle = est <= state.fuel ? PALETTE.teal : PALETTE.danger;
    ctx.fillText(est <= state.fuel ? 'Route is flyable on current fuel.' : 'Not enough fuel — dock or harvest He-3 first.', x, y + 120);
    if (p) {
      ctx.fillStyle = PALETTE.dim; ctx.font = `600 15px ${FONT}`;
      ctx.fillText(p.charted ? `${p.kind} — charted ✓ · land with L for surface nodes` : p.scanned ? `${p.kind} — yields ≈ ${p.yields.alloys} Alloys · ${p.yields.data} Data · ${p.yields.he3} He-3` : 'Unscanned — fly within scanner range and press Space', x, y + 150);
      if (p.charted || p.scanned) ctx.fillText(`“${p.lore.slice(0, 58)}…”`, x, y + 176);
    }
  }
  ctx.fillStyle = PALETTE.cyan; ctx.font = `700 16px ${FONT}`; ctx.fillText('WORLD LEDGER', x, y + 224);
  ctx.font = `600 13.5px ${FONT}`;
  state.system.planets.forEach((p, i) => {
    const ly = y + 248 + i * 19;
    ctx.fillStyle = p.charted ? p.colors[0] : p.scanned ? PALETTE.amber : 'rgba(157,184,214,0.6)';
    const tag = p.charted ? 'charted ✓' : p.scanned ? 'scanned' : 'unknown';
    ctx.fillText(`${p.charted || p.scanned ? p.name : 'Unknown world'} — ${tag}`, x, ly);
  });
}
