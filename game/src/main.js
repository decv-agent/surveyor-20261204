// Boot, fixed-step loop, screen routing and shot-mode entry.
import { VIEW_W, VIEW_H, STEP } from './config.js';
import { createGameState, resetRun } from './state.js';
import { createInput, wasPressed, endFrameInput } from './input.js';
import { createAudio } from './audio.js';
import { stepFlight } from './update.js';
import { stepRover } from './surface.js';
import { setCourse } from './scan.js';
import { buyUpgrade, refuelWithAlloys, repairHull, undock, UPGRADE_TRACKS } from './upgrades.js';
import { drawSpace } from './render-space.js';
import { drawHud, drawTitleScreen, drawEndScreen } from './render-hud.js';
import { drawStarChart, chartTargetAt } from './render-chart.js';
import { drawSurface } from './render-surface.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W; canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 7;
const state = createGameState(seed);
const input = createInput(canvas);
const audio = createAudio();
if (params.get('shot')) stageShot(params.get('shot'), state);
window.__surveyor = state;

function handleGlobalKeys() {
  if (input.anyInput) audio.resume();
  if (wasPressed(input, 'Digit0')) audio.toggleMute();
  if (state.screen === 'title') {
    if (wasPressed(input, 'Enter') || input.mouse.clicked) { state.screen = 'flight'; audio.resume(); }
    return;
  }
  if (state.screen === 'end') {
    if (wasPressed(input, 'KeyR')) resetRun(state);
    return;
  }
  if (wasPressed(input, 'KeyP')) state.paused = !state.paused;
  if (state.paused) return;
  if (state.dockOpen) { handleDockInput(); return; }
  if (state.chartOpen) { handleChartInput(); return; }
  if (state.screen === 'flight' && wasPressed(input, 'KeyM', 'Tab')) state.chartOpen = true;
}

function handleDockInput() {
  // Consume the undock press: without this, the same E press falls through
  // to flight actions in the same step and instantly re-docks.
  if (wasPressed(input, 'KeyE', 'Escape')) { input.pressed.delete('KeyE'); undock(state); return; }
  if (wasPressed(input, 'KeyF')) refuelWithAlloys(state, audio);
  if (wasPressed(input, 'KeyR')) repairHull(state, audio);
  UPGRADE_TRACKS.forEach((track, i) => { if (wasPressed(input, `Digit${i + 1}`)) buyUpgrade(state, track.id, audio); });
  if (input.mouse.clicked) {
    const b = state.buttons.find((btn) => input.mouse.clickX >= btn.x && input.mouse.clickX <= btn.x + btn.w && input.mouse.clickY >= btn.y && input.mouse.clickY <= btn.y + btn.h);
    if (b) {
      if (b.action === 'refuel') refuelWithAlloys(state, audio);
      else if (b.action === 'repair') repairHull(state, audio);
      else if (b.action.startsWith('buy:')) buyUpgrade(state, b.action.slice(4), audio);
    }
  }
}

function handleChartInput() {
  if (wasPressed(input, 'KeyM', 'Tab', 'Escape')) { state.chartOpen = false; return; }
  if (input.mouse.clicked) {
    const target = chartTargetAt(state, input.mouse.clickX, input.mouse.clickY);
    if (target) setCourse(state, target);
  }
}

function step(dt) {
  state.time += dt;
  handleGlobalKeys();
  if (state.shotMode || state.paused) return;
  if (state.screen === 'flight' && !state.dockOpen && !state.chartOpen) stepFlight(state, input, dt, audio);
  else if (state.screen === 'surface') stepRover(state, input, dt, audio);
}

function render() {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (state.screen === 'title') drawTitleScreen(ctx, state);
  else if (state.screen === 'surface') drawSurface(ctx, state);
  else if (state.screen === 'end') drawEndScreen(ctx, state);
  else {
    drawSpace(ctx, state);
    drawHud(ctx, state);
    if (state.chartOpen) drawStarChart(ctx, state);
  }
}

let last = performance.now();
let accumulator = 0;
function frame(now) {
  accumulator += Math.min(0.1, (now - last) / 1000);
  last = now;
  while (accumulator >= STEP) { step(STEP); endFrameInput(input); accumulator -= STEP; }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
