import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultBindings,
  normalizeBindings,
  updateBinding,
} from '../src/game/controlBindings.js';
import {
  createDefaultProgress,
  loadProgress,
  SAVE_KEY,
  saveProgress,
} from '../src/game/progressionSave.js';

class MemoryStorage {
  values = new Map();
  getItem(key) { return this.values.get(key) ?? null; }
  setItem(key, value) { this.values.set(key, String(value)); }
}

test('custom keyboard and gamepad bindings normalize, persist, and preserve existing progress', () => {
  const storage = new MemoryStorage();
  const progress = createDefaultProgress();
  progress.records.versusWins = 3;
  progress.settings.bindings.keyboard.p1.light = 'KeyQ';
  progress.settings.bindings.gamepad.light = 9;

  assert.equal(saveProgress(storage, progress).ok, true);
  const loaded = loadProgress(storage).progress;
  assert.equal(loaded.settings.bindings.keyboard.p1.light, 'KeyQ');
  assert.equal(loaded.settings.bindings.gamepad.light, 9);
  assert.equal(loaded.records.versusWins, 3);
});

test('invalid and conflicting saved bindings are repaired to safe unique defaults', () => {
  const defaults = createDefaultBindings();
  const normalized = normalizeBindings({
    keyboard: {
      p1: { ...defaults.keyboard.p1, light: 'KeyW' },
      p2: { ...defaults.keyboard.p2, light: 'KeyW' },
    },
    gamepad: { ...defaults.gamepad, light: -1, heavy: 0 },
  });
  assert.equal(normalized.keyboard.p1.light, 'KeyJ');
  assert.notEqual(normalized.keyboard.p2.light, normalized.keyboard.p1.up);
  assert.equal(normalized.gamepad.light, 0);
  assert.equal(normalized.gamepad.heavy, 2);
  const duplicatePad = normalizeBindings({
    gamepad: { ...defaults.gamepad, light: 1, block: 1, heavy: 0 },
  }).gamepad;
  assert.equal(new Set(Object.values(duplicatePad)).size, Object.keys(duplicatePad).length);
});

test('interactive rebinding rejects conflicts without changing the current binding', () => {
  const defaults = createDefaultBindings();
  const conflict = updateBinding(defaults, 'keyboard', 'p1', 'light', 'KeyW');
  assert.equal(conflict.ok, false);
  assert.equal(conflict.error, 'conflict');
  assert.equal(conflict.bindings.keyboard.p1.light, 'KeyJ');

  const changed = updateBinding(defaults, 'gamepad', null, 'light', 10);
  assert.equal(changed.ok, true);
  assert.equal(changed.bindings.gamepad.light, 10);
});

test('older saves without bindings receive defaults and retain their records', () => {
  const storage = new MemoryStorage();
  const progress = createDefaultProgress();
  delete progress.settings.bindings;
  progress.records.arcadeWins = 5;
  storage.setItem(SAVE_KEY, JSON.stringify(progress));
  const loaded = loadProgress(storage);
  assert.equal(loaded.progress.settings.bindings.keyboard.p1.light, 'KeyJ');
  assert.equal(loaded.progress.records.arcadeWins, 5);
});
