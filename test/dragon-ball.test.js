import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { animeUniverses, totalCharacterSlots } from '../src/data/animeRoster.js';
import { dragonBallFighters } from '../src/data/dragonBallFighters.js';
import { createCharacterPortrait } from '../src/game/characterPortraits.js';
import { createFighterVisual } from '../src/game/proceduralFighter.js';

const dragonBall = animeUniverses.find((universe) => universe.id === 'dragon-ball');
const expectedNames = ['Son Goku', 'Vegeta', 'Son Gohan', 'Piccolo', 'Frieza'];

test('the complete 56-universe roster stays intact', () => {
  assert.equal(animeUniverses.length, 56);
  assert.equal(totalCharacterSlots, 280);
  assert.ok(animeUniverses.every((universe) => universe.characters.length === 5));
  const characterIds = animeUniverses.flatMap((universe) => universe.characters.map((character) => character.id));
  const characters = animeUniverses.flatMap((universe) => universe.characters);
  assert.equal(new Set(characterIds).size, 280);
  assert.ok(animeUniverses.every((universe) => (
    new Set(universe.characters.map((character) => character.name)).size === 5
    && universe.characters.every((character) => character.id.startsWith(`${universe.id}-`))
  )));
  assert.ok(characters.every((character) => character.combatProfile?.id === character.id));
  assert.ok(characters.every((character) => character.combatProfile?.referenceStatus));
  assert.ok(characters.every((character) => (
    character.combatProfile.stats.power > 0
    && character.combatProfile.stats.speed > 0
    && character.combatProfile.stats.defense > 0
    && character.combatProfile.stats.range > 0
  )));
  for (const type of ['light', 'heavy', 'special', 'ultimate']) {
    assert.ok(characters.every((character) => character.combatProfile.moves[type]?.name));
    assert.equal(new Set(characters.map((character) => character.combatProfile.moves[type].name)).size, 280);
  }
  assert.ok(characters.every((character) => createCharacterPortrait(character)?.startsWith('data:image/svg+xml,')));
});

test('Dragon Ball contains five distinct, correctly linked fighter profiles', () => {
  assert.ok(dragonBall);
  assert.deepEqual(dragonBall.characters.map((character) => character.name), expectedNames);
  assert.equal(Object.keys(dragonBallFighters).length, 5);

  const silhouettes = new Set();
  const outfitColors = new Set();
  const moveNames = new Set();
  const runRates = new Set();
  for (const character of dragonBall.characters) {
    const profile = character.combatProfile;
    assert.ok(profile, `${character.name} should have a combat profile`);
    assert.equal(profile.id, character.id);
    assert.ok(profile.description.length > 30);
    assert.deepEqual(Object.keys(profile.moves).sort(), ['heavy', 'light', 'special', 'ultimate']);
    assert.ok(profile.transformation.name);
    assert.ok(profile.model.silhouette);
    assert.equal(profile.model.placeholder, true);
    assert.ok(profile.animation.runRate > 1);
    assert.ok(profile.animation.runReach > 1);
    silhouettes.add(profile.model.silhouette);
    outfitColors.add(profile.palette.outfit);
    runRates.add(profile.animation.runRate);
    for (const move of Object.values(profile.moves)) {
      assert.ok(move.name);
      assert.ok(move.description.length > 12);
      assert.ok(move.damage > 0);
      assert.ok(move.range > 0);
      moveNames.add(move.name);
    }
    assert.match(createCharacterPortrait(character), /^data:image\/svg\+xml,/);
  }
  assert.equal(silhouettes.size, 5);
  assert.equal(outfitColors.size, 5);
  assert.equal(moveNames.size, 20);
  assert.equal(runRates.size, 5);
});

test('all five procedural rigs can pose, transform, and clean up', () => {
  for (const character of dragonBall.characters) {
    const root = new THREE.Group();
    const visual = createFighterVisual(root, { profile: character.combatProfile });
    let meshCount = 0;
    let specularMeshCount = 0;
    visual.modelRoot.traverse((node) => {
      if (!node.isMesh) return;
      meshCount += 1;
      if (node.material?.type === 'MeshPhongMaterial') specularMeshCount += 1;
    });
    assert.ok(meshCount >= 18, `${character.name} should have an articulated model`);
    assert.ok(specularMeshCount > 0, `${character.name} should have locally shaded armor or detail materials`);

    for (const pose of [
      { time: 0.2 },
      { time: 0.8, walking: true },
      { time: 0.95, walking: true, running: true },
      { time: 1.2, blocking: true },
      { time: 1.5, action: 'punch', actionProgress: 0.5 },
      { time: 1.8, action: 'heavy', actionProgress: 0.4 },
      { time: 1.95, action: 'hit', actionProgress: 0.5, hit: true },
      { time: 2.1, action: 'beam', actionProgress: 0.45 },
      { time: 2.4, action: 'ultimate', actionProgress: 0.6, transformed: true },
      { time: 2.55, action: 'tail', actionProgress: 0.4 },
      { time: 2.65, action: 'point', actionProgress: 0.55 },
      { time: 2.75, action: 'dodge', actionProgress: 0.35 },
      { time: 2.85, jumpHeight: 1.1 },
      { time: 3, victory: true },
    ]) {
      assert.doesNotThrow(() => visual.updatePose(pose), `${character.name} should support every animation state`);
    }

    assert.doesNotThrow(() => visual.setTransformation(true));
    assert.doesNotThrow(() => visual.setTransformation(false));
    visual.dispose();
    assert.equal(root.children.length, 0);
  }
});

test('Dragon Ball material refinements stay scoped to the five reference fighters', () => {
  const otherUniverse = animeUniverses.find((universe) => universe.id !== dragonBall.id);
  const root = new THREE.Group();
  const visual = createFighterVisual(root, { profile: otherUniverse.characters[0].combatProfile });
  let phongCount = 0;
  visual.modelRoot.traverse((node) => {
    if (node.isMesh && node.material?.type === 'MeshPhongMaterial') phongCount += 1;
  });
  assert.equal(phongCount, 0);
  visual.dispose();
});
