// Flight simulation: thrust and drift, hazards, fuel and hull, win and lose checks.
import { SHIP, WORLD_SIZE } from './config.js';
import { thrustVector, wasPressed } from './input.js';
import { fireScanPulse, updateScan, nearestOrbitTarget, discoverPlanet, claimDerelict, setCourse } from './scan.js';
import { enterSurface } from './surface.js';
import { dockStation } from './upgrades.js';
import { logEvent, chartCount, thrustFactor } from './state.js';
import { asteroidPosition, insideNebula } from './world.js';
import { clamp } from './random.js';

export function stepFlight(state, input, dt, audio) {
  const ship = state.ship;
  state.clock += dt;
  const tv = thrustVector(input);
  const boosting = input.held.has('ShiftLeft') || input.held.has('ShiftRight');
  ship.thrusting = tv.active && state.fuel > 0;
  ship.boosting = ship.thrusting && boosting;
  if (ship.thrusting) {
    const accel = SHIP.thrustAccel * thrustFactor(state) * (boosting ? SHIP.boostThrust : 1);
    ship.vx += tv.x * accel * dt;
    ship.vy += tv.y * accel * dt;
    ship.heading = Math.atan2(tv.y, tv.x);
    state.fuel = Math.max(0, state.fuel - SHIP.burnPerSecond * (boosting ? SHIP.boostBurn : 1) * dt);
    spawnTrailParticles(state, tv);
  }
  const drag = insideNebula(state.system, ship.x, ship.y) ? 0.55 : SHIP.damping;
  const damp = Math.exp(-drag * dt);
  ship.vx *= damp; ship.vy *= damp;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) { ship.vx *= SHIP.maxSpeed / speed; ship.vy *= SHIP.maxSpeed / speed; }
  ship.x = clamp(ship.x + ship.vx * dt, 30, WORLD_SIZE - 30);
  ship.y = clamp(ship.y + ship.vy * dt, 30, WORLD_SIZE - 30);

  applyStarRadiation(state, dt, audio);
  applyAsteroidCollisions(state, dt, audio);
  updateScan(state, dt);
  updateEffects(state, dt);
  handleFlightActions(state, input, audio);
  checkEndConditions(state, dt, audio);
}

function spawnTrailParticles(state, tv) {
  const ship = state.ship;
  for (let i = 0; i < 2; i++) {
    state.particles.push({
      x: ship.x - tv.x * 26 + (Math.random() - 0.5) * 8,
      y: ship.y - tv.y * 26 + (Math.random() - 0.5) * 8,
      vx: -tv.x * 60 + (Math.random() - 0.5) * 30,
      vy: -tv.y * 60 + (Math.random() - 0.5) * 30,
      t: 0, life: 0.7 + Math.random() * 0.4, r: 3 + Math.random() * 4,
    });
  }
}

export function applyStarRadiation(state, dt, audio) {
  const { star } = state.system;
  const d = Math.hypot(state.ship.x - star.x, state.ship.y - star.y);
  if (d < star.radiationRadius) {
    const resist = 1 - state.upgrades.shield * 0.22;
    const rate = (1 - d / star.radiationRadius) * 9 * resist;
    state.hull -= rate * dt;
    if (!state.radiationWarned) { logEvent(state, 'Warning: stellar radiation is stripping the hull.', 'warn'); state.radiationWarned = true; if (audio) audio.playAlarm(); }
  } else state.radiationWarned = false;
}

export function applyAsteroidCollisions(state, dt, audio) {
  const ship = state.ship;
  for (const belt of state.system.belts) {
    for (const rock of belt.rocks) {
      const pos = asteroidPosition(belt, rock, state.time);
      const d = Math.hypot(ship.x - pos.x, ship.y - pos.y);
      if (d < rock.radius + 16 && d > 0.01) {
        const nx = (ship.x - pos.x) / d, ny = (ship.y - pos.y) / d;
        const impact = Math.abs(ship.vx * nx + ship.vy * ny);
        ship.x = pos.x + nx * (rock.radius + 17);
        ship.y = pos.y + ny * (rock.radius + 17);
        ship.vx = nx * Math.max(60, impact * 0.7); ship.vy = ny * Math.max(60, impact * 0.7);
        if (impact > 40) {
          state.hull -= Math.min(14, impact * 0.05);
          logEvent(state, 'Asteroid impact — hull damage. Ease off in the belts.', 'warn');
          if (audio) audio.playThud();
        }
      }
    }
  }
}

export function handleFlightActions(state, input, audio) {
  if (wasPressed(input, 'Space') || input.mouse.clicked) fireScanPulse(state, audio);
  const target = nearestOrbitTarget(state);
  state.prompt = '';
  if (target && target.kind === 'planet') {
    const p = target.planet;
    if (!p.scanned) state.prompt = `Uncharted world ahead — press Space to scan ${p.name}`;
    else if (!p.charted) state.prompt = `E — Enter orbit and discover ${p.name}`;
    else state.prompt = `L — Land rover on ${p.name} · E — re-enter orbit view`;
    const wasCharted = p.charted;
    if (wasPressed(input, 'KeyE') && p.scanned && !p.charted) discoverPlanet(state, p, audio);
    // Land on L, or on E only if the world was already charted before this
    // press — the discovering E must not fall through into a landing.
    if ((wasPressed(input, 'KeyL') || (wasPressed(input, 'KeyE') && wasCharted)) && p.charted) enterSurface(state, p, audio);
  } else if (target && target.kind === 'derelict') {
    const d = target.derelict;
    state.prompt = d.claimed ? `${d.name} — already salvaged` : `E — Salvage ${d.name}`;
    if (wasPressed(input, 'KeyE') && !d.claimed) claimDerelict(state, d, audio);
  } else if (target && target.kind === 'station') {
    state.prompt = chartCount(state) >= 12 ? 'E — Dock and file the completed survey' : 'E — Dock at Meridian Station (refuel · repair · upgrades)';
    if (wasPressed(input, 'KeyE')) dockStation(state, audio);
  }
  if (wasPressed(input, 'KeyC')) {
    const next = state.system.planets.find((p) => !p.charted);
    if (next) setCourse(state, { kind: 'planet', id: next.id, name: next.name, x: next.x, y: next.y });
  }
}

export function updateEffects(state, dt) {
  for (const p of state.particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  state.particles = state.particles.filter((p) => p.t < p.life);
  for (const p of state.popups) { p.t += dt; p.y -= 22 * dt; }
  state.popups = state.popups.filter((p) => p.t < p.life);
  for (const b of state.blips) b.t += dt;
  state.blips = state.blips.filter((b) => b.t < 1.6);
  if (state.discoveryCard) { state.discoveryCard.timer -= dt; if (state.discoveryCard.timer <= 0) state.discoveryCard = null; }
}

export function checkEndConditions(state, dt, audio) {
  if (state.hull <= 0) { state.hull = 0; endRun(state, 'destroyed'); return; }
  const st = state.system.station;
  const distStation = Math.hypot(state.ship.x - st.x, state.ship.y - st.y);
  const speed = Math.hypot(state.ship.vx, state.ship.vy);
  if (state.fuel <= 0 && distStation > 420 && speed < 26) {
    state.strandedTimer += dt;
    if (state.strandedTimer > 2.5) endRun(state, 'stranded');
  } else state.strandedTimer = 0;
  if (state.fuel < 18 && !state.lowFuelWarned) {
    state.lowFuelWarned = true;
    logEvent(state, 'Fuel low — route to Meridian Station or a He-3 world.', 'warn');
    if (audio) audio.playAlarm();
  }
  if (state.fuel > 30) state.lowFuelWarned = false;
}

export function endRun(state, kind) {
  state.endKind = kind;
  state.screen = 'end';
  state.chartOpen = false; state.dockOpen = false;
  logEvent(state, kind === 'victory' ? 'Survey filed. Twelve worlds charted.' : kind === 'destroyed' ? 'Hull failure. The survey ends here.' : 'Stranded without fuel. The chart goes unfinished.', kind === 'victory' ? 'discovery' : 'warn');
}
