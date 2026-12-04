// Space rendering: starfield, star, planets, ship, scan ring and nav route.
import { VIEW_W, VIEW_H, CAMERA_SCALE, PALETTE, FONT } from './config.js';
import { asteroidPosition } from './world.js';
import { orbitRange } from './scan.js';

export function cameraFor(state) {
  return { x: state.ship.x - VIEW_W / (2 * CAMERA_SCALE), y: state.ship.y - VIEW_H / (2 * CAMERA_SCALE) };
}
export function worldToScreen(cam, x, y) { return { x: (x - cam.x) * CAMERA_SCALE, y: (y - cam.y) * CAMERA_SCALE }; }

export function drawSpace(ctx, state) {
  const cam = cameraFor(state);
  ctx.fillStyle = PALETTE.void; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawNebulae(ctx, state, cam);
  drawStarfield(ctx, state, cam);
  drawStar(ctx, state, cam);
  drawNavRoute(ctx, state, cam);
  drawStation(ctx, state, cam);
  for (const p of state.system.planets) drawPlanet(ctx, state, cam, p);
  for (const d of state.system.derelicts) drawDerelict(ctx, state, cam, d);
  drawAsteroids(ctx, state, cam);
  drawScanRing(ctx, state, cam);
  drawParticles(ctx, state, cam);
  drawShip(ctx, state, cam);
  drawWorldLabels(ctx, state, cam);
  drawPopups(ctx, state, cam);
}

export function drawStarfield(ctx, state, cam) {
  for (const s of state.system.stars) {
    const p = worldToScreen(cam, s.x, s.y);
    if (p.x < -4 || p.y < -4 || p.x > VIEW_W + 4 || p.y > VIEW_H + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(state.time * 1.7 + s.tw);
    ctx.fillStyle = `rgba(210,230,255,${0.35 + tw * 0.5})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, s.r, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawNebulae(ctx, state, cam) {
  const tints = ['rgba(90,60,180,0.16)', 'rgba(30,120,160,0.15)', 'rgba(160,60,110,0.13)'];
  for (const n of state.system.nebulae) {
    const p = worldToScreen(cam, n.x, n.y);
    const r = n.radius * CAMERA_SCALE;
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    g.addColorStop(0, tints[n.hue]); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawStar(ctx, state, cam) {
  const { star } = state.system;
  const p = worldToScreen(cam, star.x, star.y);
  const glowR = 340 * CAMERA_SCALE;
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowR);
  g.addColorStop(0, 'rgba(255,240,200,0.95)'); g.addColorStop(0.22, 'rgba(255,205,110,0.55)');
  g.addColorStop(0.55, 'rgba(255,160,70,0.16)'); g.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, glowR, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,120,80,0.5)'; ctx.setLineDash([8, 8]); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(p.x, p.y, star.radiationRadius * CAMERA_SCALE, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(p.x, p.y, star.radius * CAMERA_SCALE, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(p.x - 8, p.y - 6, star.radius * CAMERA_SCALE * 0.55, 0, Math.PI * 2); ctx.fill();
  label(ctx, p.x, p.y + star.radius * CAMERA_SCALE + 22, 'SOLACE STAR', '#ffd98a', 15);
  label(ctx, p.x, p.y + star.radius * CAMERA_SCALE + 40, 'radiation ring — hull hazard', 'rgba(255,160,120,0.9)', 12);
}

export function drawPlanet(ctx, state, cam, planet) {
  const p = worldToScreen(cam, planet.x, planet.y);
  const r = planet.radius * CAMERA_SCALE;
  if (p.x < -r - 80 || p.y < -r - 80 || p.x > VIEW_W + r + 80 || p.y > VIEW_H + r + 80) return;
  if (planet.charted || planet.scanned) {
    ctx.strokeStyle = planet.charted ? 'rgba(87,230,255,0.35)' : 'rgba(255,180,84,0.4)';
    ctx.setLineDash([6, 7]); ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(p.x, p.y, orbitRange(planet) * CAMERA_SCALE, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  }
  const g = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.35, r * 0.1, p.x, p.y, r);
  g.addColorStop(0, planet.colors[2]); g.addColorStop(0.45, planet.colors[0]); g.addColorStop(1, planet.colors[1]);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(p.x - r * 0.2 + i * r * 0.35, p.y - r * 0.25 + i * r * 0.3, r * 0.42, r * 0.13, -0.4, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = 'rgba(0,0,20,0.22)'; ctx.beginPath(); ctx.arc(p.x + r * 0.45, p.y + r * 0.3, r * 0.95, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (planet.id === 'gas') {
    ctx.strokeStyle = 'rgba(255,240,200,0.65)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 1.45, r * 0.34, -0.28, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
}

export function drawStation(ctx, state, cam) {
  const st = state.system.station;
  const p = worldToScreen(cam, st.x, st.y);
  ctx.strokeStyle = 'rgba(87,230,255,0.5)'; ctx.setLineDash([6, 7]);
  ctx.beginPath(); ctx.arc(p.x, p.y, 130 * CAMERA_SCALE, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(state.time * 0.12);
  ctx.strokeStyle = '#cfe9ff'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#57e6ff';
  for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; ctx.fillRect(Math.cos(a) * 26 - 4, Math.sin(a) * 26 - 4, 8, 8); }
  ctx.restore();
  ctx.fillStyle = '#ffb454'; ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, Math.PI * 2); ctx.fill();
  label(ctx, p.x, p.y + 52, 'MERIDIAN STATION', '#57e6ff', 15);
  label(ctx, p.x, p.y + 70, 'dock: refuel · repair · upgrades', 'rgba(157,184,214,0.95)', 12);
}

export function drawDerelict(ctx, state, cam, d) {
  if (!d.scanned && !d.claimed) return;
  const p = worldToScreen(cam, d.x, d.y);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(d.angle);
  ctx.fillStyle = d.claimed ? '#5a6a7a' : '#c8a06a';
  ctx.fillRect(-22, -6, 44, 12); ctx.fillRect(-6, -14, 14, 28);
  ctx.fillStyle = '#3a2f22'; ctx.fillRect(6, -3, 12, 6);
  ctx.restore();
  if (!d.claimed && Math.sin(state.time * 3) > 0) { ctx.fillStyle = '#ffb454'; ctx.beginPath(); ctx.arc(p.x + 14, p.y - 10, 3.5, 0, Math.PI * 2); ctx.fill(); }
}

export function drawAsteroids(ctx, state, cam) {
  ctx.fillStyle = '#8a93a3';
  for (const belt of state.system.belts) {
    for (const rock of belt.rocks) {
      const pos = asteroidPosition(belt, rock, state.time);
      const p = worldToScreen(cam, pos.x, pos.y);
      if (p.x < -30 || p.y < -30 || p.x > VIEW_W + 30 || p.y > VIEW_H + 30) continue;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(state.time * rock.spin + rock.angle);
      ctx.beginPath();
      const r = rock.radius * CAMERA_SCALE;
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const rr = r * (0.75 + ((i * 37) % 10) / 22); i === 0 ? ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.arc(-r * 0.25, -r * 0.2, r * 0.3, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#8a93a3';
      ctx.restore();
    }
  }
}

export function drawScanRing(ctx, state, cam) {
  if (!state.scan.active) return;
  const p = worldToScreen(cam, state.ship.x, state.ship.y);
  const r = state.scan.radius * CAMERA_SCALE;
  ctx.strokeStyle = 'rgba(87,230,255,0.9)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(87,230,255,0.25)'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1, r - 8), 0, Math.PI * 2); ctx.stroke();
  for (const b of state.blips) {
    const bp = worldToScreen(cam, b.x, b.y);
    ctx.strokeStyle = `rgba(255,210,60,${1 - b.t / 1.6})`; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(bp.x, bp.y, 10 + b.t * 26, 0, Math.PI * 2); ctx.stroke();
  }
}

export function drawNavRoute(ctx, state, cam) {
  if (!state.course) return;
  const a = worldToScreen(cam, state.ship.x, state.ship.y);
  const b = worldToScreen(cam, state.course.x, state.course.y);
  ctx.strokeStyle = 'rgba(255,210,60,0.85)'; ctx.setLineDash([10, 8]); ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
  ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(b.x, b.y, 16 + Math.sin(state.time * 3) * 3, 0, Math.PI * 2); ctx.stroke();
  const d = Math.round(Math.hypot(state.course.x - state.ship.x, state.course.y - state.ship.y));
  label(ctx, (a.x + b.x) / 2, (a.y + b.y) / 2 - 10, `${d.toLocaleString('en-US')}u`, '#ffd23c', 15);
}

export function drawParticles(ctx, state, cam) {
  for (const pt of state.particles) {
    const p = worldToScreen(cam, pt.x, pt.y);
    const a = 1 - pt.t / pt.life;
    ctx.fillStyle = `rgba(255,${150 + Math.floor(a * 80)},60,${a * 0.75})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, pt.r * a + 1, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawShip(ctx, state, cam) {
  const ship = state.ship;
  const p = worldToScreen(cam, ship.x, ship.y);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 18) {
    ctx.strokeStyle = 'rgba(87,230,255,0.55)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + ship.vx * 0.32, p.y + ship.vy * 0.32); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ship.heading);
  if (ship.thrusting) {
    const flick = 0.8 + Math.random() * 0.45;
    const len = (ship.boosting ? 44 : 30) * flick;
    const g = ctx.createLinearGradient(-16, 0, -16 - len, 0);
    g.addColorStop(0, 'rgba(255,240,190,0.95)'); g.addColorStop(0.4, 'rgba(255,150,50,0.8)'); g.addColorStop(1, 'rgba(255,90,30,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(-16, -6); ctx.lineTo(-16 - len, 0); ctx.lineTo(-16, 6); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = PALETTE.shipHull;
  ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(8, -11); ctx.lineTo(-16, -13); ctx.lineTo(-11, 0); ctx.lineTo(-16, 13); ctx.lineTo(8, 11); ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.shipAccent; ctx.fillRect(-16, -13, 9, 5); ctx.fillRect(-16, 8, 9, 5);
  ctx.fillStyle = '#2a4a6a'; ctx.beginPath(); ctx.ellipse(10, 0, 8, 5.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#cfe9ff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(-4, -9, 7, Math.PI * 0.9, Math.PI * 1.9); ctx.stroke();
  ctx.fillStyle = '#57e6ff'; ctx.beginPath(); ctx.arc(-4, -11, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  label(ctx, p.x, p.y + 34, 'SURVEYOR', 'rgba(234,246,255,0.9)', 12);
}

export function drawWorldLabels(ctx, state, cam) {
  for (const planet of state.system.planets) {
    const p = worldToScreen(cam, planet.x, planet.y);
    const r = planet.radius * CAMERA_SCALE;
    if (p.x < -90 || p.y < -90 || p.x > VIEW_W + 90 || p.y > VIEW_H + 90) continue;
    if (planet.charted) {
      label(ctx, p.x, p.y + r + 22, planet.name.toUpperCase(), '#8fe3ff', 16);
      label(ctx, p.x, p.y + r + 40, `${planet.kind} · charted ✓`, 'rgba(157,184,214,0.95)', 12);
    } else if (planet.scanned) {
      label(ctx, p.x, p.y + r + 22, planet.name.toUpperCase(), '#ffb454', 16);
      label(ctx, p.x, p.y + r + 40, `≈ ${planet.yields.alloys} Alloys · ${planet.yields.data} Data · ${planet.yields.he3} He-3`, 'rgba(255,210,150,0.95)', 12);
    } else {
      label(ctx, p.x, p.y + r + 22, '?', 'rgba(157,184,214,0.8)', 18);
    }
  }
  for (const d of state.system.derelicts) {
    if (!d.scanned) continue;
    const p = worldToScreen(cam, d.x, d.y);
    label(ctx, p.x, p.y + 34, d.claimed ? `${d.name} (salvaged)` : d.name, '#ffb454', 13);
  }
}

export function drawPopups(ctx, state, cam) {
  ctx.textAlign = 'center';
  for (const pop of state.popups) {
    const p = worldToScreen(cam, pop.x, pop.y);
    const a = Math.min(1, (pop.life - pop.t) / 0.6);
    ctx.globalAlpha = a;
    ctx.font = `700 17px ${FONT}`;
    ctx.strokeStyle = 'rgba(0,0,10,0.8)'; ctx.lineWidth = 4;
    ctx.strokeText(pop.text, p.x, p.y); ctx.fillStyle = pop.color; ctx.fillText(pop.text, p.x, p.y);
    ctx.globalAlpha = 1;
  }
}

export function label(ctx, x, y, text, color, size) {
  ctx.font = `700 ${size}px ${FONT}`; ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(0,0,10,0.75)'; ctx.lineWidth = 4; ctx.strokeText(text, x, y);
  ctx.fillStyle = color; ctx.fillText(text, x, y);
}
