import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateDamage, chooseCpuAction, CPU_DIFFICULTIES, getCpuDifficulty, separateFighters } from '../src/game/combatRules.js';

test('fighter stats and blocking change the actual damage result', () => {
  const baseline = calculateDamage({ baseDamage: 18, power: 75, defense: 75 });
  const strong = calculateDamage({ baseDamage: 18, power: 90, defense: 65 });
  const guarded = calculateDamage({ baseDamage: 18, power: 75, defense: 75, blocked: true });
  assert.ok(strong > baseline);
  assert.ok(guarded < baseline);
  assert.ok(guarded >= 1);
});

test('CPU difficulty changes reaction speed and tactical choices', () => {
  assert.deepEqual(Object.keys(CPU_DIFFICULTIES), ['easy', 'normal', 'hard', 'expert']);
  const levels = Object.values(CPU_DIFFICULTIES);
  for (let index = 1; index < levels.length; index += 1) {
    assert.ok(levels[index].thinkInterval < levels[index - 1].thinkInterval);
    assert.ok(levels[index].approachSpeed > levels[index - 1].approachSpeed);
    assert.ok(levels[index].attackChance > levels[index - 1].attackChance);
    assert.ok(levels[index].specialChance > levels[index - 1].specialChance);
    assert.ok(levels[index].dodgeChance > levels[index - 1].dodgeChance);
  }
  const situation = {
    distance: 4,
    lightRange: 2,
    heavyRange: 2.5,
    specialRange: 6,
    ultimateRange: 10,
    specialReady: true,
    random: 0.3,
  };
  assert.equal(chooseCpuAction({ ...situation, difficulty: 'easy' }), 'approach');
  assert.equal(chooseCpuAction({ ...situation, difficulty: 'normal' }), 'special');
  assert.equal(chooseCpuAction({ ...situation, difficulty: 'hard' }), 'special');
  assert.equal(chooseCpuAction({ ...situation, difficulty: 'expert' }), 'special');
  assert.equal(chooseCpuAction({ ...situation, distance: 1.4, difficulty: 'easy', random: 0.5 }), 'hold');
  assert.equal(chooseCpuAction({ ...situation, distance: 1.4, difficulty: 'normal', random: 0.5 }), 'light');
  assert.equal(chooseCpuAction({ ...situation, difficulty: 'easy', distance: 1.4, threatened: true, random: 0.1 }), 'block');
  assert.equal(chooseCpuAction({ ...situation, difficulty: 'hard', distance: 1.4, threatened: true, random: 0.1 }), 'dodge');
  assert.equal(chooseCpuAction({ ...situation, difficulty: 'expert', distance: 1.4, threatened: true, random: 0.1 }), 'dodge');
});

test('fighter collision resolution separates overlapping positions symmetrically', () => {
  const result = separateFighters({ x: 0, z: 0 }, { x: 0, z: 0 }, 1.2);
  assert.ok(Math.abs(result.first.x + 0.6) < 1e-9);
  assert.ok(Math.abs(result.second.x - 0.6) < 1e-9);
  assert.ok(Math.abs(result.second.x - result.first.x) >= 1.2);
});
