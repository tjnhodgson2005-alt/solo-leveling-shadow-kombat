import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ARENAS, createArenaEnvironment } from '../src/game/arenas.js';
import { createLocalAudio } from '../src/game/localAudio.js';
import { ARENA_ID_OPTIONS, createDefaultProgress, loadProgress, SAVE_KEY, saveProgress } from '../src/game/progressionSave.js';

test('arena choices match saved options and replace their scene groups cleanly', () => {
  assert.deepEqual(ARENAS.map((arena) => arena.id), ARENA_ID_OPTIONS);
  assert.equal(new Set(ARENAS.map((arena) => arena.id)).size, 3);
  assert.equal(new Set(ARENAS.map((arena) => arena.style)).size, 3);

  const scene = new THREE.Scene();
  for (const arena of ARENAS) {
    const environment = createArenaEnvironment(scene, arena.id);
    assert.equal(environment.id, arena.id);
    assert.ok(environment.group.children.length >= 10, `${arena.name} should contain local stage geometry`);
    assert.equal(scene.children.length, 1);
    assert.equal(scene.background.getHex(), arena.background);
    environment.dispose();
    assert.equal(scene.children.length, 0);
  }

  const fallback = createArenaEnvironment(scene, 'missing-arena');
  assert.equal(fallback.id, ARENAS[0].id);
  fallback.dispose();
});

test('arena and audio settings survive local save normalization', () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  const progress = createDefaultProgress();
  progress.settings.arenaId = 'crystal-orbit';
  progress.settings.musicVolume = 0.37;
  progress.settings.effectsVolume = 0.81;
  progress.settings.musicMuted = true;
  progress.settings.effectsMuted = false;
  progress.settings.quality = 'performance';
  assert.equal(saveProgress(storage, progress).ok, true);
  const loaded = loadProgress(storage).progress;
  assert.equal(loaded.settings.arenaId, 'crystal-orbit');
  assert.equal(loaded.settings.musicVolume, 0.37);
  assert.equal(loaded.settings.effectsVolume, 0.81);
  assert.equal(loaded.settings.musicMuted, true);
  assert.equal(loaded.settings.effectsMuted, false);
  assert.equal(loaded.settings.quality, 'performance');
});

test('invalid arena and render settings are bounded and repaired', () => {
  const values = new Map([[SAVE_KEY, JSON.stringify({
    version: 1,
    settings: {
      arenaId: 'remote-stage',
      quality: 'ultra',
      musicVolume: 4,
      effectsVolume: -2,
      musicMuted: 'yes',
    },
  })]]);
  const storage = { getItem: (key) => values.get(key) ?? null };
  const { progress, warning } = loadProgress(storage);
  assert.equal(warning, 'repaired');
  assert.equal(progress.settings.arenaId, 'rift-dojo');
  assert.equal(progress.settings.quality, 'balanced');
  assert.equal(progress.settings.musicVolume, 1);
  assert.equal(progress.settings.effectsVolume, 0);
  assert.equal(progress.settings.musicMuted, false);
});

class FakeParam {
  value = 0;
  setValueAtTime(value) { this.value = value; }
  setTargetAtTime(value) { this.value = value; }
  exponentialRampToValueAtTime(value) { this.value = value; }
}

class FakeNode {
  frequency = new FakeParam();
  gain = new FakeParam();
  type = 'sine';
  onended = null;
  connected = false;
  connect() { this.connected = true; return this; }
  disconnect() { this.connected = false; }
  start() {}
  stop() {}
}

class FakeAudioContext {
  static instances = [];
  state = 'suspended';
  currentTime = 0;
  destination = {};
  nodes = [];
  constructor() { FakeAudioContext.instances.push(this); }
  createGain() { const node = new FakeNode(); this.nodes.push(node); return node; }
  createOscillator() { const node = new FakeNode(); this.nodes.push(node); return node; }
  async resume() { this.state = 'running'; }
  async close() { this.state = 'closed'; }
}

test('local synthesized music and effects expose independent mute and volume controls', async () => {
  const previousWindow = globalThis.window;
  const statuses = [];
  globalThis.window = {
    AudioContext: FakeAudioContext,
    setInterval,
    clearInterval,
  };
  try {
    const progress = createDefaultProgress();
    const audio = createLocalAudio(progress.settings, (status) => statuses.push(status));
    assert.equal(await audio.unlock(), true);
    const context = FakeAudioContext.instances.at(-1);
    assert.equal(context.state, 'running');
    const initialNodeCount = context.nodes.length;
    audio.playEffect('ultimate');
    assert.ok(context.nodes.length > initialNodeCount);
    audio.setSettings({ ...progress.settings, musicMuted: true, effectsMuted: true });
    const mutedMusicBus = context.nodes.find((node) => node.gain?.value === 0);
    assert.ok(mutedMusicBus);
    const afterMuteCount = context.nodes.length;
    audio.playEffect('light');
    assert.equal(context.nodes.length, afterMuteCount);
    audio.setSettings({ ...progress.settings, musicVolume: 0.35, effectsVolume: 0.7 });
    audio.playEffect('special');
    assert.ok(context.nodes.length > afterMuteCount);
    assert.ok(statuses.some((status) => status.includes('synth')));
    audio.destroy();
    assert.equal(context.state, 'closed');
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }
});

test('audio remains optional when a browser has no Web Audio API', async () => {
  const previousWindow = globalThis.window;
  let status = '';
  globalThis.window = {};
  try {
    const audio = createLocalAudio(createDefaultProgress().settings, (nextStatus) => { status = nextStatus; });
    assert.equal(await audio.unlock(), false);
    assert.match(status, /remains playable/);
    audio.playEffect('heavy');
    audio.destroy();
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }
});
