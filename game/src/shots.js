// Screenshot staging: every scene is built by calling the real game functions.
import { discoverPlanet, setCourse, orbitRange } from './scan.js';
import { enterSurface, collectSurfaceNode } from './surface.js';
import { logEvent, routePlan } from './state.js';
import { createContracts } from './contracts.js';

export function stageShot(name, state) {
  state.shotMode = true;
  if (name === 'cover') stageCover(state);
  else if (name === 'discover') stageDiscover(state);
  else if (name === 'chart') stageChart(state);
  else if (name === 'surface') stageSurface(state);
  return state;
}

function setResources(state, fuel, hull, alloys, data, he3, clock) {
  state.fuel = fuel; state.hull = hull; state.alloys = alloys; state.data = data; state.he3 = he3; state.clock = clock;
}

function planetsByDistance(state, from) {
  return state.system.planets.slice().sort((a, b) =>
    Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y));
}

function prefillTrail(state, heading) {
  state.particles = [];
  for (let i = 0; i < 42; i++) {
    const back = 34 + i * 6.5;
    state.particles.push({
      x: state.ship.x - Math.cos(heading) * back + (i % 5 - 2) * 3.4,
      y: state.ship.y - Math.sin(heading) * back + (i % 3 - 1) * 4.4,
      vx: 0, vy: 0, t: i * 0.028, life: 1.25, r: 3 + (i % 4),
    });
  }
}

export function stageCover(state) {
  state.screen = 'flight';
  // Hero cover: the ship runs at the ringed gas giant Aurelion, which
  // fills the right of the frame while the route, scan sweep, contract
  // board and round-trip card carry the game's depth in one glance.
  const gas = state.system.planets.find((p) => p.id === 'gas');
  const neighbours = planetsByDistance(state, gas).filter((p) => p !== gas);
  const stamps = [95, 214, 368, 517, 663];
  for (let i = 0; i < 5; i++) { state.clock = stamps[i]; discoverPlanet(state, neighbours[i], null); }
  state.clock = 741;
  gas.scanned = true;
  // Re-post the contract board with Aurelion as the only scanned open
  // world, so the lead contract honestly targets the gas giant.
  for (const p of state.system.planets) if (!p.charted && p !== gas) p.scanned = false;
  state.contracts = createContracts(state);
  neighbours[5].scanned = true; neighbours[6].scanned = true;
  const heading = -0.55;
  const dist = 492;
  state.ship.x = gas.x - Math.cos(heading) * dist;
  state.ship.y = gas.y - Math.sin(heading) * dist;
  setCourse(state, { kind: 'planet', id: gas.id, name: gas.name, x: gas.x, y: gas.y });
  state.ship.heading = heading;
  state.ship.vx = Math.cos(heading) * 205; state.ship.vy = Math.sin(heading) * 205;
  state.ship.thrusting = true; state.ship.boosting = false;
  state.scan.active = true; state.scan.radius = 430; state.scan.maxRadius = 680; state.scan.cooldown = 1.2;
  state.blips = [{ x: gas.x, y: gas.y, t: 0.3 }, { x: neighbours[5].x, y: neighbours[5].y, t: 0.55 }];
  state.popups = [];
  state.discoveryCard = null;
  prefillTrail(state, heading);
  logEvent(state, `Scan: Aurelion contact confirmed — ringed gas giant, He-3 rich.`, 'scan');
  logEvent(state, `Contract board: Aurelion fits the Gas giant brief. Round trip priced safe.`, 'discovery');
  setResources(state, 68, 92, 74, 58, 9, 754);
  state.prompt = '';
}

export function stageDiscover(state) {
  state.screen = 'flight';
  const jungle = state.system.planets.find((p) => p.id === 'jungle');
  const others = planetsByDistance(state, jungle).filter((p) => p !== jungle);
  const stamps = [132, 305, 489, 701, 918];
  for (let i = 0; i < 5; i++) { state.clock = stamps[i]; discoverPlanet(state, others[i], null); }
  // Post a Jungle contract against Verdant Reach so this discovery pays
  // a contract on camera, then flies the lead the discovery creates.
  jungle.scanned = true;
  for (const p of state.system.planets) if (!p.charted && p !== jungle) p.scanned = false;
  state.contracts = createContracts(state);
  state.ship.x = jungle.x - 330;
  state.ship.y = jungle.y - 185;
  state.ship.heading = Math.atan2(jungle.y - state.ship.y, jungle.x - state.ship.x);
  state.ship.vx = 90; state.ship.vy = 40; state.ship.thrusting = true;
  state.popups = []; state.blips = []; // only this discovery's feedback in frame
  state.course = null; // no course plotted: the discovery lead will plot one
  state.clock = 1108;
  discoverPlanet(state, jungle, null);
  state.discoveryCard.timer = 5.2; // burst rings mid-expansion in the frame
  if (!state.course) { // the discovery lead normally plots this already
    const next = others[5];
    next.scanned = true;
    setCourse(state, { kind: 'planet', id: next.id, name: next.name, x: next.x, y: next.y });
  }
  prefillTrail(state, state.ship.heading);
  setResources(state, 61, 88, 96, 84, 13, 1120);
  state.prompt = `L — Land rover on ${jungle.name}`;
}

export function stageChart(state) {
  state.screen = 'flight';
  const ordered = planetsByDistance(state, state.system.station);
  const stamps = [118, 276, 431, 612, 805, 1019];
  for (let i = 0; i < 6; i++) { state.clock = stamps[i]; discoverPlanet(state, ordered[i], null); }
  state.clock = 1462;
  ordered[6].scanned = true; ordered[7].scanned = true; ordered[8].scanned = true;
  const target = ordered[8];
  setCourse(state, { kind: 'planet', id: target.id, name: target.name, x: target.x, y: target.y });
  state.ship.x = state.system.station.x + 420; state.ship.y = state.system.station.y - 160;
  state.ship.heading = Math.atan2(target.y - state.ship.y, target.x - state.ship.x);
  state.popups = []; state.discoveryCard = null; state.particles = [];
  state.upgrades = { engine: 1, scanner: 1, shield: 0, scoop: 1, tanks: 0 }; // mid-survey fit, bought with earlier yields
  logEvent(state, `Route plotted to ${target.name}. Round trip priced on the chart.`, 'scan');
  // Fuel set for a TIGHT RETURN: the chart must show a decision, not a formality.
  const plan = routePlan(state, target.x, target.y);
  setResources(state, Math.min(96, plan.total + 9), 95, 88, 71, 11, 1480);
  state.chartOpen = true;
}

export function stageSurface(state) {
  const jungle = state.system.planets.find((p) => p.id === 'jungle');
  const others = planetsByDistance(state, jungle).filter((p) => p !== jungle);
  const stamps = [148, 342, 556, 789];
  for (let i = 0; i < 4; i++) { state.clock = stamps[i]; discoverPlanet(state, others[i], null); }
  state.clock = 1042;
  discoverPlanet(state, jungle, null);
  state.discoveryCard = null; state.popups = [];
  state.clock = 1215;
  enterSurface(state, jungle, null);
  const nodes = jungle.surfaceNodes;
  state.surface.rover.x = nodes[0].x; state.surface.rover.y = nodes[0].y;
  state.clock = 1268;
  collectSurfaceNode(state, nodes[0], null);
  state.surface.rover.x = nodes[1].x; state.surface.rover.y = nodes[1].y;
  state.clock = 1311;
  collectSurfaceNode(state, nodes[1], null);
  state.surface.rover.x = nodes[2].x - 150;
  state.surface.rover.y = nodes[2].y + 42;
  state.surface.rover.heading = Math.atan2(nodes[2].y - state.surface.rover.y, nodes[2].x - state.surface.rover.x);
  // Beacon placed in clear view: the fourth site the rover drives to next.
  jungle.beacon.x = Math.min(1440, nodes[2].x + 210);
  jungle.beacon.y = Math.max(380, Math.min(700, nodes[2].y - 170));
  jungle.beacon.collected = false;
  logEvent(state, `Rover rolling toward the next node on ${jungle.name}; beacon signal ahead.`, 'info');
  setResources(state, 58, 90, 112, 92, 12, 1330);
}
