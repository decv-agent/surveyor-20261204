// Survey contracts: three paid jobs that redirect the next route.
// Meridian Station posts contracts; completing one pays resources at once
// and posts a fresh job, so every discovery changes what is worth flying to.
import { logEvent, addPopup } from './state.js';

// Contract rotation. chart-kind jobs name a world type still uncharted;
// harvest/salvage/scan jobs count actions anywhere in the system.
const ROTATION = [
  { kind: 'chart-kind', reward: { alloys: 40, data: 0, he3: 0 } },
  { kind: 'harvest', need: 3, reward: { alloys: 0, data: 45, he3: 0 } },
  { kind: 'salvage', need: 1, reward: { alloys: 18, data: 0, he3: 14 } },
  { kind: 'chart-kind', reward: { alloys: 0, data: 50, he3: 0 } },
  { kind: 'scan', need: 4, reward: { alloys: 0, data: 0, he3: 18 } },
  { kind: 'harvest', need: 4, reward: { alloys: 55, data: 0, he3: 0 } },
  { kind: 'chart-kind', reward: { alloys: 30, data: 0, he3: 16 } },
  { kind: 'salvage', need: 1, reward: { alloys: 0, data: 60, he3: 0 } },
];

function rewardText(reward) {
  const parts = [];
  if (reward.alloys) parts.push(`+${reward.alloys} Alloys`);
  if (reward.data) parts.push(`+${reward.data} Data`);
  if (reward.he3) parts.push(`+${reward.he3} He-3`);
  return parts.join(' · ');
}

function makeContract(state, seq) {
  const spec = ROTATION[seq % ROTATION.length];
  const c = {
    id: `contract-${seq}`,
    kind: spec.kind,
    need: spec.need || 1,
    have: 0,
    reward: { ...spec.reward },
    targetKind: null,
    targetName: null,
  };
  if (spec.kind === 'chart-kind') {
    // Aim the job at a world type the survey has not charted yet, preferring
    // one already scanned so the contract reads as a route, not a lottery.
    const open = state.system.planets.filter((p) => !p.charted);
    const scanned = open.filter((p) => p.scanned);
    const pool = scanned.length ? scanned : open;
    const pick = pool.length ? pool[seq % pool.length] : null;
    c.targetKind = pick ? pick.kind : 'Jungle world';
    c.targetName = pick ? pick.name : null;
    c.title = `Chart a ${c.targetKind.replace(/ world$/, '')} world`;
    c.detail = pick ? `${pick.name} fits the brief` : 'any uncharted world of this type';
  } else if (spec.kind === 'harvest') {
    c.title = `Harvest ${c.need} surface sites`;
    c.detail = 'rover nodes and beacons count';
  } else if (spec.kind === 'salvage') {
    c.title = 'Salvage a derelict hulk';
    c.detail = 'scan for amber hulks, claim with E';
  } else {
    c.title = `Log ${c.need} new scan contacts`;
    c.detail = 'Space fires a scan pulse';
  }
  c.rewardText = rewardText(c.reward);
  return c;
}

export function createContracts(state) {
  state.contractSeq = 0;
  const list = [];
  for (let i = 0; i < 3; i++) list.push(makeContract(state, state.contractSeq++));
  return list;
}

// The planet a chart-kind contract points at, for chart stars and banners.
export function contractTargetPlanet(state, contract) {
  if (!contract || contract.kind !== 'chart-kind') return null;
  const open = state.system.planets.filter((p) => !p.charted && p.kind === contract.targetKind);
  if (!open.length) return null;
  open.sort((a, b) => Math.hypot(a.x - state.ship.x, a.y - state.ship.y) - Math.hypot(b.x - state.ship.x, b.y - state.ship.y));
  return open[0];
}

export function contractForPlanet(state, planet) {
  if (!planet) return null;
  return state.contracts.find((c) => c.kind === 'chart-kind' && c.targetKind === planet.kind && !planet.charted) || null;
}

function completeContract(state, contract) {
  state.alloys += contract.reward.alloys;
  state.data += contract.reward.data;
  state.he3 += contract.reward.he3;
  state.stats.contractsDone++;
  state.lastContractDone = { title: contract.title, rewardText: contract.rewardText, t: state.clock };
  logEvent(state, `Contract complete: ${contract.title} — paid ${contract.rewardText}.`, 'discovery');
  addPopup(state, state.ship.x, state.ship.y + 122, `CONTRACT PAID ${contract.rewardText}`, '#ffd23c');
  const idx = state.contracts.indexOf(contract);
  state.contracts[idx] = makeContract(state, state.contractSeq++);
}

// event: 'chart' (planet), 'harvest', 'salvage', 'scan' (count)
export function checkContracts(state, event, payload) {
  if (!state.contracts) return;
  for (const c of state.contracts.slice()) {
    if (event === 'chart' && c.kind === 'chart-kind' && payload && payload.kind === c.targetKind) {
      completeContract(state, c);
    } else if (event === 'harvest' && c.kind === 'harvest') {
      c.have++;
      if (c.have >= c.need) completeContract(state, c);
      else logEvent(state, `Contract progress: ${c.title} — ${c.have}/${c.need}.`, 'scan');
    } else if (event === 'salvage' && c.kind === 'salvage') {
      completeContract(state, c);
    } else if (event === 'scan' && c.kind === 'scan') {
      c.have += payload || 0;
      if (c.have >= c.need) completeContract(state, c);
    }
  }
}
