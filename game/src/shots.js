// Screenshot staging: every scene is built by calling the real game functions.
import { discoverPlanet, setCourse, orbitRange } from './scan.js';
import { enterSurface, collectSurfaceNode } from './surface.js';
import { logEvent } from './state.js';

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

function chooseCoverVantage(state) {
  const { star } = state.system;
  let best = null, bestScore = -1;
  const candidates = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    candidates.push({ x: star.x + Math.cos(a) * 520, y: star.y + Math.sin(a) * 520 });
    candidates.push({ x: star.x + Math.cos(a) * 760, y: star.y + Math.sin(a) * 760 });
  }
  for (const p of state.system.planets) candidates.push({ x: p.x - 320, y: p.y + 180 });
  // Score in screen space (1280x720, scale 0.62): worlds, star and station
  // fully framed, target framed or its edge chip clear of HUD panels.
  const S = 0.62;
  const scr = (c, wx, wy) => ({ x: 640 + (wx - c.x) * S, y: 360 + (wy - c.y) * S });
  const framed = (p, m = 70) => p.x > m && p.x < 1280 - m && p.y > 96 && p.y < 720 - 116;
  for (const c of candidates) {
    let visible = 0;
    let nearestPlanet = Infinity;
    for (const p of state.system.planets) {
      if (framed(scr(c, p.x, p.y))) visible++;
      nearestPlanet = Math.min(nearestPlanet, Math.hypot(p.x - c.x, p.y - c.y));
    }
    if (nearestPlanet < 300) continue; // the ship must read clearly, never hidden under a world
    const orderedC = planetsByDistance(state, c);
    const tgt = orderedC[5];
    const tp = scr(c, tgt.x, tgt.y);
    const targetInFrame = framed(tp, 90) ? 1 : 0;
    // edge chip position when the target is off-frame (mirrors the renderer)
    const chipX = Math.max(120, Math.min(1280 - 120, tp.x));
    const chipY = Math.max(138, Math.min(720 - 140, tp.y));
    const chipHidden = !targetInFrame && ((chipX > 900 && chipY < 230) || (chipX > 1030 && chipY > 440) || chipY < 150) ? 1 : 0;
    const st = state.system.station;
    const dx = tgt.x - c.x, dy = tgt.y - c.y, len2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((st.x - c.x) * dx + (st.y - c.y) * dy) / len2));
    const stationClear = Math.hypot(c.x + dx * t - st.x, c.y + dy * t - st.y) > 170 ? 1 : 0;
    const score = visible * 10
      + (framed(scr(c, star.x, star.y), 110) ? 8 : 0)
      + (framed(scr(c, st.x, st.y), 90) ? 6 : 0)
      + targetInFrame * 14 + stationClear * 5 - chipHidden * 22;
    if (score > bestScore) { bestScore = score; best = c; }
  }
  return best;
}

function prefillTrail(state, heading) {
  state.particles = [];
  for (let i = 0; i < 26; i++) {
    const back = 30 + i * 7;
    state.particles.push({
      x: state.ship.x - Math.cos(heading) * back + (i % 5 - 2) * 3,
      y: state.ship.y - Math.sin(heading) * back + (i % 3 - 1) * 4,
      vx: 0, vy: 0, t: i * 0.03, life: 1.2, r: 3 + (i % 4),
    });
  }
}

export function stageCover(state) {
  state.screen = 'flight';
  const vantage = chooseCoverVantage(state);
  state.ship.x = vantage.x; state.ship.y = vantage.y;
  const ordered = planetsByDistance(state, vantage);
  const stamps = [95, 214, 368, 517, 663];
  for (let i = 0; i < 5; i++) { state.clock = stamps[i]; discoverPlanet(state, ordered[i], null); }
  state.clock = 741;
  ordered[5].scanned = true; ordered[6].scanned = true;
  // course target: the nearest scanned world that sits inside the frame,
  // so the route, reticle and fuel tag all read on the cover
  const target = ordered.slice(5).find((p) => Math.abs(p.x - vantage.x) < 1020 && Math.abs(p.y - vantage.y) < 560) || ordered[5];
  target.scanned = true;
  setCourse(state, { kind: 'planet', id: target.id, name: target.name, x: target.x, y: target.y });
  const heading = Math.atan2(target.y - vantage.y, target.x - vantage.x);
  state.ship.heading = heading;
  state.ship.vx = Math.cos(heading) * 190; state.ship.vy = Math.sin(heading) * 190;
  state.ship.thrusting = true; state.ship.boosting = false;
  state.scan.active = true; state.scan.radius = 430; state.scan.maxRadius = 680; state.scan.cooldown = 1.2;
  state.blips = [{ x: ordered[5].x, y: ordered[5].y, t: 0.3 }, { x: ordered[6].x, y: ordered[6].y, t: 0.55 }];
  state.popups = [];
  state.discoveryCard = null;
  prefillTrail(state, heading);
  logEvent(state, `Scan: 2 new contacts logged. Course to ${target.name} plotted.`, 'scan');
  setResources(state, 68, 92, 74, 58, 9, 754);
  state.prompt = '';
}

export function stageDiscover(state) {
  state.screen = 'flight';
  const jungle = state.system.planets.find((p) => p.id === 'jungle');
  const others = planetsByDistance(state, jungle).filter((p) => p !== jungle);
  const stamps = [132, 305, 489, 701, 918];
  for (let i = 0; i < 5; i++) { state.clock = stamps[i]; discoverPlanet(state, others[i], null); }
  state.ship.x = jungle.x - 330;
  state.ship.y = jungle.y - 185;
  state.ship.heading = Math.atan2(jungle.y - state.ship.y, jungle.x - state.ship.x);
  state.ship.vx = 60; state.ship.vy = -12; state.ship.thrusting = false;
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
  state.particles = [];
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
  logEvent(state, `Route plotted to ${target.name}. Fuel estimate checked on the chart.`, 'scan');
  setResources(state, 74, 95, 88, 71, 11, 1480);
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
  state.surface.rover.x = nodes[2].x - 118;
  state.surface.rover.y = nodes[2].y + 34;
  state.surface.rover.heading = Math.atan2(nodes[2].y - state.surface.rover.y, nodes[2].x - state.surface.rover.x);
  logEvent(state, `Rover rolling toward the next node on ${jungle.name}.`, 'info');
  setResources(state, 58, 90, 112, 92, 12, 1330);
}
