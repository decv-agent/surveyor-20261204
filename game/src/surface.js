// Rover surface mode: land, drive, harvest three nodes and the survey
// beacon, lift off. Four sites per world make 48 surface sites in all.
import { mulberry32, randRange } from './random.js';
import { thrustVector, wasPressed } from './input.js';
import { logEvent, addPopup, scoopFactor } from './state.js';
import { updateEffects } from './update.js';
import { checkContracts } from './contracts.js';

export const SURFACE_W = 1600;
export const SURFACE_H = 900;

export function ensureSurface(planet) {
  if (planet.surfaceNodes) return;
  const rng = mulberry32(planet.seedOffset * 31 + 7);
  planet.surfaceNodes = [0, 1, 2].map((i) => ({
    x: 420 + i * 420 + randRange(rng, -90, 90),
    y: randRange(rng, 240, 680),
    kind: i === 1 ? 'data' : 'alloys',
    collected: false,
    seed: rng(),
  }));
  planet.craters = [0, 1, 2, 3, 4].map(() => ({ x: randRange(rng, 180, 1420), y: randRange(rng, 150, 760), r: randRange(rng, 55, 110) }));
  // A pre-placed survey beacon: drive to it for a data burst. It gives the
  // rover a second kind of destination beyond the three harvest nodes.
  planet.beacon = { x: randRange(rng, 1050, 1420), y: randRange(rng, 220, 420), collected: false, seed: rng() };
}

export function enterSurface(state, planet, audio) {
  ensureSurface(planet);
  planet.landed = true;
  state.surface = { planet, rover: { x: 190, y: 470, vx: 0, vy: 0, heading: 0 } };
  state.screen = 'surface';
  state.stats.landings++;
  logEvent(state, `Landed on ${planet.name}. Rover deployed — harvest the nodes and wake the survey beacon.`, 'info');
  if (audio) audio.playDock();
}

export function stepRover(state, input, dt, audio) {
  const s = state.surface;
  if (!s) return;
  state.clock += dt;
  const rover = s.rover;
  const tv = thrustVector(input);
  let speed = 235;
  for (const c of s.planet.craters) if (Math.hypot(rover.x - c.x, rover.y - c.y) < c.r) speed = 105; // craters slow the rover
  rover.vx = tv.x * speed; rover.vy = tv.y * speed;
  if (tv.active) rover.heading = Math.atan2(tv.y, tv.x);
  rover.x = Math.max(30, Math.min(SURFACE_W - 30, rover.x + rover.vx * dt));
  rover.y = Math.max(120, Math.min(SURFACE_H - 30, rover.y + rover.vy * dt));
  for (const node of s.planet.surfaceNodes) {
    if (!node.collected && Math.hypot(rover.x - node.x, rover.y - node.y) < 34) collectSurfaceNode(state, node, audio);
  }
  const beacon = s.planet.beacon;
  if (beacon && !beacon.collected && Math.hypot(rover.x - beacon.x, rover.y - beacon.y) < 42) collectBeacon(state, audio);
  updateEffects(state, dt);
  if (wasPressed(input, 'KeyE')) liftOff(state, audio);
}

export function collectSurfaceNode(state, node, audio) {
  node.collected = true;
  const f = scoopFactor(state);
  const planet = state.surface.planet;
  if (node.kind === 'data') {
    const gained = Math.round(14 * f); state.data += gained;
    addPopup(state, node.x, node.y - 30, `+${gained} DATA`, '#57e6ff');
    logEvent(state, `Rover harvested a data cache on ${planet.name}: +${gained} Data.`, 'discovery');
  } else {
    const gained = Math.round(16 * f); state.alloys += gained;
    addPopup(state, node.x, node.y - 30, `+${gained} ALLOYS`, '#ffd23c');
    logEvent(state, `Rover mined surface ore on ${planet.name}: +${gained} Alloys.`, 'discovery');
  }
  state.stats.nodesHarvested++;
  checkContracts(state, 'harvest', node);
  if (audio) audio.playPickup();
}

export function collectBeacon(state, audio) {
  const planet = state.surface.planet;
  planet.beacon.collected = true;
  const gained = Math.round(18 * scoopFactor(state));
  state.data += gained;
  state.stats.nodesHarvested++;
  addPopup(state, planet.beacon.x, planet.beacon.y - 44, `+${gained} DATA — beacon awake`, '#57e6ff');
  logEvent(state, `Survey beacon on ${planet.name} woke and burst +${gained} Data to the ship.`, 'discovery');
  checkContracts(state, 'harvest', planet.beacon);
  if (audio) audio.playDiscoveryChime();
}

export function liftOff(state, audio) {
  const planet = state.surface.planet;
  state.surface = null;
  state.screen = 'flight';
  state.ship.x = planet.x + planet.radius + 70;
  state.ship.y = planet.y + 30;
  state.ship.vx = 40; state.ship.vy = 0;
  logEvent(state, `Lifted off from ${planet.name}. Back in orbit.`, 'info');
  if (audio) audio.playDock();
}
