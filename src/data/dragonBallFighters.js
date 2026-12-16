const fighter = (id, data) => Object.freeze({ id, ...data });

export const dragonBallFighters = Object.freeze({
  'dragon-ball-son-goku': fighter('dragon-ball-son-goku', {
    archetype: 'Saiyan striker',
    description: 'A joyful martial artist who adapts quickly, powers up under pressure, and fights to protect his friends.',
    portrait: 'goku',
    model: { silhouette: 'athletic', height: 1.02, width: 1.02, head: 0.96, armor: false },
    palette: {
      skin: '#e9b99a', hair: '#171a24', outfit: '#f08027', underlayer: '#244fbd',
      boots: '#183987', trim: '#f3c943', armor: '#f08027', aura: '#3a89ff',
    },
    animation: { bounce: 0.065, walkRate: 1.12, walkReach: 0.72, punchLean: 0.22, blockCrouch: 0.1, jumpTuck: 0.42, victory: 'raised-fist' },
    moves: {
      light: { name: 'Meteor Rush', description: 'A quick chain of ki-backed punches.', damage: 8, range: 2.0, cooldown: 0.32, animation: 'punch' },
      heavy: { name: 'Meteor Smash', description: 'A forward-driving rising strike.', damage: 14, range: 2.55, cooldown: 0.72, animation: 'heavy' },
      special: { name: 'Kamehameha', description: 'A charged blue wave fired from both hands.', damage: 22, range: 5.5, cooldown: 0.95, specialCooldown: 4.1, animation: 'beam', effect: 'beam', effectColor: '#4b9dff' },
      ultimate: { name: 'Dragon Fist', description: 'A cinematic golden dragon rush that crashes through the opponent.', damage: 42, range: 10, cooldown: 2.1, meterCost: 100, animation: 'ultimate', effect: 'dragon', effectColor: '#ffd45a' },
    },
    transformation: { name: 'Super Saiyan', duration: 12, cooldown: 18, damageBoost: 1.28, speedBoost: 1.1, hairColor: '#ffd64a', auraColor: '#ffbd35' },
  }),
  'dragon-ball-vegeta': fighter('dragon-ball-vegeta', {
    archetype: 'Armored Saiyan rival',
    description: 'A compact, proud prince who turns disciplined footwork and explosive ki into relentless pressure.',
    portrait: 'vegeta',
    model: { silhouette: 'compact', height: 0.94, width: 1.1, head: 0.9, armor: true },
    palette: {
      skin: '#dfad8e', hair: '#141720', outfit: '#214d9a', underlayer: '#e6e4df',
      boots: '#eee9df', trim: '#e7c65f', armor: '#ece8db', aura: '#64a6ff',
    },
    animation: { bounce: 0.025, walkRate: 0.94, walkReach: 0.6, punchLean: 0.3, blockCrouch: 0.08, jumpTuck: 0.34, victory: 'crossed-arms' },
    moves: {
      light: { name: 'Royal Elbow', description: 'A sharp close-range elbow counter.', damage: 8, range: 1.95, cooldown: 0.31, animation: 'punch' },
      heavy: { name: 'Final Impact', description: 'A compact armored shoulder charge.', damage: 15, range: 2.45, cooldown: 0.74, animation: 'heavy' },
      special: { name: 'Galick Gun', description: 'A violet two-handed ki blast.', damage: 21, range: 5.6, cooldown: 1, specialCooldown: 4.2, animation: 'beam', effect: 'beam', effectColor: '#b56bff' },
      ultimate: { name: 'Final Flash', description: 'A full-screen golden beam released after a dramatic charge.', damage: 43, range: 10, cooldown: 2.1, meterCost: 100, animation: 'ultimate', effect: 'beam', effectColor: '#ffe35b' },
    },
    transformation: { name: 'Super Saiyan', duration: 12, cooldown: 18, damageBoost: 1.27, speedBoost: 1.08, hairColor: '#ffdb53', auraColor: '#ffd23f' },
  }),
  'dragon-ball-son-gohan': fighter('dragon-ball-son-gohan', {
    archetype: 'Awakened defender',
    description: 'A thoughtful scholar with hidden power, strongest when stepping forward to defend others.',
    portrait: 'gohan',
    model: { silhouette: 'tall-athletic', height: 1.02, width: 0.97, head: 0.95, armor: false },
    palette: {
      skin: '#e9b99a', hair: '#171922', outfit: '#6b4aa8', underlayer: '#26233a',
      boots: '#34244d', trim: '#e5d4f5', armor: '#6b4aa8', aura: '#ad76ff',
    },
    animation: { bounce: 0.04, walkRate: 0.98, walkReach: 0.66, punchLean: 0.28, blockCrouch: 0.13, jumpTuck: 0.38, victory: 'open-palm' },
    moves: {
      light: { name: 'Potential Burst', description: 'A fast palm-and-fist combination.', damage: 8, range: 2.0, cooldown: 0.33, animation: 'punch' },
      heavy: { name: 'Rising Masenko', description: 'A rising strike that opens space for a follow-up.', damage: 14, range: 2.5, cooldown: 0.76, animation: 'heavy' },
      special: { name: 'Masenko', description: 'A focused golden energy wave launched overhead.', damage: 20, range: 5.45, cooldown: 1.02, specialCooldown: 4.3, animation: 'beam', effect: 'beam', effectColor: '#ffd34f' },
      ultimate: { name: 'Father-Son Kamehameha', description: 'A cinematic blue-gold beam released in a burst of resolve.', damage: 44, range: 10, cooldown: 2.2, meterCost: 100, animation: 'ultimate', effect: 'beam', effectColor: '#f3d36b' },
    },
    transformation: { name: 'Beast Awakening', duration: 11, cooldown: 18, damageBoost: 1.32, speedBoost: 1.08, hairColor: '#e9e7f3', auraColor: '#c5b7ff', eyeColor: '#d94a52' },
  }),
  'dragon-ball-piccolo': fighter('dragon-ball-piccolo', {
    archetype: 'Namekian tactician',
    description: 'A tall, patient guardian who controls the pace with reach, technique, and precise ki attacks.',
    portrait: 'piccolo',
    model: { silhouette: 'towering', height: 1.12, width: 1.02, head: 0.94, armor: false },
    palette: {
      skin: '#62a56c', hair: '#264e3b', outfit: '#5a3693', underlayer: '#65a66d',
      boots: '#493079', trim: '#e7d9c1', armor: '#f0e8d8', aura: '#79e383',
      muscle: '#d77d9c',
    },
    animation: { bounce: 0.018, walkRate: 0.82, walkReach: 0.5, punchLean: 0.2, blockCrouch: 0.05, jumpTuck: 0.28, victory: 'cape-open' },
    moves: {
      light: { name: 'Demon Hand Combo', description: 'A measured sequence of long-reaching strikes.', damage: 8, range: 2.15, cooldown: 0.36, animation: 'punch' },
      heavy: { name: 'Namekian Hammer', description: 'A broad, grounded blow backed by giant strength.', damage: 15, range: 2.65, cooldown: 0.8, animation: 'heavy' },
      special: { name: 'Special Beam Cannon', description: 'A narrow, piercing spiral beam.', damage: 23, range: 5.9, cooldown: 1.05, specialCooldown: 4.5, animation: 'beam', effect: 'spiral', effectColor: '#f3dd55' },
      ultimate: { name: 'Hellzone Grenade', description: 'A cinematic ring of homing ki orbs converges on the target.', damage: 41, range: 9.5, cooldown: 2.25, meterCost: 100, animation: 'ultimate', effect: 'orb-storm', effectColor: '#a0ff78' },
    },
    transformation: { name: 'Orange Piccolo', duration: 12, cooldown: 19, damageBoost: 1.3, speedBoost: 1.07, skinColor: '#e98342', auraColor: '#ff994e' },
  }),
  'dragon-ball-frieza': fighter('dragon-ball-frieza', {
    archetype: 'Galactic precision fighter',
    description: 'A poised galactic tyrant who stays mobile, controls distance, and punishes openings with precision.',
    portrait: 'frieza',
    model: { silhouette: 'slender-alien', height: 0.88, width: 0.83, head: 1.05, armor: false },
    palette: {
      skin: '#e8e7f1', hair: '#e8e7f1', outfit: '#f0eef5', underlayer: '#e7e5ef',
      boots: '#e5e3ed', trim: '#6c5e9e', armor: '#f2eff8', aura: '#c69aff',
      plate: '#7863ae',
    },
    animation: { bounce: 0.035, walkRate: 1.06, walkReach: 0.64, punchLean: 0.16, blockCrouch: 0.03, jumpTuck: 0.48, victory: 'hovering-bow' },
    moves: {
      light: { name: 'Tail Whip', description: 'A fast sweeping tail strike from an unexpected angle.', damage: 8, range: 2.1, cooldown: 0.33, animation: 'tail' },
      heavy: { name: 'Death Slicer', description: 'A sharp, arcing energy-blade swing.', damage: 14, range: 2.5, cooldown: 0.74, animation: 'heavy' },
      special: { name: 'Death Beam', description: 'A pinpoint crimson beam fired from one fingertip.', damage: 21, range: 5.6, cooldown: 0.98, specialCooldown: 4.2, animation: 'point', effect: 'beam', effectColor: '#ff4058' },
      ultimate: { name: 'Death Ball', description: 'A cinematic sphere of destructive energy descends over the arena.', damage: 45, range: 10, cooldown: 2.2, meterCost: 100, animation: 'ultimate', effect: 'orb', effectColor: '#f24cff' },
    },
    transformation: { name: 'Golden Frieza', duration: 11, cooldown: 18, damageBoost: 1.3, speedBoost: 1.12, skinColor: '#ffd746', hairColor: '#ffe66a', auraColor: '#ffd84d' },
  }),
});
