export const CPU_DIFFICULTIES = Object.freeze({
  easy: Object.freeze({ label: 'Easy', thinkInterval: 0.52, preferredRange: 1.9, approachSpeed: 0.62, attackChance: 0.34, dodgeChance: 0.02, blockChance: 0.12, specialChance: 0.14, heavyChance: 0.18, ultimateChance: 0.35 }),
  normal: Object.freeze({ label: 'Normal', thinkInterval: 0.34, preferredRange: 2.15, approachSpeed: 0.72, attackChance: 0.68, dodgeChance: 0.12, blockChance: 0.28, specialChance: 0.34, heavyChance: 0.32, ultimateChance: 0.62 }),
  hard: Object.freeze({ label: 'Hard', thinkInterval: 0.2, preferredRange: 2.45, approachSpeed: 0.82, attackChance: 0.88, dodgeChance: 0.28, blockChance: 0.44, specialChance: 0.62, heavyChance: 0.5, ultimateChance: 0.82 }),
  expert: Object.freeze({ label: 'Expert', thinkInterval: 0.12, preferredRange: 2.7, approachSpeed: 0.9, attackChance: 0.96, dodgeChance: 0.4, blockChance: 0.56, specialChance: 0.88, heavyChance: 0.68, ultimateChance: 0.98 }),
});

export function getCpuDifficulty(difficulty = 'normal') {
  return CPU_DIFFICULTIES[difficulty] ?? CPU_DIFFICULTIES.normal;
}

export function calculateDamage({
  baseDamage,
  power = 75,
  defense = 75,
  blocked = false,
  blockMultiplier = 0.18,
}) {
  const powerScale = 0.75 + power / 400;
  const defenseScale = 1.15 - defense / 500;
  const unblockedDamage = Math.max(1, Math.round(baseDamage * powerScale * defenseScale));
  return blocked
    ? Math.max(1, Math.round(unblockedDamage * blockMultiplier))
    : unblockedDamage;
}

export function chooseCpuAction({
  difficulty = 'normal',
  distance,
  lightRange,
  heavyRange,
  specialRange,
  ultimateRange,
  meter = 0,
  meterCost = 100,
  specialReady = false,
  threatened = false,
  random = 0.5,
}) {
  const tuning = getCpuDifficulty(difficulty);

  if (threatened && distance <= Math.max(3, heavyRange * 1.2)) {
    if (random < tuning.dodgeChance) return 'dodge';
    if (random < tuning.dodgeChance + tuning.blockChance) return 'block';
  }
  if (meter >= meterCost && distance <= ultimateRange && random < tuning.ultimateChance) return 'ultimate';
  if (specialReady && distance <= specialRange && random < tuning.specialChance) return 'special';
  if (distance <= heavyRange && random < tuning.heavyChance) return 'heavy';
  if (distance <= lightRange && random < tuning.attackChance) return 'light';
  if (distance <= lightRange) return 'hold';
  if (distance > tuning.preferredRange) return 'approach';
  return 'hold';
}

export function separateFighters(first, second, minDistance = 0.8) {
  const dx = second.x - first.x;
  const dz = second.z - first.z;
  const distance = Math.hypot(dx, dz);
  if (distance >= minDistance) return { first: { ...first }, second: { ...second } };

  const safeDistance = Math.max(distance, 0.001);
  const push = (minDistance - distance) / 2;
  const nx = distance < 0.001 ? 1 : dx / safeDistance;
  const nz = distance < 0.001 ? 0 : dz / safeDistance;
  return {
    first: { x: first.x - nx * push, z: first.z - nz * push },
    second: { x: second.x + nx * push, z: second.z + nz * push },
  };
}
