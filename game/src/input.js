// Keyboard and mouse input. Held keys steer the ship; action keys fire once per
// press and are collected into a bitmask the main loop drains each frame.

export const ACTION_NONE = 0;
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;
export const ACTION_LAND = 8;
export const ACTION_UPGRADE_CARGO = 16;
export const ACTION_UPGRADE_ENGINE = 32;
export const ACTION_UPGRADE_SCANNER = 64;
export const ACTION_MUTE = 128;

const KEY_ACTIONS = {
  Space: ACTION_CONFIRM,
  Enter: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyE: ACTION_SCAN,
  KeyL: ACTION_LAND,
  Digit1: ACTION_UPGRADE_CARGO,
  Digit2: ACTION_UPGRADE_ENGINE,
  Digit3: ACTION_UPGRADE_SCANNER,
  KeyM: ACTION_MUTE,
};

export function createInput(canvas) {
  const held = new Set();
  let queued = ACTION_NONE;

  function onKeyDown(event) {
    if (event.repeat) {
      // Holding Space should not re-confirm; held keys still steer.
      if (event.code === 'ArrowUp' || event.code === 'KeyW'
        || event.code === 'ArrowLeft' || event.code === 'KeyA'
        || event.code === 'ArrowRight' || event.code === 'KeyD') {
        held.add(event.code);
        event.preventDefault();
      }
      return;
    }
    held.add(event.code);
    const action = KEY_ACTIONS[event.code];
    if (action) {
      queued |= action;
      event.preventDefault();
    } else if (event.code.startsWith('Arrow')) {
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onMouseDown(event) {
    queued |= ACTION_CONFIRM;
    event.preventDefault();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('touchstart', onMouseDown, { passive: false });

  return {
    /** Held steering this frame: { thrust, turn } with turn in -1..1. */
    steering() {
      const thrust = held.has('ArrowUp') || held.has('KeyW');
      const left = held.has('ArrowLeft') || held.has('KeyA');
      const right = held.has('ArrowRight') || held.has('KeyD');
      return { thrust, turn: (right ? 1 : 0) - (left ? 1 : 0) };
    },
    /** Drain the queued one-shot actions and clear them. */
    takeActions() {
      const actions = queued;
      queued = ACTION_NONE;
      return actions;
    },
  };
}
