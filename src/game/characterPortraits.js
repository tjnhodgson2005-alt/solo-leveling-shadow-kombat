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

const placeholderHairShapes = {
  spiked: '<path d="M31 48 27 22l15 10 5-21 12 23 17-17-3 24z" fill="{{hair}}"/>',
  swept: '<path d="M31 47q0-25 19-27 16-5 29 10l-7 15-7-9q-14 12-34 11z" fill="{{hair}}"/>',
  crest: '<path d="M32 47q1-22 21-24 20 2 23 24l-11-8-12-16-9 18z" fill="{{hair}}"/>',
  curled: '<g fill="{{hair}}"><circle cx="39" cy="35" r="12"/><circle cx="53" cy="28" r="14"/><circle cx="68" cy="36" r="12"/></g>',
  horned: '<path d="M34 43 27 16q15 5 21 22M61 38q8-17 21-22l-7 29M35 46q3-22 19-23 17 1 20 23z" fill="{{hair}}"/>',
  hooded: '<path d="M30 70q-5-47 24-49 30 2 24 49l-9 4-3-30q-11-8-24 0l-3 30z" fill="{{hair}}"/>',
};

const escapeXml = (value) => String(value).replace(/[<>&"']/g, (character) => ({
  '<': '&lt;',
  '>': '&gt;',
  '&': '&amp;',
  '"': '&quot;',
  "'": '&apos;',
})[character]);

function createPlaceholderPortrait(character) {
  const profile = character.combatProfile;
  const palette = profile?.palette;
  if (!palette) return null;
  const hairStyle = profile.model?.hairStyle ?? 'swept';
  const hair = (placeholderHairShapes[hairStyle] ?? placeholderHairShapes.swept)
    .replaceAll('{{hair}}', palette.hair);
  const badge = profile.model?.silhouette ?? 'fighter';
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 132" role="img" aria-label="${escapeXml(character.name)} original procedural placeholder portrait; source details need review">
      <defs>
        <linearGradient id="placeholder-bg" x1="0" y1="0" x2="1" y2="1">
          <stop stop-color="${palette.aura}" stop-opacity=".42"/>
          <stop offset="1" stop-color="#16121d" stop-opacity=".12"/>
        </linearGradient>
        <linearGradient id="placeholder-outfit" x1="0" y1="0" x2="0" y2="1">
          <stop stop-color="${palette.outfit}"/>
          <stop offset="1" stop-color="${palette.underlayer}"/>
        </linearGradient>
      </defs>
      <path fill="#16121d" d="M0 0h108v132H0z"/>
      <path fill="url(#placeholder-bg)" d="M0 0h108v132H0z"/>
      <circle cx="54" cy="59" r="41" fill="none" stroke="${palette.aura}" stroke-opacity=".25"/>
      <path d="M16 132q4-35 27-40h22q23 5 27 40z" fill="url(#placeholder-outfit)" stroke="${palette.trim}" stroke-opacity=".8" stroke-width="2"/>
      <path d="M38 77h32v20q-16 8-32 0z" fill="${palette.skin}"/>
      <path d="M32 54q0-25 22-25t22 25v12q-4 21-22 22T32 66z" fill="${palette.skin}" stroke="#201922" stroke-width="2"/>
      <path d="M31 56q11-8 23-5 12-4 23 5" fill="none" stroke="#30232a" stroke-width="2"/>
      <path d="M42 59h7m11 0h7" fill="none" stroke="#241d26" stroke-width="3" stroke-linecap="round"/>
      ${hair}
      <path d="M38 82q16 11 32 0" fill="none" stroke="${palette.trim}" stroke-width="3" stroke-linecap="round"/>
      <path d="M10 118h88" stroke="${palette.aura}" stroke-opacity=".42"/>
      <title>${escapeXml(character.name)} · ${escapeXml(badge)} placeholder</title>
    </svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function createCharacterPortrait(character) {
  const variant = character.combatProfile?.portrait;
  if (!variant || !portraitShapes[variant]) return createPlaceholderPortrait(character);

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
