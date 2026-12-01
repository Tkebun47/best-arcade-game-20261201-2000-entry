// Keyboard and mouse, read once per frame. Movement keys are held; the
// action keys are edge-triggered and consumed by takeActions() so one press
// fires exactly once. The mouse steers the keeper toward the pointer while
// the button is held, and a click fires a flare.

export const ACTION_CONFIRM = 1;
export const ACTION_FLARE = 2;
export const ACTION_PAUSE = 4;
export const ACTION_RESTART = 8;
export const ACTION_MUTE = 16;

const MOVE_KEYS = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
]);

export function createInput(canvas) {
  const held = new Set();
  let queued = 0;
  let pointerX = 0;
  let pointerY = 0;
  let pointerDown = false;
  let pointerSeen = false;

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (MOVE_KEYS.has(event.code)) {
      held.add(event.code);
      event.preventDefault();
      return;
    }
    if (event.repeat) return;
    if (event.code === 'Space' || event.code === 'Enter') {
      queued |= ACTION_CONFIRM;
      if (event.code === 'Space') queued |= ACTION_FLARE;
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      queued |= ACTION_PAUSE;
    } else if (event.code === 'KeyR') {
      queued |= ACTION_RESTART;
    } else if (event.code === 'KeyM') {
      queued |= ACTION_MUTE;
    }
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    held.clear();
    pointerDown = false;
  });

  canvas.addEventListener('pointermove', (event) => {
    const point = canvasPoint(event);
    pointerX = point.x;
    pointerY = point.y;
    pointerSeen = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = canvasPoint(event);
    pointerX = point.x;
    pointerY = point.y;
    pointerDown = true;
    pointerSeen = true;
    queued |= ACTION_FLARE | ACTION_CONFIRM;
    event.preventDefault();
  });
  canvas.addEventListener('pointerup', () => {
    pointerDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  /** Normalised movement direction from the held keys, or null when idle. */
  function direction() {
    let x = 0;
    let y = 0;
    if (held.has('ArrowLeft') || held.has('KeyA')) x -= 1;
    if (held.has('ArrowRight') || held.has('KeyD')) x += 1;
    if (held.has('ArrowUp') || held.has('KeyW')) y -= 1;
    if (held.has('ArrowDown') || held.has('KeyS')) y += 1;
    if (x === 0 && y === 0) return null;
    const length = Math.hypot(x, y);
    return { x: x / length, y: y / length };
  }

  /** The pointer target while the mouse button is held, else null. */
  function pointerTarget() {
    if (!pointerDown || !pointerSeen) return null;
    return { x: pointerX, y: pointerY };
  }

  function takeActions() {
    const actions = queued;
    queued = 0;
    return actions;
  }

  return { direction, pointerTarget, takeActions };
}
