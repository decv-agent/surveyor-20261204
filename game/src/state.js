// Run state: ship, resources, upgrades, log, popups and screen routing.
import { SHIP } from './config.js';
import { generateStarSystem } from './world.js';
import { formatClock } from './random.js';

export function createGameState(seed) {
  const system = generateStarSystem(seed);
  const state = {
    seed, system,
    screen: 'title', // title | flight | surface | end
    paused: false, chartOpen: false, dockOpen: false, shotMode: false,
    clock: 0, time: 0,
    ship: { x: system.station.x + 90, y: system.station.y + 40, vx: 0, vy: 0, heading: -0.6, thrusting: false, boosting: false },
    fuel: SHIP.baseFuelCap, hull: SHIP.baseHull,
    alloys: 12, data: 0, he3: 0,
    upgrades: { engine: 0, scanner: 0, shield: 0, scoop: 0, tanks: 0 },
    scan: { active: false, radius: 0, maxRadius: SHIP.baseScannerRadius, cooldown: 0 },
    course: null, // { kind:'planet'|'derelict'|'station', id, name, x, y }
    discoveryCard: null, // { planet, timer }
    log: [], popups: [], particles: [], blips: [],
    surface: null, // { planet, rover:{x,y,vx,vy,heading}, width, height }
    strandedTimer: 0, lowFuelWarned: false,
    endKind: null, // victory | destroyed | stranded
    prompt: '', dockMessage: '',
    buttons: [], // dock/chart click targets, rebuilt by renderers
    stats: { scans: 0, landings: 0, nodesHarvested: 0, derelictsClaimed: 0 },
  };
  logEvent(state, 'Survey ship launched from Meridian Station.', 'info');
  logEvent(state, 'Mission: chart all 12 worlds, then dock to file the survey.', 'info');
  return state;
}

export function resetRun(state) {
  const fresh = createGameState(state.seed);
  Object.assign(state, fresh);
  state.screen = 'flight';
  return state;
}

export function logEvent(state, text, kind = 'info') {
  state.log.push({ t: state.clock, text, kind });
  if (state.log.length > 60) state.log.splice(0, state.log.length - 60);
}

export function addPopup(state, x, y, text, color = '#57e6ff') {
  state.popups.push({ x, y, text, color, t: 0, life: 2.4 });
}

export function chartCount(state) { return state.system.planets.filter((p) => p.charted).length; }
export function fuelCap(state) { return SHIP.baseFuelCap + state.upgrades.tanks * 30; }
export function hullCap(state) { return SHIP.baseHull + state.upgrades.shield * 25; }
export function scoopFactor(state) { return 1 + state.upgrades.scoop * 0.25; }
export function thrustFactor(state) { return 1 + state.upgrades.engine * 0.18; }

export function scoreOf(state) {
  const chart = chartCount(state) * 500;
  const cargo = state.alloys * 2 + state.data * 3 + state.he3 * 4;
  const winBonus = state.endKind === 'victory' ? 1500 : 0;
  return Math.max(0, Math.round(chart + cargo + state.hull + winBonus - state.clock * 0.6));
}

export function objectiveText(state) {
  if (state.screen === 'surface' && state.surface) {
    const left = state.surface.planet.surfaceNodes.filter((n) => !n.collected).length;
    return left > 0 ? `Harvest surface nodes on ${state.surface.planet.name} — ${left} remaining · E lifts off` : `Surface harvested — press E to lift off from ${state.surface.planet.name}`;
  }
  if (chartCount(state) >= 12) return 'Survey complete — dock at Meridian Station to file the chart';
  if (state.course) {
    const d = Math.hypot(state.course.x - state.ship.x, state.course.y - state.ship.y);
    return `Next: chart ${state.course.name} — ${Math.round(d).toLocaleString('en-US')}u · est. fuel ${estimateRouteFuel(state, d)} · dock at station to upgrade`;
  }
  const next = nearestUncharted(state);
  if (next) return `Next: chart ${next.name} — scan with Space, fly close, press E · dock at station to upgrade`;
  return 'Chart the remaining worlds — press M for the star chart';
}

export function nearestUncharted(state) {
  let best = null, bestD = Infinity;
  for (const p of state.system.planets) {
    if (p.charted) continue;
    const d = Math.hypot(p.x - state.ship.x, p.y - state.ship.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// Honest route estimate: cruise burn per unit, eased by engine upgrades.
export function estimateRouteFuel(state, distance) {
  const perUnit = 0.0115 / thrustFactor(state);
  return Math.max(1, Math.round(distance * perUnit));
}

export { formatClock };
