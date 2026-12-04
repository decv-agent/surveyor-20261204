// Station docking: He-3 refuel, hull repair and five upgrade tracks.
import { logEvent, fuelCap, hullCap, chartCount } from './state.js';
import { endRun } from './update.js';

export const UPGRADE_TRACKS = [
  { id: 'engine', name: 'Engine', desc: 'Thrust +18% · routes burn less', currency: 'alloys', costs: [30, 55, 90] },
  { id: 'scanner', name: 'Scanner', desc: 'Scan radius +190u per level', currency: 'data', costs: [25, 50, 85] },
  { id: 'shield', name: 'Shield', desc: 'Max hull +25 · radiation resist', currency: 'alloys', costs: [35, 60, 95] },
  { id: 'scoop', name: 'Scoop', desc: 'All yields +25% per level', currency: 'data', costs: [30, 55, 90] },
  { id: 'tanks', name: 'Tanks', desc: 'Fuel capacity +30 per level', currency: 'alloys', costs: [25, 45, 75] },
];

export function upgradeCost(state, track) {
  const level = state.upgrades[track.id];
  return level >= 3 ? null : track.costs[level];
}

export function dockStation(state, audio) {
  state.dockOpen = true;
  state.ship.vx = 0; state.ship.vy = 0;
  const converted = convertHe3ToFuel(state);
  state.dockMessage = converted > 0 ? `Docked. Converted He-3 into +${converted} fuel.` : 'Docked at Meridian Station.';
  logEvent(state, `Docked at Meridian Station.${converted > 0 ? ` He-3 converted: +${converted} fuel.` : ''}`, 'info');
  if (audio) audio.playDock();
  if (chartCount(state) >= 12) endRun(state, 'victory');
}

export function convertHe3ToFuel(state) {
  const room = Math.max(0, Math.floor(fuelCap(state) - state.fuel));
  const use = Math.min(state.he3, Math.ceil(room / 6));
  if (use <= 0) return 0;
  const gained = Math.min(room, use * 6);
  state.he3 -= use; state.fuel += gained;
  return gained;
}

export function refuelWithAlloys(state, audio) {
  const room = Math.floor(fuelCap(state) - state.fuel);
  if (room <= 0) { state.dockMessage = 'Tanks already full.'; return; }
  const spend = Math.min(state.alloys, Math.ceil(room / 2));
  if (spend <= 0) { state.dockMessage = 'No Alloys to trade for fuel.'; return; }
  state.alloys -= spend; state.fuel = Math.min(fuelCap(state), state.fuel + spend * 2);
  state.dockMessage = `Refuelled: -${spend} Alloys.`;
  logEvent(state, `Refuelled at station: -${spend} Alloys.`, 'info');
  if (audio) audio.playPickup();
}

export function repairHull(state, audio) {
  const missing = Math.ceil(hullCap(state) - state.hull);
  if (missing <= 0) { state.dockMessage = 'Hull already at full strength.'; return; }
  const spend = Math.min(state.alloys, Math.ceil(missing / 3));
  if (spend <= 0) { state.dockMessage = 'No Alloys for repairs.'; return; }
  state.alloys -= spend; state.hull = Math.min(hullCap(state), state.hull + spend * 3);
  state.dockMessage = `Hull repaired: -${spend} Alloys.`;
  logEvent(state, `Hull repaired at station: -${spend} Alloys.`, 'info');
  if (audio) audio.playPickup();
}

export function buyUpgrade(state, trackId, audio) {
  const track = UPGRADE_TRACKS.find((t) => t.id === trackId);
  if (!track) return false;
  const cost = upgradeCost(state, track);
  if (cost === null) { state.dockMessage = `${track.name} is already at maximum.`; return false; }
  if (state[track.currency] < cost) { state.dockMessage = `Need ${cost} ${track.currency === 'alloys' ? 'Alloys' : 'Data'} for ${track.name}.`; return false; }
  state[track.currency] -= cost;
  state.upgrades[trackId]++;
  if (trackId === 'tanks') state.fuel += 30;
  if (trackId === 'shield') state.hull += 25;
  state.dockMessage = `${track.name} upgraded to level ${state.upgrades[trackId]}.`;
  logEvent(state, `Upgrade installed: ${track.name} level ${state.upgrades[trackId]} (-${cost} ${track.currency === 'alloys' ? 'Alloys' : 'Data'}).`, 'discovery');
  if (audio) audio.playUpgrade();
  return true;
}

export function undock(state) {
  state.dockOpen = false;
  logEvent(state, 'Undocked. The survey continues.', 'info');
}
