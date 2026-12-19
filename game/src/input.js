// Keyboard + mouse-look input, smoothed into flight controls.
export function makeInput(canvas, hooks) {
  const keys = new Set();
  let lookYaw = 0, dragging = false, lastX = 0;
  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) hooks.onKey?.(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; });
  window.addEventListener('pointerup', () => { dragging = false; });
  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    lookYaw = Math.max(-1.1, Math.min(1.1, lookYaw + (e.clientX - lastX) * 0.004));
    lastX = e.clientX;
  });
  return {
    read() {
      const roll = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
      const pitch = (keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0);
      const throttleDelta = (keys.has('KeyW') ? 0.55 : 0) - (keys.has('KeyS') ? 0.7 : 0);
      if (!dragging) lookYaw *= 0.94;
      return { roll, pitch, throttleDelta, boost: keys.has('ShiftLeft') || keys.has('ShiftRight'), lookYaw };
    },
  };
}
