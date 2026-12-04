// Keyboard and mouse state. main.js polls held keys and consumes one-shot presses.
export function createInput(canvas) {
  const input = {
    held: new Set(),
    pressed: new Set(),
    mouse: { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 },
    anyInput: false,
  };
  const toCanvas = (e) => {
    const rect = canvas.getBoundingClientRect();
    return { x: ((e.clientX - rect.left) / rect.width) * canvas.width, y: ((e.clientY - rect.top) / rect.height) * canvas.height };
  };
  window.addEventListener('keydown', (e) => {
    input.anyInput = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    input.held.add(e.code);
  });
  window.addEventListener('keyup', (e) => input.held.delete(e.code));
  canvas.addEventListener('mousemove', (e) => { const p = toCanvas(e); input.mouse.x = p.x; input.mouse.y = p.y; });
  canvas.addEventListener('mousedown', (e) => {
    input.anyInput = true;
    const p = toCanvas(e);
    input.mouse.down = true; input.mouse.clicked = true; input.mouse.clickX = p.x; input.mouse.clickY = p.y;
  });
  window.addEventListener('mouseup', () => { input.mouse.down = false; });
  return input;
}

export function wasPressed(input, ...codes) { return codes.some((c) => input.pressed.has(c)); }
export function isHeld(input, ...codes) { return codes.some((c) => input.held.has(c)); }
export function endFrameInput(input) { input.pressed.clear(); input.mouse.clicked = false; }

export function thrustVector(input) {
  let x = 0, y = 0;
  if (isHeld(input, 'KeyW', 'ArrowUp')) y -= 1;
  if (isHeld(input, 'KeyS', 'ArrowDown')) y += 1;
  if (isHeld(input, 'KeyA', 'ArrowLeft')) x -= 1;
  if (isHeld(input, 'KeyD', 'ArrowRight')) x += 1;
  const len = Math.hypot(x, y);
  return len > 0 ? { x: x / len, y: y / len, active: true } : { x: 0, y: 0, active: false };
}
