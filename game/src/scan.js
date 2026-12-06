// Scanning, contact reveal, planet discovery and derelict claims.
import { SHIP } from './config.js';
import { logEvent, addPopup, scoopFactor, chartCount } from './state.js';
import { insideNebula } from './world.js';
import { checkContracts } from './contracts.js';

export function scannerRadius(state) {
  const base = SHIP.baseScannerRadius + state.upgrades.scanner * 190;
  return insideNebula(state.system, state.ship.x, state.ship.y) ? base * 0.55 : base;
}

export function fireScanPulse(state, audio) {
  if (state.scan.cooldown > 0 || state.fuel < SHIP.scanFuelCost) return false;
  state.fuel -= SHIP.scanFuelCost;
  state.scan.active = true;
  state.scan.radius = 12;
  state.scan.maxRadius = scannerRadius(state);
  state.scan.cooldown = SHIP.scanCooldown;
  state.scan.revealedThisPulse = 0;
  state.stats.scans++;
  if (audio) audio.playScanPing();
  return true;
}

export function updateScan(state, dt) {
  if (state.scan.cooldown > 0) state.scan.cooldown -= dt;
  if (!state.scan.active) return;
  state.scan.radius += 950 * dt;
  revealContacts(state);
  if (state.scan.radius >= state.scan.maxRadius) {
    state.scan.active = false;
    const n = state.scan.revealedThisPulse || 0;
    logEvent(state, n > 0 ? `Scan: ${n} new contact${n === 1 ? '' : 's'} logged.` : 'Scan: no new contacts in range.', n > 0 ? 'scan' : 'info');
    if (n > 0) checkContracts(state, 'scan', n);
    // A fresh contact should change the next move: if no course is plotted,
    // auto-plot to the nearest newly scanned world so the route line answers.
    if (n > 0 && !state.course) {
      let best = null, bestD = Infinity;
      for (const p of state.system.planets) {
        if (!p.scanned || p.charted) continue;
        const d = Math.hypot(p.x - state.ship.x, p.y - state.ship.y);
        if (d < bestD) { bestD = d; best = p; }
      }
      if (best) setCourse(state, { kind: 'planet', id: best.id, name: best.name, x: best.x, y: best.y });
    }
  }
}

export function revealContacts(state) {
  const { ship } = state;
  const r = state.scan.radius;
  for (const p of state.system.planets) {
    if (!p.scanned && Math.hypot(p.x - ship.x, p.y - ship.y) <= r) {
      p.scanned = true; state.scan.revealedThisPulse++;
      state.blips.push({ x: p.x, y: p.y, t: 0 });
      addPopup(state, p.x, p.y - p.radius - 18, `CONTACT — ${p.name}`, '#57e6ff');
    }
  }
  for (const d of state.system.derelicts) {
    if (!d.scanned && Math.hypot(d.x - ship.x, d.y - ship.y) <= r) {
      d.scanned = true; state.scan.revealedThisPulse++;
      state.blips.push({ x: d.x, y: d.y, t: 0 });
      addPopup(state, d.x, d.y - 34, `DERELICT — ${d.name}`, '#ffb454');
    }
  }
}

export function orbitRange(planet) { return planet.radius + 95; }

export function nearestOrbitTarget(state) {
  const { ship } = state;
  let best = null, bestD = Infinity;
  for (const p of state.system.planets) {
    const d = Math.hypot(p.x - ship.x, p.y - ship.y);
    if (d < orbitRange(p) && d < bestD) { best = { kind: 'planet', planet: p, distance: d }; bestD = d; }
  }
  for (const d of state.system.derelicts) {
    const dd = Math.hypot(d.x - ship.x, d.y - ship.y);
    if (dd < 110 && dd < bestD) { best = { kind: 'derelict', derelict: d, distance: dd }; bestD = dd; }
  }
  const st = state.system.station;
  const sd = Math.hypot(st.x - ship.x, st.y - ship.y);
  if (sd < 130 && sd < bestD) best = { kind: 'station', distance: sd };
  return best;
}

export function discoverPlanet(state, planet, audio) {
  if (planet.charted) return null;
  planet.charted = true; planet.scanned = true;
  const f = scoopFactor(state);
  const gained = {
    alloys: Math.round(planet.yields.alloys * f),
    data: Math.round(planet.yields.data * f),
    he3: Math.round(planet.yields.he3 * f),
  };
  state.alloys += gained.alloys; state.data += gained.data; state.he3 += gained.he3;
  const contractsBefore = state.stats.contractsDone;
  checkContracts(state, 'chart', planet);
  const contractDone = state.stats.contractsDone > contractsBefore ? state.lastContractDone : null;
  // Survey lead: charting a world triangulates the nearest unknown world, so
  // every discovery changes the next move instead of ending at the card.
  let lead = null, leadD = Infinity;
  for (const p of state.system.planets) {
    if (p.charted || p.scanned) continue;
    const d = Math.hypot(p.x - planet.x, p.y - planet.y);
    if (d < leadD) { leadD = d; lead = p; }
  }
  if (lead) {
    lead.scanned = true;
    state.blips.push({ x: lead.x, y: lead.y, t: 0 });
    addPopup(state, lead.x, lead.y - lead.radius - 18, `LEAD — ${lead.name}`, '#ffb454');
    logEvent(state, `Survey lead: echo from ${planet.name} triangulated toward ${lead.name}.`, 'scan');
    const coursePlanet = state.course ? state.system.planets.find((p) => p.id === state.course.id) : null;
    if (!state.course || (coursePlanet && coursePlanet.charted)) {
      setCourse(state, { kind: 'planet', id: lead.id, name: lead.name, x: lead.x, y: lead.y });
      lead.plotted = true;
    }
  }
  state.discoveryCard = { planet, gained, timer: 7, contractDone, lead: lead ? { name: lead.name, dist: Math.round(Math.hypot(lead.x - state.ship.x, lead.y - state.ship.y)), plotted: !!lead.plotted } : null };
  addPopup(state, planet.x - 88, planet.y - planet.radius - 40, `+${gained.alloys} ALLOYS`, '#ffd23c');
  addPopup(state, planet.x, planet.y - planet.radius - 68, `+${gained.data} DATA`, '#57e6ff');
  addPopup(state, planet.x + 88, planet.y - planet.radius - 40, `+${gained.he3} HE-3`, '#2fd8b8');
  logEvent(state, `Discovered ${planet.name} (${planet.kind}). +${gained.alloys} Alloys, +${gained.data} Data, +${gained.he3} He-3.`, 'discovery');
  logEvent(state, `Chart ${chartCount(state)}/12 — ${planet.lore}`, 'info');
  if (audio) audio.playDiscoveryChime();
  return gained;
}

export function claimDerelict(state, derelict, audio) {
  if (derelict.claimed) return null;
  derelict.claimed = true; derelict.scanned = true;
  const f = scoopFactor(state);
  const gained = { alloys: Math.round(16 * f), data: Math.round(26 * f), he3: Math.round(5 * f) };
  state.alloys += gained.alloys; state.data += gained.data; state.he3 += gained.he3;
  state.stats.derelictsClaimed++;
  checkContracts(state, 'salvage', derelict);
  addPopup(state, derelict.x, derelict.y - 40, `+${gained.data} DATA — salvage`, '#ffb454');
  logEvent(state, `Salvaged ${derelict.name}: +${gained.alloys} Alloys, +${gained.data} Data, +${gained.he3} He-3.`, 'discovery');
  if (audio) audio.playPickup();
  return gained;
}

export function setCourse(state, target) {
  state.course = target;
  if (target) logEvent(state, `Course set: ${target.name}.`, 'info');
}
