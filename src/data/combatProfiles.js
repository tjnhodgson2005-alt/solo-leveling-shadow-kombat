const archetypes = [
  {
    id: 'striker',
    label: 'Adaptive striker',
    signals: /brawler|striker|fighter|martial|punch|close.quarters|duelist/i,
    stats: { power: 78, speed: 71, defense: 70, range: 64 },
    silhouettes: ['athletic', 'compact', 'broad-shouldered'],
    lightRange: 2.05,
    heavyRange: 2.55,
    specialRange: 5.4,
    specialAnimation: 'beam',
    effect: 'beam',
  },
  {
    id: 'agile',
    label: 'Agile skirmisher',
    signals: /assassin|quick|speed|acrobat|sprinter|runner|winged|ninja|agile|aerial/i,
    stats: { power: 66, speed: 88, defense: 61, range: 68 },
    silhouettes: ['slender', 'athletic', 'lightweight'],
    lightRange: 2.15,
    heavyRange: 2.45,
    specialRange: 4.9,
    specialAnimation: 'slash',
    effect: 'slash',
  },
  {
    id: 'ranged',
    label: 'Ranged controller',
    signals: /mage|sorcer|esper|psychic|marksman|sniper|archer|gun|shooter|spell|pyrokinetic|alchemist|pilot/i,
    stats: { power: 68, speed: 68, defense: 63, range: 86 },
    silhouettes: ['tall', 'slender', 'robed'],
    lightRange: 1.95,
    heavyRange: 2.3,
    specialRange: 6.2,
    specialAnimation: 'point',
    effect: 'orb',
  },
  {
    id: 'guardian',
    label: 'Defensive guardian',
    signals: /guardian|defender|protector|armored|crusader|tank|knight|captain|sentinel/i,
    stats: { power: 72, speed: 58, defense: 88, range: 70 },
    silhouettes: ['towering', 'broad-shouldered', 'compact'],
    lightRange: 2.15,
    heavyRange: 2.7,
    specialRange: 5.5,
    specialAnimation: 'heavy',
    effect: 'ring',
  },
  {
    id: 'tactician',
    label: 'Tactical all-rounder',
    signals: /strategist|tactician|mastermind|analyst|commander|detective|scholar|scientist|planner/i,
    stats: { power: 67, speed: 74, defense: 72, range: 74 },
    silhouettes: ['slender', 'athletic', 'tall'],
    lightRange: 2.0,
    heavyRange: 2.4,
    specialRange: 5.8,
    specialAnimation: 'point',
    effect: 'orb-storm',
  },
];

const defaultArchetype = {
  id: 'all-rounder',
  label: 'Versatile combatant',
  stats: { power: 72, speed: 72, defense: 70, range: 70 },
  silhouettes: ['athletic', 'compact', 'tall'],
  lightRange: 2,
  heavyRange: 2.45,
  specialRange: 5.5,
  specialAnimation: 'beam',
  effect: 'beam',
};

const hairStyles = ['spiked', 'swept', 'crest', 'curled', 'horned', 'hooded'];
const accessories = ['scarf', 'shoulder-guards', 'cape', 'headband', 'sash', 'none'];
const skinTones = ['#efc6a6', '#d8a581', '#bc825f', '#f1d1b6', '#9e6e55', '#e4b597'];
const hairColors = ['#191821', '#302633', '#574437', '#c7b9a2', '#9a3550', '#242c3a'];

function hashString(value) {
  let hash = 2166136261;
  for (const character of value) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function vary(value, seed, spread = 4) {
  return Math.max(48, Math.min(94, value + (seed % (spread * 2 + 1)) - spread));
}

function mixColor(first, second, amount) {
  const parse = (value) => value.match(/[a-f\d]{2}/gi).map((part) => Number.parseInt(part, 16));
  const a = parse(first);
  const b = parse(second);
  return `#${a.map((channel, index) => Math.round(channel * (1 - amount) + b[index] * amount).toString(16).padStart(2, '0')).join('')}`;
}

export function createPlaceholderCombatProfile(universe, character) {
  const seed = hashString(character.id);
  const archetype = archetypes.find((entry) => entry.signals.test(`${character.style} ${character.signatureAbility}`)) ?? defaultArchetype;
  const stats = {
    power: vary(archetype.stats.power, seed),
    speed: vary(archetype.stats.speed, seed >>> 5),
    defense: vary(archetype.stats.defense, seed >>> 9),
    range: vary(archetype.stats.range, seed >>> 13),
  };
  const moves = {
    light: {
      name: `${character.name} Quick Strike`,
      description: `A fast ${archetype.label.toLowerCase()} opener. Original local gameplay placeholder.`,
      damage: 6 + Math.round(stats.power / 24),
      range: archetype.lightRange + (seed % 4) * 0.04,
      cooldown: 0.3 + (seed % 4) * 0.025,
      animation: 'punch',
    },
    heavy: {
      name: `${character.name} Power Break`,
      description: `A committed ${character.style.toLowerCase()} attack with longer recovery. Original local gameplay placeholder.`,
      damage: 9 + Math.round(stats.power / 15),
      range: archetype.heavyRange + ((seed >>> 4) % 5) * 0.05,
      cooldown: 0.62 + ((seed >>> 7) % 4) * 0.06,
      animation: 'heavy',
    },
    special: {
      name: `${character.name}: ${character.signatureAbility}`,
      description: `Local ability preview based on unverified roster text: ${character.signatureAbility}.`,
      damage: 14 + Math.round(stats.power / 10),
      range: archetype.specialRange + ((seed >>> 11) % 5) * 0.16,
      cooldown: 0.9 + ((seed >>> 15) % 4) * 0.07,
      specialCooldown: 3.8 + ((seed >>> 18) % 5) * 0.3,
      animation: archetype.specialAnimation,
      effect: archetype.effect,
      effectColor: character.accentColor,
      placeholder: true,
    },
    ultimate: {
      name: `${character.name} Arena Finale`,
      description: `Original cinematic placeholder for ${universe.name}; not a verified canonical technique.`,
      damage: 35 + Math.round(stats.power / 9),
      range: 9.5 + ((seed >>> 20) % 4) * 0.35,
      cooldown: 2,
      meterCost: 100,
      animation: 'ultimate',
      effect: (seed & 1) === 0 ? 'orb-storm' : archetype.effect,
      effectColor: character.accentColor,
      placeholder: true,
    },
  };

  return {
    id: character.id,
    displayStyle: character.style,
    archetype: archetype.label,
    description: character.description,
    referenceStatus: 'unverified-placeholder',
    portrait: 'placeholder',
    model: {
      silhouette: archetype.silhouettes[(seed >>> 2) % archetype.silhouettes.length],
      width: 0.86 + ((seed >>> 6) % 25) / 100,
      height: 0.9 + ((seed >>> 10) % 23) / 100,
      head: 0.88 + ((seed >>> 14) % 18) / 100,
      hairStyle: hairStyles[(seed >>> 17) % hairStyles.length],
      accessory: accessories[(seed >>> 21) % accessories.length],
      armor: archetype.id === 'guardian' || ((seed >>> 25) & 1) === 1,
      placeholder: true,
    },
    palette: {
      skin: skinTones[(seed >>> 3) % skinTones.length],
      hair: hairColors[(seed >>> 8) % hairColors.length],
      outfit: character.color,
      underlayer: mixColor(character.color, character.accentColor, 0.4),
      boots: mixColor(character.color, '#181521', 0.45),
      trim: character.accentColor,
      armor: mixColor(character.accentColor, '#e9dfd0', 0.3),
      aura: character.accentColor,
      sash: mixColor(character.accentColor, '#f3d27a', 0.2),
    },
    stats,
    animation: {
      bounce: 0.018 + ((seed >>> 4) % 7) * 0.007,
      walkRate: 0.82 + ((seed >>> 9) % 37) / 100,
      walkReach: 0.48 + ((seed >>> 13) % 26) / 100,
      punchLean: 0.14 + ((seed >>> 16) % 23) / 100,
      blockCrouch: 0.04 + ((seed >>> 19) % 12) / 100,
      jumpTuck: 0.25 + ((seed >>> 22) % 31) / 100,
      victory: ['raised-fist', 'crossed-arms', 'open-palm', 'cape-open', 'hovering-bow'][(seed >>> 26) % 5],
    },
    moves,
    transformation: null,
    placeholder: true,
  };
}
