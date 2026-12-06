// Space rendering: starfield, star, planets, ship, scan ring and nav route.
import { VIEW_W, VIEW_H, CAMERA_SCALE, PALETTE, FONT } from './config.js';
import { asteroidPosition } from './world.js';
import { orbitRange } from './scan.js';
import { estimateRouteFuel, routePlan } from './state.js';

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
  drawDiscoveryBurst(ctx, state, cam);
  drawParticles(ctx, state, cam);
  drawShip(ctx, state, cam);
  drawWorldLabels(ctx, state, cam);
  drawCourseChip(ctx, state, cam);
  drawPopups(ctx, state, cam);
}

export function drawStarfield(ctx, state, cam) {
  for (const s of state.system.stars) {
    const p = worldToScreen(cam, s.x, s.y);
    if (p.x < -4 || p.y < -4 || p.x > VIEW_W + 4 || p.y > VIEW_H + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(state.time * 1.7 + s.tw);
    ctx.fillStyle = `rgba(210,230,255,${0.35 + tw * 0.5})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, s.r, 0, Math.PI * 2); ctx.fill();
    if (s.r > 1.9) { // bright stars carry a four-point sparkle
      ctx.strokeStyle = `rgba(210,230,255,${0.25 + tw * 0.3})`; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p.x - 6, p.y); ctx.lineTo(p.x + 6, p.y);
      ctx.moveTo(p.x, p.y - 6); ctx.lineTo(p.x, p.y + 6);
      ctx.stroke();
    }
  }
}

export function drawNebulae(ctx, state, cam) {
  const tints = ['rgba(90,60,180,0.24)', 'rgba(30,120,160,0.22)', 'rgba(160,60,110,0.2)'];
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
  // atmosphere halo: the world glows against the void like a place
  const halo = ctx.createRadialGradient(p.x, p.y, r * 0.7, p.x, p.y, r * 1.5);
  halo.addColorStop(0, 'rgba(255,255,255,0)');
  halo.addColorStop(0.72, planet.colors[0]);
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalAlpha = 0.16; ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  const g = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.35, r * 0.1, p.x, p.y, r);
  g.addColorStop(0, planet.colors[2]); g.addColorStop(0.45, planet.colors[0]); g.addColorStop(1, planet.colors[1]);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.clip();
  drawBiomeDetail(ctx, planet, p.x, p.y, r);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(p.x - r * 0.2 + i * r * 0.35, p.y - r * 0.25 + i * r * 0.3, r * 0.42, r * 0.13, -0.4, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = 'rgba(0,0,20,0.22)'; ctx.beginPath(); ctx.arc(p.x + r * 0.45, p.y + r * 0.3, r * 0.95, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (planet.id === 'gas') {
    ctx.strokeStyle = 'rgba(255,240,200,0.65)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 1.5, r * 0.35, -0.28, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,220,170,0.35)'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 1.68, r * 0.4, -0.28, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,250,230,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 1.32, r * 0.3, -0.28, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
}

// Biome surface detail, deterministic from the planet seed so a world
// reads as a place (bands, continents, cracks, facets) in a single frame.
export function drawBiomeDetail(ctx, planet, x, y, r) {
  const seed = planet.seedOffset || 7;
  const at = (i, salt) => ((seed * (i + 3) * 37 + salt * 101) % 100) / 100;
  if (planet.id === 'gas' || planet.id === 'storm') {
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.16)' : 'rgba(90,50,20,0.16)';
      ctx.fillRect(x - r, y - r + (i * r * 2) / 6 + at(i, 1) * 6, r * 2, r * 0.2);
    }
    ctx.fillStyle = 'rgba(255,240,210,0.35)';
    ctx.beginPath(); ctx.ellipse(x + r * 0.25, y + r * 0.1, r * 0.34, r * 0.16, 0, 0, Math.PI * 2); ctx.fill();
  } else if (planet.id === 'volcanic') {
    ctx.strokeStyle = 'rgba(255,160,60,0.85)'; ctx.lineWidth = 2.4;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      let px = x - r * 0.7 + at(i, 2) * r * 1.2, py = y - r * 0.6 + at(i, 3) * r;
      ctx.moveTo(px, py);
      for (let s = 0; s < 3; s++) { px += r * 0.22; py += (at(i + s, 4) - 0.5) * r * 0.4; ctx.lineTo(px, py); }
      ctx.stroke();
    }
  } else if (planet.id === 'ice' || planet.id === 'crystal') {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 6; i++) {
      const a = at(i, 5) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath(); ctx.ellipse(x, y - r * 0.62, r * 0.55, r * 0.24, 0, 0, Math.PI * 2); ctx.fill();
  } else if (planet.id === 'barren' || planet.id === 'desert' || planet.id === 'relic') {
    for (let i = 0; i < 7; i++) {
      const cx = x - r * 0.65 + at(i, 6) * r * 1.3, cy = y - r * 0.6 + at(i, 7) * r * 1.2, cr = r * (0.08 + at(i, 8) * 0.1);
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.arc(cx, cy, cr, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(cx, cy, cr, Math.PI * 1.05, Math.PI * 1.75); ctx.stroke();
    }
  } else {
    // jungle / ocean / fungal / aurora: continent blobs in the light colour
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    for (let i = 0; i < 5; i++) {
      const cx = x - r * 0.55 + at(i, 9) * r * 1.1, cy = y - r * 0.5 + at(i, 10) * r;
      ctx.beginPath(); ctx.ellipse(cx, cy, r * (0.2 + at(i, 11) * 0.18), r * 0.14, at(i, 12) * 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + r * 0.12, cy + r * 0.08, r * 0.16, r * 0.1, 1, 0, Math.PI * 2); ctx.fill();
    }
  }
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
  // rotating sweep wedge + bearing ticks: the scan visibly answers
  const sweep = state.time * 1.6;
  const wg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
  wg.addColorStop(0, 'rgba(87,230,255,0.02)'); wg.addColorStop(1, 'rgba(87,230,255,0.2)');
  ctx.fillStyle = wg;
  ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.arc(p.x, p.y, r, sweep - 0.55, sweep); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(87,230,255,0.7)'; ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(a) * (r - 12), p.y + Math.sin(a) * (r - 12));
    ctx.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
    ctx.stroke();
  }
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
  const d = Math.round(Math.hypot(state.course.x - state.ship.x, state.course.y - state.ship.y));
  const est = estimateRouteFuel(state, d);
  const plan = routePlan(state, state.course.x, state.course.y);
  ctx.strokeStyle = 'rgba(255,210,60,0.85)'; ctx.setLineDash([10, 8]); ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
  // chevrons marching toward the target so the route reads as a decision
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 2.4;
  for (let s = 90; s < len - 40; s += 110) {
    const cx = a.x + Math.cos(ang) * s, cy = a.y + Math.sin(ang) * s;
    ctx.beginPath();
    ctx.moveTo(cx - Math.cos(ang - 0.6) * 11, cy - Math.sin(ang - 0.6) * 11);
    ctx.lineTo(cx + Math.cos(ang) * 5, cy + Math.sin(ang) * 5);
    ctx.lineTo(cx - Math.cos(ang + 0.6) * 11, cy - Math.sin(ang + 0.6) * 11);
    ctx.stroke();
  }
  const inFrame = b.x > 30 && b.y > 30 && b.x < VIEW_W - 30 && b.y < VIEW_H - 30;
  if (inFrame) {
    ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(b.x, b.y, 16 + Math.sin(state.time * 3) * 3, 0, Math.PI * 2); ctx.stroke();
    const routeText = `${d.toLocaleString('en-US')}u · ~${est} out · reserve ${plan.reserve}`;
    const lx = a.x + (b.x - a.x) * 0.34, ly2 = a.y + (b.y - a.y) * 0.34 - 16;
    ctx.font = `700 15px ${FONT}`;
    const tw = ctx.measureText(routeText).width;
    ctx.fillStyle = 'rgba(4,10,24,0.78)'; ctx.fillRect(lx - tw / 2 - 9, ly2 - 16, tw + 18, 24);
    ctx.strokeStyle = 'rgba(255,210,60,0.45)'; ctx.lineWidth = 1.2; ctx.strokeRect(lx - tw / 2 - 9, ly2 - 16, tw + 18, 24);
    label(ctx, lx, ly2, routeText, '#ffd23c', 15);
  }
}

// Off-frame course target: edge chip with name, distance and reserve,
// drawn after world labels so no planet name ever ghosts across it.
export function drawCourseChip(ctx, state, cam) {
  if (!state.course) return;
  const b = worldToScreen(cam, state.course.x, state.course.y);
  const inFrame = b.x > 30 && b.y > 30 && b.x < VIEW_W - 30 && b.y < VIEW_H - 30;
  if (inFrame) return;
  const a = worldToScreen(cam, state.ship.x, state.ship.y);
  const d = Math.round(Math.hypot(state.course.x - state.ship.x, state.course.y - state.ship.y));
  const est = estimateRouteFuel(state, d);
  const plan = routePlan(state, state.course.x, state.course.y);
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const ex = Math.max(120, Math.min(VIEW_W - 120, b.x));
  const ey = Math.max(138, Math.min(VIEW_H - 140, b.y));
  ctx.save(); ctx.translate(ex, ey); ctx.rotate(ang);
  ctx.fillStyle = '#ffd23c';
  ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-8, -9); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill();
  ctx.restore();
  const below = ey < 170;
  const line1 = `${state.course.name.toUpperCase()} ${d.toLocaleString('en-US')}u`;
  const line2 = `~${est} out · reserve ${plan.reserve} · chart M`;
  ctx.font = `700 15px ${FONT}`;
  const bw = Math.max(ctx.measureText(line1).width, ctx.measureText(line2).width, 150) + 22;
  const by = below ? ey + 16 : ey - 38;
  ctx.fillStyle = 'rgba(4,10,24,0.9)'; ctx.fillRect(ex - bw / 2, by, bw, 42);
  ctx.strokeStyle = 'rgba(255,210,60,0.6)'; ctx.lineWidth = 1.4; ctx.strokeRect(ex - bw / 2, by, bw, 42);
  label(ctx, ex, by + 19, line1, '#ffd23c', 15);
  label(ctx, ex, by + 36, line2, 'rgba(255,225,160,0.95)', 12);
}

export function drawDiscoveryBurst(ctx, state, cam) {
  if (!state.discoveryCard) return;
  const planet = state.discoveryCard.planet;
  const p = worldToScreen(cam, planet.x, planet.y);
  const r = planet.radius * CAMERA_SCALE;
  const progress = 1 - Math.max(0, state.discoveryCard.timer) / 7;
  for (let i = 0; i < 3; i++) {
    const rr = r + 12 + ((progress * 130 + i * 34) % 130);
    ctx.strokeStyle = `rgba(87,230,255,${0.75 - (rr - r) / 190})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,210,60,0.9)'; ctx.lineWidth = 2.5;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + progress * 0.8;
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(a) * (r + 8), p.y + Math.sin(a) * (r + 8));
    ctx.lineTo(p.x + Math.cos(a) * (r + 26), p.y + Math.sin(a) * (r + 26));
    ctx.stroke();
  }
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
    // drift streaks trailing the velocity vector
    ctx.strokeStyle = 'rgba(160,220,255,0.35)'; ctx.lineWidth = 2;
    for (const off of [-14, 0, 14]) {
      const px = -ship.vy / speed * off, py = ship.vx / speed * off;
      ctx.beginPath();
      ctx.moveTo(p.x + px - ship.vx * 0.16, p.y + py - ship.vy * 0.16);
      ctx.lineTo(p.x + px - ship.vx * 0.42, p.y + py - ship.vy * 0.42);
      ctx.stroke();
    }
  }
  // soft engine glow so the ship anchors the frame
  const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 78);
  glow.addColorStop(0, 'rgba(140,210,255,0.26)'); glow.addColorStop(1, 'rgba(140,210,255,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(p.x, p.y, 78, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ship.heading); ctx.scale(1.95, 1.95);
  if (ship.thrusting) {
    const flick = 0.8 + Math.random() * 0.45;
    const len = (ship.boosting ? 44 : 30) * flick;
    const g = ctx.createLinearGradient(-16, 0, -16 - len, 0);
    g.addColorStop(0, 'rgba(255,240,190,0.95)'); g.addColorStop(0.4, 'rgba(255,150,50,0.8)'); g.addColorStop(1, 'rgba(255,90,30,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(-16, -6); ctx.lineTo(-16 - len, 0); ctx.lineTo(-16, 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,240,0.9)';
    ctx.beginPath(); ctx.moveTo(-16, -2.5); ctx.lineTo(-16 - len * 0.45, 0); ctx.lineTo(-16, 2.5); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = PALETTE.shipHull;
  ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(8, -11); ctx.lineTo(-16, -13); ctx.lineTo(-11, 0); ctx.lineTo(-16, 13); ctx.lineTo(8, 11); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(40,70,110,0.55)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(8, -11); ctx.lineTo(-16, -13); ctx.lineTo(-11, 0); ctx.lineTo(-16, 13); ctx.lineTo(8, 11); ctx.closePath(); ctx.stroke();
  ctx.fillStyle = PALETTE.shipAccent; ctx.fillRect(-16, -13, 9, 5); ctx.fillRect(-16, 8, 9, 5);
  ctx.fillStyle = '#2a4a6a'; ctx.beginPath(); ctx.ellipse(10, 0, 8, 5.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(180,235,255,0.8)'; ctx.beginPath(); ctx.ellipse(12, -1.5, 3.4, 2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#cfe9ff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(-4, -9, 7, Math.PI * 0.9, Math.PI * 1.9); ctx.stroke();
  ctx.fillStyle = '#57e6ff'; ctx.beginPath(); ctx.arc(-4, -11, 2.6, 0, Math.PI * 2); ctx.fill();
  // blinking wingtip beacons: a known ship silhouette, alive in stills
  if (Math.sin(state.time * 4) > 0) { ctx.fillStyle = '#ff6b5e'; ctx.beginPath(); ctx.arc(-15, -13, 2.2, 0, Math.PI * 2); ctx.fill(); }
  else { ctx.fillStyle = '#2fd8b8'; ctx.beginPath(); ctx.arc(-15, 13, 2.2, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  label(ctx, p.x, p.y + 56, 'SURVEYOR', 'rgba(234,246,255,0.95)', 13);
}

export function drawWorldLabels(ctx, state, cam) {
  // star + station labels live here so planet bodies never cover them
  const sp = worldToScreen(cam, state.system.star.x, state.system.star.y);
  const sr = state.system.star.radius * CAMERA_SCALE;
  if (sp.y + sr + 40 < VIEW_H - 104) {
    label(ctx, sp.x, sp.y + sr + 22, 'SOLACE STAR', '#ffd98a', 15);
    label(ctx, sp.x, sp.y + sr + 40, 'radiation ring — hull hazard', 'rgba(255,160,120,0.95)', 12);
  }
  const stp = worldToScreen(cam, state.system.station.x, state.system.station.y);
  if (stp.x > -60 && stp.x < VIEW_W + 60 && stp.y + 70 < VIEW_H - 104 && stp.y > 84) {
    // if the plotted route runs through the station, park its labels to
    // the left so route, chip and station text never stack
    let routeNear = false;
    if (state.course) {
      const a = worldToScreen(cam, state.ship.x, state.ship.y);
      const b = worldToScreen(cam, state.course.x, state.course.y);
      const dx = b.x - a.x, dy = b.y - a.y, len2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((stp.x - a.x) * dx + (stp.y - a.y) * dy) / len2));
      routeNear = Math.hypot(a.x + dx * t - stp.x, a.y + dy * t - stp.y) < 110;
    }
    if (routeNear) {
      ctx.textAlign = 'right';
      ctx.font = `700 15px ${FONT}`; ctx.strokeStyle = 'rgba(0,0,10,0.75)'; ctx.lineWidth = 4;
      ctx.strokeText('MERIDIAN STATION', stp.x - 46, stp.y + 2); ctx.fillStyle = '#57e6ff'; ctx.fillText('MERIDIAN STATION', stp.x - 46, stp.y + 2);
      ctx.font = `700 12px ${FONT}`;
      ctx.strokeText('dock: refuel · repair · upgrades', stp.x - 46, stp.y + 20); ctx.fillStyle = 'rgba(190,220,245,0.95)'; ctx.fillText('dock: refuel · repair · upgrades', stp.x - 46, stp.y + 20);
      ctx.textAlign = 'center';
    } else {
      label(ctx, stp.x, stp.y + 52, 'MERIDIAN STATION', '#57e6ff', 15);
      label(ctx, stp.x, stp.y + 70, 'dock: refuel · repair · upgrades', 'rgba(190,220,245,0.95)', 12);
    }
  }
  for (const planet of state.system.planets) {
    const p = worldToScreen(cam, planet.x, planet.y);
    const r = planet.radius * CAMERA_SCALE;
    if (p.x < 70 || p.y < -90 || p.x > VIEW_W - 70 || p.y > VIEW_H + 90) continue;
    // the course target is named by its target card; a world label under
    // the card would only ghost through it
    if (state.course && state.course.id === planet.id && Math.hypot(planet.x - state.ship.x, planet.y - state.ship.y) <= 2000) continue;
    // the just-discovered world is named by its discovery card and burst
    if (state.discoveryCard && state.discoveryCard.planet === planet) continue;
    if (p.y + r + 22 < 84) continue; // never ghost under HUD panels
    if (p.x > VIEW_W - 380 && p.y + r + 22 < 220) continue; // discovery-log panel zone
    if (p.x > VIEW_W - 280 && p.y + r + 22 > VIEW_H - 260) continue; // minimap zone
    // a label that would sit under the off-frame course chip is skipped:
    // the chip names the route, the minimap still marks the world
    if (state.course) {
      const cb = worldToScreen(cam, state.course.x, state.course.y);
      const offFrame = !(cb.x > 30 && cb.y > 30 && cb.x < VIEW_W - 30 && cb.y < VIEW_H - 30);
      if (offFrame) {
        const ex = Math.max(120, Math.min(VIEW_W - 120, cb.x));
        const ey = Math.max(138, Math.min(VIEW_H - 140, cb.y));
        const by = ey < 170 ? ey + 16 : ey - 38;
        if (Math.abs(p.x - ex) < 190 && p.y + r + 22 > by - 8 && p.y + r + 22 < by + 58) continue;
      }
    }
    // low worlds label above the body instead of under the objective panel
    const above = p.y + r + 40 > VIEW_H - 104;
    const ly = above ? p.y - r - 26 : p.y + r + 22;
    const sy = above ? p.y - r - 8 : p.y + r + 40;
    if (planet.charted) {
      label(ctx, p.x, ly, planet.name.toUpperCase(), '#8fe3ff', 16);
      label(ctx, p.x, sy, `${planet.kind} · charted ✓`, 'rgba(157,184,214,0.95)', 12);
    } else if (planet.scanned) {
      label(ctx, p.x, ly, planet.name.toUpperCase(), '#ffb454', 16);
      label(ctx, p.x, sy, `≈ ${planet.yields.alloys} Alloys · ${planet.yields.data} Data · ${planet.yields.he3} He-3`, 'rgba(255,210,150,0.95)', 12);
    } else {
      label(ctx, p.x, ly, '?', 'rgba(157,184,214,0.8)', 18);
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
