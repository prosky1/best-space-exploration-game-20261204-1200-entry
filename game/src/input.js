// Keyboard + mouse input, gathered once so the game loop reads a plain object.
export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    pressed: new Set(),
    down: (code) => keys.has(code),
    justPressed: (code) => input.pressed.has(code),
    endFrame: () => input.pressed.clear(),
  };
  const onKeyDown = (e) => {
    if (!keys.has(e.code)) input.pressed.add(e.code);
    keys.add(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  };
  const onKeyUp = (e) => keys.delete(e.code);
  const onMove = (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - rect.left;
    input.mouseY = e.clientY - rect.top;
  };
  const onDown = (e) => { input.mouseDown = true; onMove(e); };
  const onUp = () => { input.mouseDown = false; };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mousedown', onDown);
  window.addEventListener('mouseup', onUp);
  return input;
}
