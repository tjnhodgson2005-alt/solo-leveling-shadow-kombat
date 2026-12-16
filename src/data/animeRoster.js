import { animeUniversesOne } from './animeUniversesOne.js';
import { animeUniversesTwo } from './animeUniversesTwo.js';
import { dragonBallFighters } from './dragonBallFighters.js';
import { createPlaceholderCombatProfile } from './combatProfiles.js';

const hueOffsets = [0, 14, -14, 27, -27];
const wordsIn = (value) => value.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
const slug = (value) => wordsIn(value).join('-');

function toHexColor(value) {
  const channels = value.match(/[a-f\d]{2}/gi);
  return channels ? channels.map((part) => Number.parseInt(part, 16) / 255) : [0.5, 0.5, 0.5];
}

function fromHsl(h, s, l) {
  const hueToRgb = (p, q, t) => {
    let hue = t;
    if (hue < 0) hue += 1;
    if (hue > 1) hue -= 1;
    if (hue < 1 / 6) return p + (q - p) * 6 * hue;
    if (hue < 1 / 2) return q;
    if (hue < 2 / 3) return p + (q - p) * (2 / 3 - hue) * 6;
    return p;
  };

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const rgb = s === 0 ? [l, l, l] : [
    hueToRgb(p, q, h + 1 / 3),
    hueToRgb(p, q, h),
    hueToRgb(p, q, h - 1 / 3),
  ];
  return `#${rgb.map((channel) => Math.round(channel * 255).toString(16).padStart(2, '0')).join('')}`;
}

function shiftHue(hex, offset) {
  const [r, g, b] = toHexColor(hex);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let hue = 0;
  const lightness = (max + min) / 2;
  const saturation = delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));

  if (delta !== 0) {
    if (max === r) hue = ((g - b) / delta) % 6;
    else if (max === g) hue = (b - r) / delta + 2;
    else hue = (r - g) / delta + 4;
    hue /= 6;
  }

  return fromHsl((hue + offset / 360 + 1) % 1, saturation, lightness);
}

function makeMark(name) {
  const initials = wordsIn(name).filter((word) => word.length > 2).slice(0, 2).map((word) => word[0]);
  return initials.join('').toUpperCase() || name.slice(0, 2).toUpperCase();
}

function normalizeUniverse(seed, order) {
  const characters = seed.characters.map(([name, style, description, signatureAbility], slot) => {
    const id = `${seed.id}-${slug(name)}`;
    const character = {
      id,
      slot: slot + 1,
      name,
      style,
      description,
      signatureAbility,
      color: shiftHue(seed.accent, hueOffsets[slot]),
      accentColor: shiftHue(seed.accent, hueOffsets[slot] + 28),
    };
    const combatProfile = dragonBallFighters[id] ?? createPlaceholderCombatProfile(seed, character);
    return {
      ...character,
      style: combatProfile.displayStyle ?? combatProfile.archetype ?? style,
      description: combatProfile.description ?? description,
      color: combatProfile.palette?.outfit ?? character.color,
      accentColor: combatProfile.palette?.aura ?? character.accentColor,
      combatProfile,
    };
  });

  return {
    id: seed.id,
    order,
    name: seed.name,
    genre: seed.genre,
    description: seed.blurb,
    accentColor: seed.accent,
    mark: makeMark(seed.name),
    characters,
  };
}

export const animeUniverses = [...animeUniversesOne, ...animeUniversesTwo].map(normalizeUniverse);
export const totalCharacterSlots = animeUniverses.reduce((total, universe) => total + universe.characters.length, 0);

const characterIds = animeUniverses.flatMap((universe) => universe.characters.map((character) => character.id));
if (animeUniverses.length !== 56 || animeUniverses.some((universe) => universe.characters.length !== 5) || totalCharacterSlots !== 280) {
  throw new Error('The anime roster must contain exactly 56 universes and five character slots per universe.');
}
if (new Set(characterIds).size !== characterIds.length) {
  throw new Error('The anime roster contains duplicate character IDs.');
}
if (animeUniverses.some((universe) => universe.characters.some((character) => (
  !character.id.startsWith(`${universe.id}-`)
  || !character.combatProfile
  || character.combatProfile.id !== character.id
  || !character.combatProfile.moves?.light
  || !character.combatProfile.moves?.heavy
  || !character.combatProfile.moves?.special
  || !character.combatProfile.moves?.ultimate
)))) {
  throw new Error('Every fighter must have a unique universe association and a complete local combat profile.');
}

export function getAnimeUniverse(id) {
  return animeUniverses.find((universe) => universe.id === id) ?? null;
}
