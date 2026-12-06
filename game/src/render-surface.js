// Rover surface rendering: sky, layered terrain, craters, harvest nodes,
// landed ship and a six-wheel rover with tracks and a harvest beam.
import { VIEW_W, VIEW_H, PALETTE, FONT } from './config.js';
import { SURFACE_W, SURFACE_H } from './surface.js';
import { drawTopBar, drawDiscoveryLog, drawObjective } from './render-hud.js';

export const SURFACE_SCALE = 0.8; // the whole 1600x900 surface fits one 1280x720 frame

export function surfaceCamera(state) {
  void state;
  return { x: 0, y: 0 };
}

export function drawSurface(ctx, state) {
  const planet = state.surface.planet;
  const cam = surfaceCamera(state);
  ctx.save();
  ctx.scale(SURFACE_SCALE, SURFACE_SCALE);
  drawSky(ctx, planet);
  drawTerrain(ctx, planet);
  drawCraters(ctx, state, cam);
  drawGroundDetail(ctx, state, cam);
  drawRoverTracks(ctx, state, cam);
  drawLandedShip(ctx, state, cam);
  drawSurfaceNodes(ctx, state, cam);
  drawBeacon(ctx, state, cam);
  drawHarvestBeam(ctx, state, cam);
  drawRover(ctx, state, cam);
  drawForeground(ctx, planet);
  drawSurfacePopups(ctx, state, cam);
  ctx.restore();
  drawTopBar(ctx, state);
  drawDiscoveryLog(ctx, state);
  drawObjective(ctx, state);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff'; ctx.font = `700 21px ${FONT}`;
  ctx.strokeStyle = 'rgba(0,0,10,0.7)'; ctx.lineWidth = 4;
  ctx.strokeText(`${planet.name.toUpperCase()} — SURFACE`, 16, 104);
  ctx.fillText(`${planet.name.toUpperCase()} — SURFACE`, 16, 104);
  ctx.fillStyle = PALETTE.amber; ctx.font = `700 15px ${FONT}`;
  const sitesDone = planet.surfaceNodes.filter((n) => n.collected).length + (planet.beacon && planet.beacon.collected ? 1 : 0);
  const header = sitesDone < 4 ? `Surface sites: ${sitesDone}/4 — harvest nodes, wake the survey beacon · E lifts off` : 'All 4 surface sites done · press E to lift off';
  ctx.strokeText(header, 16, 128);
  ctx.fillText(header, 16, 128);
  const job = (state.contracts || []).find((c) => c.kind === 'harvest') || (state.contracts || [])[0];
  if (job) {
    ctx.fillStyle = PALETTE.teal; ctx.font = `700 14px ${FONT}`;
    const jobLine = `Contract: ${job.title}${job.need > 1 ? ` (${job.have}/${job.need})` : ''} — pays ${job.rewardText}`;
    ctx.strokeText(jobLine, 16, 150);
    ctx.fillText(jobLine, 16, 150);
  }
}

export function drawSky(ctx, planet) {
  const sky = ctx.createLinearGradient(0, 0, 0, 260);
  sky.addColorStop(0, '#0a1226'); sky.addColorStop(0.7, planet.surface[1]); sky.addColorStop(1, planet.surface[0]);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, SURFACE_W, 260);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 46; i++) { const sx = ((i * 173 + planet.seedOffset) % SURFACE_W), sy = (i * 61) % 130; ctx.fillRect(sx, sy, 2, 2); }
  // low sun + a sister world hanging in the sky: this surface is a place
  const sunG = ctx.createRadialGradient(858, 116, 0, 858, 116, 180);
  sunG.addColorStop(0, 'rgba(255,240,200,0.9)'); sunG.addColorStop(1, 'rgba(255,200,110,0)');
  ctx.fillStyle = sunG; ctx.beginPath(); ctx.arc(858, 116, 180, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff3cf'; ctx.beginPath(); ctx.arc(858, 116, 28, 0, Math.PI * 2); ctx.fill();
  const mg = ctx.createRadialGradient(700, 96, 6, 728, 124, 62);
  mg.addColorStop(0, '#e8f4ff'); mg.addColorStop(0.5, '#a8c8e8'); mg.addColorStop(1, '#6a92b8');
  ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(728, 124, 58, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(728, 124, 58, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  for (let i = 0; i < 4; i++) ctx.fillRect(728 - 58, 124 - 40 + i * 22, 116, 9);
  ctx.fillStyle = 'rgba(0,0,20,0.2)'; ctx.beginPath(); ctx.arc(756, 140, 52, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(230,242,255,0.55)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(728, 124, 92, 20, -0.22, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(230,242,255,0.28)'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.ellipse(728, 124, 104, 24, -0.22, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(240 + i * 330, 120 + (i % 2) * 44, 150, 17, 0, 0, Math.PI * 2); ctx.fill(); }
}

export function drawTerrain(ctx, planet) {
  // far ridge with rock spires, then a nearer shoulder, then open ground
  ctx.fillStyle = planet.surface[1];
  ctx.beginPath(); ctx.moveTo(0, 250);
  for (let x = 0; x <= SURFACE_W; x += 80) ctx.lineTo(x, 226 + Math.sin(x * 0.012 + planet.seedOffset) * 24);
  ctx.lineTo(SURFACE_W, SURFACE_H); ctx.lineTo(0, SURFACE_H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  for (let i = 0; i < 5; i++) {
    const sx = 130 + i * 330 + (planet.seedOffset % 60), base = 232 + Math.sin(sx * 0.012 + planet.seedOffset) * 24;
    ctx.beginPath(); ctx.moveTo(sx - 26, base + 8); ctx.lineTo(sx, base - 58 - (i % 3) * 16); ctx.lineTo(sx + 26, base + 8); ctx.closePath(); ctx.fill();
  }
  const ground = ctx.createLinearGradient(0, 250, 0, SURFACE_H);
  ground.addColorStop(0, planet.surface[0]); ground.addColorStop(1, planet.surface[1]);
  ctx.fillStyle = ground;
  ctx.beginPath(); ctx.moveTo(0, 292);
  for (let x = 0; x <= SURFACE_W; x += 80) ctx.lineTo(x, 278 + Math.sin(x * 0.008 + planet.seedOffset * 2) * 16);
  ctx.lineTo(SURFACE_W, SURFACE_H); ctx.lineTo(0, SURFACE_H); ctx.closePath(); ctx.fill();
  // soft ground patches so the mid-frame carries texture, not flat bands
  const frac = (n) => n - Math.floor(n);
  for (let i = 0; i < 18; i++) {
    const px = 60 + frac(Math.sin(i * 91.7 + planet.seedOffset) * 43758.5) * 1480;
    const py = 300 + frac(Math.sin(i * 47.3 + planet.seedOffset * 2) * 28001.8) * 540;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.1)';
    ctx.beginPath(); ctx.ellipse(px, py, 90 + (i % 4) * 34, 22 + (i % 3) * 8, 0.2, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawCraters(ctx, state, cam) {
  const craters = state.surface.planet.craters;
  craters.forEach((c, idx) => {
    const x = c.x - cam.x, y = c.y - cam.y;
    const g = ctx.createRadialGradient(x, y, 4, x, y, c.r);
    g.addColorStop(0, 'rgba(0,0,0,0.42)'); g.addColorStop(0.8, 'rgba(0,0,0,0.26)'); g.addColorStop(1, 'rgba(0,0,0,0.05)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(x, y, c.r, c.r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(x, y, c.r, c.r * 0.55, 0, Math.PI * 1.02, Math.PI * 1.9); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(x, y, c.r, c.r * 0.55, 0, Math.PI * 0.05, Math.PI * 0.95); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    for (let i = 0; i < 3; i++) { const a = idx * 2.1 + i * 2.2; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * c.r * 0.92, y + Math.sin(a) * c.r * 0.5, 8, 5, 0, 0, Math.PI * 2); ctx.fill(); }
    if (idx === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = `600 12px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillText('crater — slow', x, y + 4);
    }
  });
}

export function drawGroundDetail(ctx, state, cam) {
  const planet = state.surface.planet;
  // Deterministic hash scatter (no arithmetic rows): rocks, growth
  // tufts, accent clusters and speckle so the surface reads as a place.
  const frac = (n) => n - Math.floor(n);
  for (let i = 0; i < 230; i++) {
    const wx = 20 + frac(Math.sin(i * 127.1 + planet.seedOffset * 3.7) * 43758.5453) * 1560;
    const wy = 270 + frac(Math.sin(i * 311.7 + planet.seedOffset * 1.3) * 28001.8384) * 600;
    const x = wx - cam.x, y = wy - cam.y;
    if (x < -20 || y < -20 || x > VIEW_W + 20 || y > VIEW_H + 20) continue;
    if (i % 23 === 0) {
      // taller accent cluster: crystal/plant spikes in the biome colour
      ctx.strokeStyle = planet.surface[2]; ctx.lineWidth = 3;
      ctx.beginPath();
      for (let b = -2; b <= 2; b++) { ctx.moveTo(x + b * 5, y); ctx.lineTo(x + b * 7, y - 26 - Math.abs(b) * -4 - (i % 5)); }
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(x, y - 26, 2.6, 0, Math.PI * 2); ctx.fill();
    } else if (i % 4 === 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(x, y, 10 + (i % 5) * 1.6, 5.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.beginPath(); ctx.ellipse(x - 3, y - 2.5, 5 + (i % 3), 2.2, -0.4, 0, Math.PI * 2); ctx.fill();
    } else if (i % 4 === 1) {
      ctx.strokeStyle = planet.surface[2]; ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let b = -2; b <= 2; b++) { ctx.moveTo(x + b * 3, y); ctx.lineTo(x + b * 4.4, y - 13 - ((i + b) % 4) * 2); }
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fillRect(x, y, 3, 2);
    }
  }
}

export function drawRoverTracks(ctx, state, cam) {
  const rover = state.surface.rover;
  // Twin tread marks from the landing site to the rover: the drive happened.
  ctx.strokeStyle = 'rgba(0,0,0,0.32)'; ctx.lineWidth = 3; ctx.setLineDash([7, 6]);
  for (const off of [-9, 9]) {
    ctx.beginPath();
    ctx.moveTo(196 - cam.x, 486 + off - cam.y);
    ctx.quadraticCurveTo((196 + rover.x) / 2 - cam.x, 560 + off - cam.y, rover.x - cam.x, rover.y + off * 0.4 - cam.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

export function drawLandedShip(ctx, state, cam) {
  const x = 190 - cam.x, y = 420 - cam.y;
  ctx.save(); ctx.translate(x, y); ctx.scale(1.6, 1.6);
  ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.ellipse(0, 30, 66, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.beginPath(); ctx.ellipse(0, 32, 84, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#cfe9ff'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(-16, 12); ctx.lineTo(-26, 30); ctx.moveTo(24, 12); ctx.lineTo(34, 30); ctx.moveTo(2, 14); ctx.lineTo(4, 30); ctx.stroke();
  ctx.fillStyle = '#22344a';
  for (const fx of [-26, 4, 34]) ctx.fillRect(fx - 6, 29, 12, 3.4);
  ctx.fillStyle = PALETTE.shipHull;
  ctx.beginPath(); ctx.moveTo(54, 0); ctx.lineTo(16, -19); ctx.lineTo(-36, -15); ctx.lineTo(-27, 0); ctx.lineTo(-36, 15); ctx.lineTo(16, 19); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(40,70,110,0.5)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(54, 0); ctx.lineTo(16, -19); ctx.lineTo(-36, -15); ctx.lineTo(-27, 0); ctx.lineTo(-36, 15); ctx.lineTo(16, 19); ctx.closePath(); ctx.stroke();
  ctx.fillStyle = PALETTE.shipAccent; ctx.fillRect(-36, -15, 15, 7.5); ctx.fillRect(-36, 7.5, 15, 7.5);
  ctx.fillStyle = '#2a4a6a'; ctx.beginPath(); ctx.ellipse(23, 0, 14, 8.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(180,235,255,0.85)'; ctx.beginPath(); ctx.ellipse(27, -2, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#22344a'; ctx.fillRect(-6, 8, 16, 8); // open ramp hatch
  if (Math.sin(state.time * 2.6) > 0) { ctx.fillStyle = '#ffb454'; ctx.beginPath(); ctx.arc(-30, -17, 3.6, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  ctx.fillStyle = '#ffffff'; ctx.font = `700 14px ${FONT}`; ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(0,0,10,0.7)'; ctx.lineWidth = 4;
  ctx.strokeText('SURVEYOR (landed)', x, y + 62);
  ctx.fillText('SURVEYOR (landed)', x, y + 62);
}

export function drawSurfaceNodes(ctx, state, cam) {
  const planet = state.surface.planet;
  for (const node of planet.surfaceNodes) {
    const x = node.x - cam.x, y = node.y - cam.y;
    if (node.collected) {
      ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.font = `700 13px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillText('✓ harvested', x, y);
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x, y + 14, 18, 6, 0, 0, Math.PI * 2); ctx.fill();
      continue;
    }
    const color = node.kind === 'data' ? '#57e6ff' : '#ffd23c';
    const halo = ctx.createRadialGradient(x, y, 0, x, y, 64);
    halo.addColorStop(0, node.kind === 'data' ? 'rgba(87,230,255,0.4)' : 'rgba(255,210,60,0.4)');
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, 64, 0, Math.PI * 2); ctx.fill();
    // light shaft rising from the node so it reads across the frame
    ctx.fillStyle = node.kind === 'data' ? 'rgba(87,230,255,0.16)' : 'rgba(255,210,60,0.16)';
    ctx.beginPath(); ctx.moveTo(x - 9, y); ctx.lineTo(x - 3, y - 120); ctx.lineTo(x + 3, y - 120); ctx.lineTo(x + 9, y); ctx.closePath(); ctx.fill();
    const pulse = 1 + Math.sin(state.time * 3 + node.seed * 9) * 0.12;
    ctx.save(); ctx.translate(x, y); ctx.scale(pulse * 1.25, pulse * 1.25);
    if (node.kind === 'data') {
      ctx.fillStyle = '#57e6ff';
      ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(13, 0); ctx.lineTo(0, 26); ctx.lineTo(-13, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#bff3ff'; ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(7, 0); ctx.lineTo(0, 14); ctx.lineTo(-7, 0); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = '#ffd23c';
      for (let i = 0; i < 3; i++) { ctx.save(); ctx.rotate(i * 0.7 - 0.6); ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(8, 8); ctx.lineTo(-8, 8); ctx.closePath(); ctx.fill(); ctx.restore(); }
      ctx.fillStyle = '#fff0b0'; ctx.beginPath(); ctx.arc(0, 2, 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(4,10,24,0.72)';
    const labelText = node.kind === 'data' ? 'DATA CACHE' : 'ORE NODE';
    ctx.font = `700 14px ${FONT}`;
    const tw = ctx.measureText(labelText).width;
    ctx.fillRect(x - tw / 2 - 8, y + 34, tw + 16, 20);
    ctx.fillStyle = color; ctx.textAlign = 'center';
    ctx.fillText(labelText, x, y + 49);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.setLineDash([4, 5]);
    ctx.beginPath(); ctx.arc(x, y, 40, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  }
}

// The survey beacon: a tripod mast with a pulsing signal ring. Waking it
// bursts data to the ship — a second kind of surface destination.
export function drawBeacon(ctx, state, cam) {
  const beacon = state.surface.planet.beacon;
  if (!beacon) return;
  const x = beacon.x - cam.x, y = beacon.y - cam.y;
  if (beacon.collected) {
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.font = `700 13px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText('✓ beacon awake', x, y - 34);
  } else {
    const pulse = (state.time * 0.9 + (beacon.seed || 0)) % 1;
    ctx.strokeStyle = `rgba(87,230,255,${0.7 * (1 - pulse)})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y - 30, 14 + pulse * 64, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = `rgba(87,230,255,${0.45 * (1 - ((pulse + 0.5) % 1))})`;
    ctx.beginPath(); ctx.arc(x, y - 30, 14 + ((pulse + 0.5) % 1) * 64, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.strokeStyle = '#cfe9ff'; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y - 6); ctx.lineTo(x - 22, y + 26);
  ctx.moveTo(x, y - 6); ctx.lineTo(x + 22, y + 26);
  ctx.moveTo(x, y - 6); ctx.lineTo(x, y + 26);
  ctx.stroke();
  ctx.strokeStyle = '#9db8d6'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x, y - 44); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y - 48, 11, Math.PI * 0.15, Math.PI * 0.85, true); ctx.stroke();
  const lit = beacon.collected || Math.sin(state.time * 3.2) > 0;
  ctx.fillStyle = lit ? '#57e6ff' : '#2a6a86';
  ctx.beginPath(); ctx.arc(x, y - 30, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#22344a'; ctx.fillRect(x - 12, y - 12, 24, 12);
  ctx.fillStyle = beacon.collected ? '#2fd8b8' : '#ffd23c'; ctx.fillRect(x - 8, y - 9, 5, 5);
  if (!beacon.collected) {
    ctx.fillStyle = 'rgba(4,10,24,0.72)';
    ctx.font = `700 14px ${FONT}`;
    const tw = ctx.measureText('SURVEY BEACON').width;
    ctx.fillRect(x - tw / 2 - 8, y + 34, tw + 16, 20);
    ctx.fillStyle = '#57e6ff'; ctx.textAlign = 'center';
    ctx.fillText('SURVEY BEACON', x, y + 49);
  }
}

// Foreground silhouettes along the bottom edge: near rocks and crystal
// spikes, out of focus and dark, so the surface has depth in one frame.
export function drawForeground(ctx, planet) {
  const frac = (n) => n - Math.floor(n);
  ctx.fillStyle = 'rgba(2,6,14,0.5)';
  ctx.beginPath(); ctx.moveTo(0, SURFACE_H);
  for (let x = 0; x <= SURFACE_W; x += 90) ctx.lineTo(x, SURFACE_H - 26 - frac(Math.sin(x * 0.7 + planet.seedOffset) * 99) * 30);
  ctx.lineTo(SURFACE_W, SURFACE_H); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 9; i++) {
    const x = 60 + frac(Math.sin(i * 77.7 + planet.seedOffset) * 43758.5) * 1480;
    const h = 46 + frac(Math.sin(i * 31.3 + planet.seedOffset * 2) * 28001.8) * 70;
    ctx.fillStyle = 'rgba(2,6,14,0.62)';
    if (i % 2) {
      ctx.beginPath(); ctx.moveTo(x - 16, SURFACE_H); ctx.lineTo(x, SURFACE_H - h); ctx.lineTo(x + 16, SURFACE_H); ctx.closePath(); ctx.fill();
    } else {
      ctx.beginPath(); ctx.ellipse(x, SURFACE_H - 6, 34 + (i % 3) * 10, h * 0.42, 0, Math.PI, Math.PI * 2); ctx.fill();
    }
  }
}

export function drawHarvestBeam(ctx, state, cam) {
  const rover = state.surface.rover;
  let best = null, bestD = 300;
  for (const node of state.surface.planet.surfaceNodes) {
    if (node.collected) continue;
    const d = Math.hypot(node.x - rover.x, node.y - rover.y);
    if (d < bestD) { bestD = d; best = node; }
  }
  if (!best) return;
  const x1 = rover.x - cam.x, y1 = rover.y - cam.y, x2 = best.x - cam.x, y2 = best.y - cam.y;
  ctx.strokeStyle = best.kind === 'data' ? 'rgba(87,230,255,0.3)' : 'rgba(255,210,60,0.3)';
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = best.kind === 'data' ? 'rgba(87,230,255,0.9)' : 'rgba(255,210,60,0.9)';
  ctx.lineWidth = 3.2; ctx.setLineDash([7, 5]);
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 1; i <= 3; i++) {
    const t = ((state.time * 0.7 + i / 3) % 1);
    ctx.beginPath(); ctx.arc(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 3, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawRover(ctx, state, cam) {
  const rover = state.surface.rover;
  const x = rover.x - cam.x, y = rover.y - cam.y;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rover.heading); ctx.scale(1.9, 1.9);
  // headlight cone
  const cone = ctx.createLinearGradient(20, 0, 96, 0);
  cone.addColorStop(0, 'rgba(255,250,200,0.28)'); cone.addColorStop(1, 'rgba(255,250,200,0)');
  ctx.fillStyle = cone;
  ctx.beginPath(); ctx.moveTo(20, -5); ctx.lineTo(96, -22); ctx.lineTo(96, 22); ctx.lineTo(20, 5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.ellipse(0, 14, 32, 7.5, 0, 0, Math.PI * 2); ctx.fill();
  // six wheels with hubs
  ctx.fillStyle = '#22344a';
  for (const wx of [-15, 0, 15]) { ctx.beginPath(); ctx.arc(wx, 13, 7, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(wx, -13, 7, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#9db8d6';
  for (const wx of [-15, 0, 15]) { ctx.beginPath(); ctx.arc(wx, 13, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(wx, -13, 2.6, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = '#cfe9ff'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(-15, 10); ctx.lineTo(0, 4); ctx.lineTo(15, 10); ctx.moveTo(-15, -10); ctx.lineTo(0, -4); ctx.lineTo(15, -10); ctx.stroke();
  // body, deck gear, mast camera, dish and sample arm
  ctx.fillStyle = '#f4f7fb'; ctx.fillRect(-21, -11, 42, 22);
  ctx.strokeStyle = 'rgba(40,70,110,0.5)'; ctx.lineWidth = 1.2; ctx.strokeRect(-21, -11, 42, 22);
  ctx.fillStyle = PALETTE.shipAccent; ctx.fillRect(-21, -11, 10, 22);
  ctx.fillStyle = '#2a4a6a'; ctx.fillRect(5, -7, 12, 14);
  ctx.fillStyle = '#57e6ff'; ctx.fillRect(8, -4, 3, 3); ctx.fillRect(13, -4, 3, 3);
  ctx.strokeStyle = '#cfe9ff'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-6, -11); ctx.lineTo(-13, -25); ctx.stroke();
  ctx.fillStyle = '#f4f7fb'; ctx.fillRect(-19, -30, 12, 7);
  ctx.fillStyle = '#57e6ff'; ctx.beginPath(); ctx.arc(-13, -26.5, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#cfe9ff'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(-14, 8, 6, Math.PI * 0.2, Math.PI * 1.3); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(18, 8); ctx.lineTo(28, 16); ctx.lineTo(34, 13); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#ffffff'; ctx.font = `700 14px ${FONT}`; ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(0,0,10,0.7)'; ctx.lineWidth = 4;
  ctx.strokeText('ROVER', x, y + 44);
  ctx.fillText('ROVER', x, y + 44);
}

export function drawSurfacePopups(ctx, state, cam) {
  ctx.textAlign = 'center';
  for (const pop of state.popups) {
    const a = Math.min(1, (pop.life - pop.t) / 0.6);
    ctx.globalAlpha = a; ctx.font = `700 19px ${FONT}`;
    ctx.strokeStyle = 'rgba(0,0,10,0.8)'; ctx.lineWidth = 4;
    ctx.strokeText(pop.text, pop.x - cam.x, pop.y - cam.y);
    ctx.fillStyle = pop.color; ctx.fillText(pop.text, pop.x - cam.x, pop.y - cam.y);
    ctx.globalAlpha = 1;
  }
}
