// Run state: ship, resources, upgrades, log, popups and screen routing.
import { SHIP } from './config.js';
import { generateStarSystem } from './world.js';
import { formatClock } from './random.js';
import { createContracts } from './contracts.js';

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
    stats: { scans: 0, landings: 0, nodesHarvested: 0, derelictsClaimed: 0, contractsDone: 0 },
    contracts: [], contractSeq: 0, lastContractDone: null,
  };
  state.contracts = createContracts(state);
  logEvent(state, 'Survey ship launched from Meridian Station.', 'info');
  logEvent(state, 'Mission: chart all 12 worlds, then dock to file the survey.', 'info');
  logEvent(state, 'Station posted 3 survey contracts. Paid work redirects the route.', 'scan');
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
  const cargo = state.alloys * 2 + state.data * 3 + state.he3 * 4 + (state.stats.contractsDone || 0) * 120;
  const winBonus = state.endKind === 'victory' ? 1500 : 0;
  return Math.max(0, Math.round(chart + cargo + state.hull + winBonus - state.clock * 0.6));
}

export function objectiveText(state) {
  if (state.screen === 'surface' && state.surface) {
    const planet = state.surface.planet;
    const left = planet.surfaceNodes.filter((n) => !n.collected).length;
    const beaconLeft = planet.beacon && !planet.beacon.collected;
    if (left > 0 || beaconLeft) return `Harvest ${planet.name}: ${left} node${left === 1 ? '' : 's'}${beaconLeft ? ' + survey beacon' : ''} left · drive into a site · E lifts off`;
    return `Surface harvested — press E to lift off from ${planet.name}`;
  }
  if (chartCount(state) >= 12) return 'Survey complete — dock at Meridian Station to file the chart';
  if (state.course) {
    const plan = routePlan(state, state.course.x, state.course.y);
    return `Next: chart ${state.course.name} — ${Math.round(plan.dist).toLocaleString('en-US')}u · ~${plan.out} out · ~${plan.home} home · reserve ${plan.reserve} ${plan.verdict}`;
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

// Round-trip route maths: reaching a world is only half the decision.
// The plan prices the leg home to Meridian Station and the fuel reserve
// left after both legs, so a brave route shows its risk before it flies.
export function routePlan(state, tx, ty) {
  const dist = Math.hypot(tx - state.ship.x, ty - state.ship.y);
  const out = estimateRouteFuel(state, dist);
  const st = state.system.station;
  const homeDist = Math.hypot(tx - st.x, ty - st.y);
  const home = estimateRouteFuel(state, homeDist);
  const total = out + home;
  const reserve = Math.round(state.fuel - total);
  let verdict = 'SAFE RETURN';
  if (out > state.fuel) verdict = 'OUT OF RANGE';
  else if (reserve < 0) verdict = 'NO WAY HOME';
  else if (reserve < 12) verdict = 'TIGHT RETURN';
  return { dist, out, home, homeDist, total, reserve, verdict };
}

export { formatClock };
