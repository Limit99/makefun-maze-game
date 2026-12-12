// Input: WASD / arrow keys held for smooth cell-to-cell walking, mouse
// clicks that ask the BFS for a dotted ink route, and the one-key actions —
// Shift sprint, Space compass pulse, C chalk mark, P pause, M mute,
// R restart. The module only records intent; main.js applies the rules.

const KEY_DIRECTIONS = {
  ArrowUp: { dx: 0, dy: -1 },
  KeyW: { dx: 0, dy: -1 },
  ArrowRight: { dx: 1, dy: 0 },
  KeyD: { dx: 1, dy: 0 },
  ArrowDown: { dx: 0, dy: 1 },
  KeyS: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 },
  KeyA: { dx: -1, dy: 0 },
};

export function createInput(canvas, handlers) {
  const input = {
    heldDirections: [], // most recent first
    sprintHeld: false,
    mouse: { x: 0, y: 0, inside: false },
  };

  function toCanvasCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      if (KEY_DIRECTIONS[event.code] || event.code === 'Space') event.preventDefault();
      return;
    }
    const direction = KEY_DIRECTIONS[event.code];
    if (direction) {
      event.preventDefault();
      input.heldDirections = input.heldDirections.filter(
        (d) => !(d.dx === direction.dx && d.dy === direction.dy),
      );
      input.heldDirections.unshift(direction);
      handlers.onDirectionPressed?.(direction);
      return;
    }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      input.sprintHeld = true;
      return;
    }
    if (['Space', 'Enter', 'KeyC', 'KeyP', 'KeyM', 'KeyR', 'Escape'].includes(event.code)) {
      event.preventDefault();
      handlers.onActionKey?.(event.code);
    }
  });

  window.addEventListener('keyup', (event) => {
    const direction = KEY_DIRECTIONS[event.code];
    if (direction) {
      input.heldDirections = input.heldDirections.filter(
        (d) => !(d.dx === direction.dx && d.dy === direction.dy),
      );
    }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      input.sprintHeld = false;
    }
  });

  window.addEventListener('blur', () => {
    input.heldDirections = [];
    input.sprintHeld = false;
  });

  canvas.addEventListener('mousemove', (event) => {
    const point = toCanvasCoords(event);
    input.mouse = { ...point, inside: true };
  });
  canvas.addEventListener('mouseleave', () => {
    input.mouse.inside = false;
  });
  canvas.addEventListener('click', (event) => {
    const point = toCanvasCoords(event);
    handlers.onCanvasClick?.(point.x, point.y);
  });

  /** The direction the player currently wants to walk, or null. */
  input.currentDirection = () => input.heldDirections[0] ?? null;
  return input;
}
