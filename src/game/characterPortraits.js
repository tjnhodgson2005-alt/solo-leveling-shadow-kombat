const portraitShapes = {
  goku: `
    <path d="M43 45 27 29l11 2-8-17 19 12 3-20 12 22 15-18-3 21 18-10-13 23" fill="{{hair}}"/>
    <path d="M43 39 35 25 49 31 53 13 62 31 75 20 71 39" fill="{{hair}}"/>
  `,
  vegeta: `
    <path d="M36 40 30 19l15 9 9-21 10 21 15-10-7 24-9 9-26-2z" fill="{{hair}}"/>
    <path d="M39 37 53 23l13 15-5 8-18 1z" fill="{{hair}}"/>
  `,
  gohan: `
    <path d="M37 42 27 27l15 4-7-20 18 15 3-22 12 25 17-17-5 23 16-8-15 24" fill="{{hair}}"/>
    <path d="m42 39 11-22 8 20 14-14-7 23-23 2z" fill="{{hair}}"/>
  `,
  piccolo: `
    <path d="M38 31 37 5l8 4 6 22M62 31l7-22 8-4-1 27" fill="{{skin}}" stroke="{{skin}}" stroke-width="6" stroke-linecap="round"/>
    <path d="M31 37q22-18 46 0v7H31z" fill="{{trim}}"/>
    <path d="M35 37q18 8 38 0" fill="none" stroke="#d9d2c2" stroke-width="3"/>
  `,
  frieza: `
    <path d="M39 39 26 21q-2-13 10-14l7 19M65 26l7-19q13 1 10 14L68 39" fill="{{trim}}"/>
    <path d="M37 33q18-18 36 0l-4 10H41z" fill="{{hair}}"/>
  `,
};

export function createCharacterPortrait(character) {
  const variant = character.combatProfile?.portrait;
  if (!variant || !portraitShapes[variant]) return null;

  const palette = character.combatProfile.palette;
  const shape = portraitShapes[variant]
    .replaceAll('{{hair}}', palette.hair)
    .replaceAll('{{skin}}', palette.skin)
    .replaceAll('{{trim}}', palette.trim);
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 132" role="img" aria-label="${character.name} local placeholder portrait">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop stop-color="${palette.aura}" stop-opacity=".38"/>
          <stop offset="1" stop-color="#16121d" stop-opacity=".1"/>
        </linearGradient>
        <linearGradient id="gi" x1="0" y1="0" x2="0" y2="1">
          <stop stop-color="${palette.outfit}"/>
          <stop offset="1" stop-color="${palette.underlayer}"/>
        </linearGradient>
      </defs>
      <path fill="#16121d" d="M0 0h108v132H0z"/>
      <path fill="url(#bg)" d="M0 0h108v132H0z"/>
      <circle cx="54" cy="61" r="39" fill="none" stroke="${palette.aura}" stroke-opacity=".22"/>
      <path d="M17 132q2-34 26-39h22q24 6 26 39z" fill="url(#gi)" stroke="${palette.trim}" stroke-opacity=".75" stroke-width="2"/>
      <path d="M39 77h30v20q-15 9-30 0z" fill="${palette.skin}"/>
      <path d="M32 53q0-25 22-25t22 25v13q-4 21-22 22T32 66z" fill="${palette.skin}" stroke="#201922" stroke-width="2"/>
      <path d="M31 55q11-8 23-5 12-4 23 5" fill="none" stroke="#30232a" stroke-width="2"/>
      <path d="M42 58h7m11 0h7" fill="none" stroke="#241d26" stroke-width="3" stroke-linecap="round"/>
      ${shape}
      <path d="M38 82q16 11 32 0" fill="none" stroke="${palette.trim}" stroke-width="3" stroke-linecap="round"/>
      <path d="M10 118h88" stroke="${palette.aura}" stroke-opacity=".42"/>
    </svg>`;

  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
