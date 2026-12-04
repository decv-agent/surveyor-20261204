// Rover surface rendering: terrain bands, craters, harvest nodes, landed ship.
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
  const sky = ctx.createLinearGradient(0, 0, 0, SURFACE_H);
  sky.addColorStop(0, '#0a1226'); sky.addColorStop(0.32, planet.surface[1]); sky.addColorStop(1, planet.surface[0]);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, SURFACE_W, SURFACE_H);
  // distant ridge + stars
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 40; i++) { const sx = ((i * 173) % SURFACE_W), sy = (i * 61) % 150; ctx.fillRect(sx, sy, 2, 2); }
  ctx.fillStyle = planet.surface[1];
  ctx.beginPath(); ctx.moveTo(0, 190 - cam.y * 0.3);
  for (let x = 0; x <= SURFACE_W; x += 80) ctx.lineTo(x, 170 - cam.y * 0.3 + Math.sin((x + cam.x * 0.4) * 0.012) * 22);
  ctx.lineTo(SURFACE_W, SURFACE_H); ctx.lineTo(0, SURFACE_H); ctx.closePath(); ctx.fill();
  // terrain bands
  for (let band = 0; band < 5; band++) {
    ctx.fillStyle = band % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, 230 + band * 110 - cam.y, SURFACE_W, 55);
  }
  drawCraters(ctx, state, cam);
  drawGroundDetail(ctx, state, cam);
  drawLandedShip(ctx, state, cam);
  drawSurfaceNodes(ctx, state, cam);
  drawRover(ctx, state, cam);
  drawSurfacePopups(ctx, state, cam);
  ctx.restore();
  drawTopBar(ctx, state);
  drawDiscoveryLog(ctx, state);
  drawObjective(ctx, state);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff'; ctx.font = `700 20px ${FONT}`;
  ctx.fillText(`${planet.name.toUpperCase()} — SURFACE`, 16, 104);
  ctx.fillStyle = PALETTE.amber; ctx.font = `700 15px ${FONT}`;
  const left = planet.surfaceNodes.filter((n) => !n.collected).length;
  ctx.fillText(left > 0 ? `Harvest glowing nodes: ${3 - left}/3 collected · drive into a node · E lifts off` : 'All nodes harvested · press E to lift off', 16, 128);
}

export function drawCraters(ctx, state, cam) {
  for (const c of state.surface.planet.craters) {
    const x = c.x - cam.x, y = c.y - cam.y;
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(x, y, c.r, c.r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(x, y, c.r, c.r * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.font = `600 11px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText('crater — slow', x, y + 4);
  }
}

export function drawGroundDetail(ctx, state, cam) {
  const planet = state.surface.planet;
  // Deterministic scatter: rocks and growth tufts so the surface reads as a place.
  for (let i = 0; i < 70; i++) {
    const wx = ((i * 263 + planet.seedOffset * 7) % 1560) + 20;
    const wy = 200 + ((i * 149 + planet.seedOffset * 3) % 640);
    const x = wx - cam.x, y = wy - cam.y;
    if (x < -20 || y < -20 || x > VIEW_W + 20 || y > VIEW_H + 20) continue;
    if (i % 3 === 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath(); ctx.ellipse(x, y, 9 + (i % 5), 4.5, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.strokeStyle = planet.surface[2]; ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x - 4, y - 11 - (i % 4));
      ctx.moveTo(x + 3, y); ctx.lineTo(x + 5, y - 9 - (i % 3));
      ctx.stroke();
    }
  }
}

export function drawLandedShip(ctx, state, cam) {
  const x = 190 - cam.x, y = 420 - cam.y;
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, 26, 58, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.shipHull;
  ctx.beginPath(); ctx.moveTo(52, 0); ctx.lineTo(16, -18); ctx.lineTo(-34, -14); ctx.lineTo(-26, 0); ctx.lineTo(-34, 14); ctx.lineTo(16, 18); ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.shipAccent; ctx.fillRect(-34, -14, 14, 7); ctx.fillRect(-34, 7, 14, 7);
  ctx.fillStyle = '#2a4a6a'; ctx.beginPath(); ctx.ellipse(22, 0, 13, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#cfe9ff'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-16, 12); ctx.lineTo(-24, 28); ctx.moveTo(24, 12); ctx.lineTo(32, 28); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#ffffff'; ctx.font = `700 13px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('SURVEYOR (landed)', x, y + 52);
}

export function drawSurfaceNodes(ctx, state, cam) {
  const planet = state.surface.planet;
  for (const node of planet.surfaceNodes) {
    const x = node.x - cam.x, y = node.y - cam.y;
    if (node.collected) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.font = `700 13px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillText('✓ harvested', x, y);
      continue;
    }
    const pulse = 1 + Math.sin(state.time * 3 + node.seed * 9) * 0.12;
    ctx.save(); ctx.translate(x, y); ctx.scale(pulse, pulse);
    if (node.kind === 'data') {
      ctx.fillStyle = '#57e6ff';
      ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(13, 0); ctx.lineTo(0, 26); ctx.lineTo(-13, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#bff3ff'; ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(7, 0); ctx.lineTo(0, 14); ctx.lineTo(-7, 0); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = '#ffd23c';
      for (let i = 0; i < 3; i++) { ctx.save(); ctx.rotate(i * 0.7 - 0.6); ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(8, 8); ctx.lineTo(-8, 8); ctx.closePath(); ctx.fill(); ctx.restore(); }
    }
    ctx.restore();
    ctx.fillStyle = node.kind === 'data' ? '#57e6ff' : '#ffd23c';
    ctx.font = `700 14px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(node.kind === 'data' ? 'DATA CACHE' : 'ORE NODE', x, y + 44);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.setLineDash([4, 5]);
    ctx.beginPath(); ctx.arc(x, y, 34, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  }
}

export function drawRover(ctx, state, cam) {
  const rover = state.surface.rover;
  const x = rover.x - cam.x, y = rover.y - cam.y;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rover.heading);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, 12, 30, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f4f7fb'; ctx.fillRect(-20, -11, 40, 22);
  ctx.fillStyle = PALETTE.shipAccent; ctx.fillRect(-20, -11, 10, 22);
  ctx.fillStyle = '#2a4a6a'; ctx.fillRect(4, -7, 12, 14);
  ctx.strokeStyle = '#cfe9ff'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-6, -11); ctx.lineTo(-12, -24); ctx.stroke();
  ctx.fillStyle = '#57e6ff'; ctx.beginPath(); ctx.arc(-12, -26, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#22344a';
  for (const wx of [-14, 0, 14]) { ctx.beginPath(); ctx.arc(wx, 13, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(wx, -13, 6.5, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  ctx.fillStyle = '#ffffff'; ctx.font = `700 13px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('ROVER', x, y + 36);
}

export function drawSurfacePopups(ctx, state, cam) {
  ctx.textAlign = 'center';
  for (const pop of state.popups) {
    const a = Math.min(1, (pop.life - pop.t) / 0.6);
    ctx.globalAlpha = a; ctx.font = `700 18px ${FONT}`;
    ctx.strokeStyle = 'rgba(0,0,10,0.8)'; ctx.lineWidth = 4;
    ctx.strokeText(pop.text, pop.x - cam.x, pop.y - cam.y);
    ctx.fillStyle = pop.color; ctx.fillText(pop.text, pop.x - cam.x, pop.y - cam.y);
    ctx.globalAlpha = 1;
  }
}
