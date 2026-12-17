export const KEYBOARD_ACTIONS = Object.freeze([
  { id: 'up', label: 'Move up', p1: 'KeyW', p2: 'ArrowUp' },
  { id: 'down', label: 'Move down', p1: 'KeyS', p2: 'ArrowDown' },
  { id: 'left', label: 'Move left', p1: 'KeyA', p2: 'ArrowLeft' },
  { id: 'right', label: 'Move right', p1: 'KeyD', p2: 'ArrowRight' },
  { id: 'run', label: 'Run', p1: 'ShiftLeft', p2: 'ShiftRight' },
  { id: 'jump', label: 'Jump', p1: 'Space', p2: 'Digit0' },
  { id: 'dodge', label: 'Dodge', p1: 'KeyG', p2: 'Digit9' },
  { id: 'light', label: 'Light attack', p1: 'KeyJ', p2: 'Digit1' },
  { id: 'heavy', label: 'Heavy attack', p1: 'KeyK', p2: 'Digit2' },
  { id: 'block', label: 'Block', p1: 'KeyL', p2: 'Digit3' },
  { id: 'special', label: 'Special attack', p1: 'KeyU', p2: 'Digit4' },
  { id: 'ultimate', label: 'Ultimate', p1: 'KeyI', p2: 'Digit5' },
  { id: 'transform', label: 'Transform', p1: 'KeyT', p2: 'Digit6' },
]);

export const GAMEPAD_ACTIONS = Object.freeze([
  { id: 'light', label: 'Light attack', button: 0 },
  { id: 'block', label: 'Block', button: 1 },
  { id: 'heavy', label: 'Heavy attack', button: 2 },
  { id: 'special', label: 'Special attack', button: 3 },
  { id: 'jump', label: 'Jump', button: 4 },
  { id: 'ultimate', label: 'Ultimate', button: 5 },
  { id: 'transform', label: 'Transform', button: 6 },
  { id: 'dodge', label: 'Dodge', button: 7 },
  { id: 'run', label: 'Run', button: 8 },
  { id: 'up', label: 'Move up', button: 12 },
  { id: 'down', label: 'Move down', button: 13 },
  { id: 'left', label: 'Move left', button: 14 },
  { id: 'right', label: 'Move right', button: 15 },
]);

export function createDefaultBindings() {
  return {
    keyboard: {
      p1: Object.fromEntries(KEYBOARD_ACTIONS.map(({ id, p1 }) => [id, p1])),
      p2: Object.fromEntries(KEYBOARD_ACTIONS.map(({ id, p2 }) => [id, p2])),
    },
    gamepad: Object.fromEntries(GAMEPAD_ACTIONS.map(({ id, button }) => [id, button])),
  };
}

const validKeyCode = (value) => (
  typeof value === 'string'
  && value.length <= 24
  && /^[A-Za-z][A-Za-z0-9]*$/.test(value)
  && !['Escape', 'Tab', 'Enter', 'Backspace', 'Unidentified', 'KeyR', 'KeyV'].includes(value)
);

function normalizeUniqueBindings(source, defaults, isValid) {
  const result = {};
  const used = new Set();
  for (const [id, fallback] of Object.entries(defaults)) {
    const candidate = source && typeof source === 'object' ? source[id] : undefined;
    if (isValid(candidate) && !used.has(candidate)) {
      result[id] = candidate;
      used.add(candidate);
    } else {
      let safeFallback = fallback;
      if (used.has(safeFallback) && typeof fallback === 'number') {
        safeFallback = Array.from({ length: 32 }, (_, index) => index).find((button) => !used.has(button));
      }
      result[id] = safeFallback;
      used.add(safeFallback);
    }
  }
  return result;
}

export function normalizeBindings(value) {
  const defaults = createDefaultBindings();
  const source = value && typeof value === 'object' ? value : {};
  const keyboard = source.keyboard && typeof source.keyboard === 'object' ? source.keyboard : {};
  const usedKeyboard = new Set();
  const normalizedKeyboard = { p1: {}, p2: {} };
  for (const player of ['p1', 'p2']) {
    const playerSource = keyboard[player] && typeof keyboard[player] === 'object' ? keyboard[player] : {};
    for (const { id } of KEYBOARD_ACTIONS) {
      const candidate = playerSource[id];
      let binding = validKeyCode(candidate) && !usedKeyboard.has(candidate) ? candidate : defaults.keyboard[player][id];
      if (usedKeyboard.has(binding)) {
        binding = `Key${String.fromCharCode(65 + usedKeyboard.size % 26)}`;
        while (usedKeyboard.has(binding)) binding = `Digit${usedKeyboard.size % 10}`;
      }
      normalizedKeyboard[player][id] = binding;
      usedKeyboard.add(binding);
    }
  }
  return {
    keyboard: normalizedKeyboard,
    gamepad: normalizeUniqueBindings(
      source.gamepad,
      defaults.gamepad,
      (button) => Number.isInteger(button) && button >= 0 && button <= 31,
    ),
  };
}

export function updateBinding(bindings, device, player, action, value) {
  const current = normalizeBindings(bindings);
  const group = device === 'keyboard'
    ? [...Object.values(current.keyboard.p1), ...Object.values(current.keyboard.p2)]
    : Object.values(current.gamepad);
  const oldValue = device === 'keyboard' ? current.keyboard[player]?.[action] : current.gamepad[action];
  if (oldValue === undefined || !((device === 'keyboard' && validKeyCode(value)) || (device === 'gamepad' && Number.isInteger(value) && value >= 0 && value <= 31))) {
    return { ok: false, error: 'invalid-binding', bindings: current };
  }
  if (value !== oldValue && group.includes(value)) return { ok: false, error: 'conflict', bindings: current };
  if (device === 'keyboard') current.keyboard[player][action] = value;
  else current.gamepad[action] = value;
  return { ok: true, bindings: current };
}

export function isActionPressed(keys, bindings, player, action) {
  const code = bindings?.keyboard?.[player]?.[action];
  return Boolean(code && keys.has(code.toLowerCase()));
}
