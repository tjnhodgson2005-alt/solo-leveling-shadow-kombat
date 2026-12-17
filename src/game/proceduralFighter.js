import * as THREE from 'three';

const sharedGeometries = new Map();
const sphereGeometry = new THREE.SphereGeometry(1, 14, 10);
const material = (color, options = {}) => {
  const { roughness = 0.72, metalness = 0, specular, ...surfaceOptions } = options;
  if (metalness > 0 || roughness < 0.5) {
    return new THREE.MeshPhongMaterial({
      color,
      shininess: metalness > 0 ? 18 + metalness * 110 : 8 + (1 - roughness) * 44,
      specular: specular ?? (metalness > 0 ? '#777582' : '#45414a'),
      ...surfaceOptions,
    });
  }
  return new THREE.MeshLambertMaterial({ color, ...surfaceOptions });
};

function getCapsule(radius, length) {
  const key = `capsule-${radius}-${length}`;
  if (!sharedGeometries.has(key)) {
    sharedGeometries.set(key, new THREE.CapsuleGeometry(radius, length, 4, 8));
  }
  return sharedGeometries.get(key);
}

function getBox() {
  if (!sharedGeometries.has('box')) sharedGeometries.set('box', new THREE.BoxGeometry(1, 1, 1));
  return sharedGeometries.get('box');
}

function getCone(radius, height) {
  const key = `cone-${radius}-${height}`;
  if (!sharedGeometries.has(key)) {
    sharedGeometries.set(key, new THREE.ConeGeometry(radius, height, 7, 1));
  }
  return sharedGeometries.get(key);
}

function getTorus(radius, tube, radialSegments = 6, tubularSegments = 18) {
  const key = `torus-${radius}-${tube}-${radialSegments}-${tubularSegments}`;
  if (!sharedGeometries.has(key)) {
    sharedGeometries.set(key, new THREE.TorusGeometry(radius, tube, radialSegments, tubularSegments));
  }
  return sharedGeometries.get(key);
}

function addMesh(parent, geometry, mat, position, scale = [1, 1, 1], rotation = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.rotation.set(...rotation);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  parent.add(mesh);
  return mesh;
}

function addSphere(parent, mat, position, scale) {
  return addMesh(parent, sphereGeometry, mat, position, scale);
}

function addBand(parent, mat, position, radius = 0.16, scale = 1) {
  return addMesh(parent, getTorus(radius, 0.032, 5, 16), mat, position, [scale, scale, scale], [Math.PI / 2, 0, 0]);
}

function makeHairSpikes(parent, hairMat, style) {
  const spike = (position, rotation, scale = [1, 1, 1]) =>
    addMesh(parent, getCone(0.18, 0.52), hairMat, position, scale, rotation);

  if (style === 'vegeta') {
    addSphere(parent, hairMat, [0, 0.2, -0.015], [0.34, 0.23, 0.31]);
    for (const [x, z, lean] of [[-0.22, -0.03, -0.25], [-0.1, -0.1, -0.1], [0, -0.12, 0], [0.12, -0.1, 0.1], [0.23, -0.02, 0.28]]) {
      spike([x, 0.43, z], [0, 0, lean], [0.9, 1.05, 0.95]);
    }
    spike([0, 0.11, 0.25], [0.16, 0, Math.PI], [0.72, 0.68, 0.8]);
    return;
  }

  if (style === 'gohan') {
    addSphere(parent, hairMat, [0, 0.18, -0.015], [0.36, 0.23, 0.32]);
    for (const [x, z, lean] of [[-0.27, -0.01, -0.46], [-0.16, -0.12, -0.24], [-0.03, -0.12, -0.08], [0.1, -0.1, 0.12], [0.23, -0.03, 0.36], [0.02, 0.04, 0.5]]) {
      spike([x, 0.42, z], [0, 0, lean], [0.92, 1.12, 0.9]);
    }
    return;
  }

  if (style === 'frieza') {
    addSphere(parent, hairMat, [0, 0.2, -0.01], [0.34, 0.2, 0.32]);
    return;
  }

  if (style === 'piccolo') return;

  addSphere(parent, hairMat, [0, 0.2, -0.015], [0.36, 0.22, 0.32]);
  for (const [x, z, lean] of [[-0.28, -0.06, -0.4], [-0.18, -0.13, -0.23], [-0.06, -0.15, -0.08], [0.08, -0.14, 0.12], [0.2, -0.06, 0.34], [0.03, 0.02, 0.55]]) {
    spike([x, 0.42, z], [0, 0, lean], [0.95, 1.18, 0.92]);
  }
}

function makePlaceholderHair(parent, hairMat, style) {
  const spike = (position, rotation, scale = [1, 1, 1]) =>
    addMesh(parent, getCone(0.17, 0.46), hairMat, position, scale, rotation);
  const cap = addSphere(parent, hairMat, [0, 0.2, -0.02], [0.36, 0.23, 0.33]);

  if (style === 'curled') {
    for (const [x, y, z, size] of [
      [-0.24, 0.27, 0, 0.2], [-0.1, 0.35, -0.02, 0.22], [0.08, 0.35, -0.02, 0.22], [0.24, 0.26, 0, 0.2],
    ]) addSphere(parent, hairMat, [x, y, z], [size, size, size]);
    return;
  }

  if (style === 'hooded') {
    cap.scale.set(0.44, 0.34, 0.38);
    addMesh(parent, getBox(), hairMat, [0, -0.06, 0.2], [0.54, 0.08, 0.16]);
    return;
  }

  if (style === 'horned') {
    spike([-0.25, 0.42, -0.02], [0, 0, 0.36], [0.85, 1.18, 0.9]);
    spike([0.25, 0.42, -0.02], [0, 0, -0.36], [0.85, 1.18, 0.9]);
    return;
  }

  if (style === 'crest') {
    spike([0, 0.47, 0.03], [0.16, 0, 0], [1.05, 1.35, 1]);
    spike([-0.18, 0.37, 0], [0, 0, 0.38], [0.8, 0.9, 0.8]);
    spike([0.18, 0.37, 0], [0, 0, -0.38], [0.8, 0.9, 0.8]);
    return;
  }

  if (style === 'swept') {
    spike([-0.18, 0.34, 0.05], [0.3, 0, 0.52], [1.1, 1.05, 1]);
    spike([0.02, 0.42, -0.02], [0.18, 0, 0.25], [1, 1.15, 0.9]);
    spike([0.2, 0.35, -0.03], [0, 0, -0.2], [0.8, 1, 0.8]);
    return;
  }

  for (const [x, z, lean] of [[-0.27, 0, 0.42], [-0.12, -0.1, 0.2], [0.05, -0.12, -0.05], [0.22, -0.02, -0.3]]) {
    spike([x, 0.4, z], [0, 0, lean]);
  }
}

function createPlaceholderDetails({ profile, bodyRig, materials, parts }) {
  const { model } = profile;
  const { trimMat, armorMat, underlayerMat, hairMat } = materials;
  makePlaceholderHair(parts.headGroup, hairMat, model.hairStyle ?? 'spiked');

  if (model.armor) {
    for (const side of [-1, 1]) {
      addSphere(bodyRig, armorMat, [side * 0.48, 0.25, 0], [0.23, 0.2, 0.27]);
      addMesh(bodyRig, getBox(), trimMat, [side * 0.48, 0.13, 0.22], [0.23, 0.04, 0.04]);
    }
  }

  if (model.accessory === 'cape') {
    parts.cape = addMesh(bodyRig, getCone(0.64, 1.12), armorMat, [0, 0.02, -0.32], [1, 1, 0.34], [Math.PI, 0, 0]);
  } else if (model.accessory === 'scarf') {
    addMesh(bodyRig, getBox(), trimMat, [0, 0.35, 0.28], [0.64, 0.09, 0.08], [0, 0, 0.04]);
  } else if (model.accessory === 'headband') {
    addMesh(parts.headGroup, getBox(), trimMat, [0, 0.14, 0.27], [0.55, 0.07, 0.07]);
  } else if (model.accessory === 'sash') {
    addMesh(bodyRig, getBox(), trimMat, [0, -0.38, 0], [0.77, 0.12, 0.51]);
    addMesh(bodyRig, getBox(), underlayerMat, [0.24, -0.49, 0.27], [0.12, 0.36, 0.045], [0, 0, -0.25]);
  }
}

function createDragonBallDetails({ profile, bodyRig, modelRoot, materials, parts, arms, legs }) {
  const type = profile.portrait;
  const { trimMat, armorMat, skinMat, hairMat, underlayerMat, sashMat, muscleMat } = materials;

  if (type === 'goku') {
    addMesh(bodyRig, getBox(), underlayerMat, [0, 0.34, 0.32], [0.36, 0.1, 0.08], [0, 0, 0.08]);
    addMesh(bodyRig, getBox(), underlayerMat, [-0.24, 0.02, 0.315], [0.08, 0.34, 0.05], [0, 0, 0.18]);
    addMesh(bodyRig, getBox(), underlayerMat, [0, -0.39, 0.27], [0.8, 0.1, 0.06]);
    addMesh(bodyRig, getBox(), trimMat, [0.2, -0.39, 0.305], [0.16, 0.1, 0.045]);
    addSphere(bodyRig, trimMat, [-0.23, 0.03, 0.355], [0.09, 0.105, 0.03]);
    addSphere(bodyRig, underlayerMat, [-0.23, 0.03, 0.385], [0.047, 0.057, 0.018]);
    for (const arm of arms) addBand(arm.elbow, underlayerMat, [0, -0.39, 0.02], 0.15, 1.08);
    for (const leg of legs) addBand(leg.knee, trimMat, [0, -0.39, 0.02], 0.18, 1.06);
  }

  if (type === 'vegeta') {
    addMesh(bodyRig, getBox(), armorMat, [0, 0.08, 0.32], [0.78, 0.62, 0.14]);
    addMesh(bodyRig, getBox(), trimMat, [0, 0.37, 0.29], [0.44, 0.1, 0.1]);
    addMesh(bodyRig, getBox(), trimMat, [0, -0.22, 0.405], [0.52, 0.055, 0.035]);
    for (const y of [-0.03, -0.13, -0.23]) {
      addMesh(bodyRig, getBox(), armorMat, [0, y, 0.34], [0.38, 0.035, 0.065]);
    }
    for (const side of [-1, 1]) {
      addSphere(bodyRig, armorMat, [side * 0.49, 0.29, 0], [0.25, 0.19, 0.27]);
      addSphere(bodyRig, trimMat, [side * 0.49, 0.19, 0], [0.25, 0.045, 0.27]);
    }
    for (const arm of arms) addBand(arm.elbow, armorMat, [0, -0.39, 0.02], 0.15, 1.08);
    for (const leg of legs) addBand(leg.knee, trimMat, [0, -0.39, 0.02], 0.18, 1.06);
  }

  if (type === 'gohan') {
    addMesh(bodyRig, getBox(), materials.sashMat, [0, -0.38, 0], [0.77, 0.12, 0.52]);
    addMesh(bodyRig, getBox(), materials.sashMat, [0.22, -0.48, 0.28], [0.12, 0.4, 0.05], [0, 0, -0.28]);
    addMesh(bodyRig, getBox(), underlayerMat, [0, 0.34, 0.28], [0.48, 0.1, 0.07], [0, 0, 0.07]);
    addSphere(bodyRig, trimMat, [0.22, 0.04, 0.34], [0.095, 0.11, 0.035]);
    for (const arm of arms) addBand(arm.elbow, sashMat, [0, -0.39, 0.02], 0.15, 1.08);
    for (const leg of legs) addBand(leg.knee, trimMat, [0, -0.39, 0.02], 0.18, 1.06);
  }

  if (type === 'piccolo') {
    const cape = addMesh(bodyRig, getCone(0.68, 1.1), armorMat, [0, 0.04, -0.28], [1, 1, 0.32], [Math.PI, 0, 0]);
    cape.castShadow = false;
    parts.cape = cape;
    addSphere(parts.headGroup, armorMat, [0, 0.22, -0.02], [0.4, 0.2, 0.35]);
    addMesh(parts.headGroup, getBox(), trimMat, [0, 0.18, 0.23], [0.56, 0.055, 0.29]);
    addMesh(bodyRig, getBox(), trimMat, [0, 0.34, -0.3], [0.18, 0.18, 0.09]);
    addSphere(bodyRig, trimMat, [0, 0.34, -0.23], [0.09, 0.09, 0.07]);
    addMesh(bodyRig, getBox(), sashMat, [0, -0.4, 0], [0.8, 0.14, 0.54]);
    for (const side of [-1, 1]) {
      addMesh(parts.headGroup, getCone(0.07, 0.48), skinMat, [side * 0.08, 0.46, 0.12], [1, 1, 1], [0, 0, side * -0.08]);
      addMesh(parts.headGroup, getCone(0.12, 0.24), skinMat, [side * 0.34, -0.02, 0], [1.1, 0.6, 0.6], [0, 0, side * Math.PI / 2]);
      addSphere(bodyRig, materials.muscleMat, [side * 0.54, 0.22, 0.02], [0.15, 0.24, 0.2]);
    }
    for (const arm of arms) addBand(arm.elbow, muscleMat, [0, -0.39, 0.02], 0.15, 1.1);
    for (const leg of legs) addBand(leg.knee, trimMat, [0, -0.39, 0.02], 0.18, 1.08);
  }

  if (type === 'frieza') {
    addSphere(parts.headGroup, trimMat, [0, 0.19, -0.04], [0.34, 0.22, 0.32]);
    addMesh(parts.headGroup, getBox(), armorMat, [0, -0.08, 0.255], [0.32, 0.055, 0.07]);
    for (const side of [-1, 1]) {
      addMesh(parts.headGroup, getCone(0.12, 0.42), armorMat, [side * 0.3, 0.08, -0.03], [1, 1, 0.75], [0, 0, side * -0.45]);
      addSphere(bodyRig, trimMat, [side * 0.46, 0.28, 0], [0.21, 0.18, 0.24]);
      addMesh(bodyRig, getBox(), armorMat, [side * 0.2, 0.28, 0.23], [0.08, 0.34, 0.06], [0, 0, side * -0.12]);
    }
    addSphere(bodyRig, trimMat, [0, 0.1, 0.34], [0.17, 0.23, 0.05]);
    for (const arm of arms) addBand(arm.elbow, trimMat, [0, -0.39, 0.02], 0.15, 1.06);
    for (const leg of legs) addBand(leg.knee, trimMat, [0, -0.39, 0.02], 0.18, 1.03);
    const tail = new THREE.Group();
    tail.position.set(0, -0.42, -0.24);
    bodyRig.add(tail);
    for (let index = 0; index < 4; index += 1) {
      addSphere(tail, index % 2 ? trimMat : skinMat, [0, -0.13 * index, -0.08 * index], [0.12 - index * 0.012, 0.18, 0.14]);
    }
    addMesh(tail, getCone(0.13, 0.3), trimMat, [0, -0.64, -0.38], [1, 1, 1], [Math.PI, 0, 0]);
    parts.tail = tail;
  }

  if (type === 'goku' || type === 'vegeta' || type === 'gohan') {
    makeHairSpikes(parts.headGroup, hairMat, type);
  }
}

function addFace(headGroup, skinMat, darkMat, eyeMat, pupilMat, headScale, portrait = 'placeholder') {
  addSphere(headGroup, skinMat, [0, 0, 0], [0.31 * headScale, 0.35 * headScale, 0.3 * headScale]);
  if (portrait !== 'piccolo' && portrait !== 'frieza') {
    for (const side of [-1, 1]) {
      addSphere(headGroup, skinMat, [side * 0.3 * headScale, -0.015, 0], [0.075, 0.105, 0.085]);
    }
  }
  for (const side of [-1, 1]) {
    addSphere(headGroup, eyeMat, [side * 0.115 * headScale, 0.015, 0.255 * headScale], [0.07, 0.038, 0.035]);
    addSphere(headGroup, pupilMat, [side * 0.115 * headScale, 0.015, 0.285 * headScale], [0.025, 0.031, 0.016]);
    const browRotation = portrait === 'vegeta' ? side * -0.32 : portrait === 'frieza' ? side * 0.12 : side * 0.08;
    addMesh(headGroup, getBox(), darkMat, [side * 0.115 * headScale, 0.09 * headScale, 0.267 * headScale], [0.14 * headScale, 0.026, 0.035], [0, 0, browRotation]);
  }
  addSphere(headGroup, skinMat, [0, -0.035 * headScale, 0.285 * headScale], [0.052 * headScale, 0.075 * headScale, 0.05 * headScale]);
  addMesh(headGroup, getBox(), darkMat, [0, -0.12 * headScale, 0.26 * headScale], [0.12, 0.025, 0.025]);
}

function makeArm(bodyRig, side, upperMat, lowerMat, gloveMat) {
  const shoulder = new THREE.Group();
  shoulder.position.set(side * 0.45, 0.28, 0);
  bodyRig.add(shoulder);
  addMesh(shoulder, getCapsule(0.16, 0.38), upperMat, [0, -0.24, 0]);
  const elbow = new THREE.Group();
  elbow.position.y = -0.46;
  shoulder.add(elbow);
  addMesh(elbow, getCapsule(0.135, 0.34), lowerMat, [0, -0.22, 0]);
  addSphere(elbow, gloveMat, [0, -0.46, 0.025], [0.15, 0.14, 0.16]);
  return { shoulder, elbow, side };
}

function makeLeg(modelRoot, side, upperMat, lowerMat, bootMat) {
  const hip = new THREE.Group();
  hip.position.set(side * 0.22, 0.98, 0);
  modelRoot.add(hip);
  addMesh(hip, getCapsule(0.2, 0.35), upperMat, [0, -0.24, 0]);
  const knee = new THREE.Group();
  knee.position.y = -0.46;
  hip.add(knee);
  addMesh(knee, getCapsule(0.17, 0.32), lowerMat, [0, -0.22, 0]);
  addMesh(knee, getBox(), bootMat, [0, -0.47, 0.09], [0.4, 0.17, 0.55]);
  return { hip, knee, side };
}

export function createFighterVisual(root, { profile = null, color = '#66517e', accentColor = '#ad7aff' } = {}) {
  const detailedDragonBallFighter = ['goku', 'vegeta', 'gohan', 'piccolo', 'frieza'].includes(profile?.portrait);
  const palette = profile?.palette ?? {
    skin: '#d6ae97',
    hair: '#201d2b',
    outfit: color,
    underlayer: '#24203b',
    boots: '#302844',
    trim: accentColor,
    armor: accentColor,
    aura: accentColor,
  };
  const model = profile?.model ?? { silhouette: 'standard', height: 1, width: 1, head: 1, armor: false };
  const mats = {
    skinMat: material(palette.skin),
    hairMat: material(palette.hair, { roughness: 0.82 }),
    outfitMat: material(palette.outfit),
    underlayerMat: material(palette.underlayer ?? palette.outfit),
    bootMat: material(palette.boots ?? palette.outfit),
    trimMat: material(palette.trim ?? accentColor, detailedDragonBallFighter ? { metalness: 0.16 } : {}),
    armorMat: material(palette.armor ?? palette.outfit, detailedDragonBallFighter ? { metalness: 0.12 } : {}),
    auraMat: new THREE.MeshBasicMaterial({ color: palette.aura ?? accentColor, transparent: true, opacity: 0.35 }),
    muscleMat: material(palette.muscle ?? palette.skin),
    sashMat: material(palette.sash ?? '#b84351'),
    darkMat: material('#201d27'),
    eyeMat: material('#f5f0e8', detailedDragonBallFighter ? { roughness: 0.45 } : {}),
    pupilMat: material('#20202a', detailedDragonBallFighter ? { roughness: 0.4 } : {}),
  };
  const modelRoot = new THREE.Group();
  modelRoot.scale.set(model.width, model.height, model.width);
  root.add(modelRoot);

  const bodyRig = new THREE.Group();
  bodyRig.position.y = 1.52;
  modelRoot.add(bodyRig);
  const torso = addMesh(bodyRig, getCapsule(0.4, 0.48), mats.outfitMat, [0, 0.02, 0], [1.02, 1, 0.78]);
  const pelvis = addMesh(bodyRig, getCapsule(0.31, 0.16), mats.outfitMat, [0, -0.45, 0], [1.16, 0.72, 0.82]);
  addMesh(bodyRig, getBox(), mats.trimMat, [0, -0.4, 0], [0.78, 0.12, 0.5]);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.88, 0);
  bodyRig.add(headGroup);
  addFace(headGroup, mats.skinMat, mats.darkMat, mats.eyeMat, mats.pupilMat, model.head ?? 1, profile?.portrait);

  const arms = [-1, 1].map((side) => makeArm(
    bodyRig,
    side,
    mats.outfitMat,
    profile?.portrait === 'piccolo' || profile?.portrait === 'frieza' ? mats.skinMat : mats.underlayerMat,
    mats.trimMat,
  ));
  const legs = [-1, 1].map((side) => makeLeg(modelRoot, side, mats.outfitMat, mats.underlayerMat, mats.bootMat));

  const parts = { headGroup, tail: null, cape: null };
  if (profile?.portrait && profile.portrait !== 'placeholder') {
    createDragonBallDetails({ profile, bodyRig, modelRoot, materials: mats, parts, arms, legs });
  } else if (profile) {
    createPlaceholderDetails({ profile, bodyRig, materials: mats, parts });
  } else {
    addSphere(headGroup, mats.hairMat, [0, 0.2, -0.015], [0.34, 0.22, 0.31]);
    for (const [x, z, lean] of [[-0.2, -0.02, -0.25], [0, -0.1, 0], [0.19, -0.01, 0.24]]) {
      addMesh(headGroup, getCone(0.17, 0.42), mats.hairMat, [x, 0.42, z], [1, 1, 1], [0, 0, lean]);
    }
  }

  const aura = addMesh(
    root,
    new THREE.TorusGeometry(0.76, 0.028, 5, 30),
    mats.auraMat,
    [0, 0.09, 0],
    [1, 1, 1],
    [Math.PI / 2, 0, 0],
  );
  aura.castShadow = false;
  const auraWing = addMesh(
    root,
    new THREE.TorusGeometry(0.62, 0.018, 5, 26),
    new THREE.MeshBasicMaterial({ color: palette.aura ?? accentColor, transparent: true, opacity: 0.12 }),
    [0, 1.45, 0],
    [1, 1.1, 1],
    [0, 0, 0],
  );
  auraWing.castShadow = false;
  const shadow = addMesh(
    root,
    new THREE.CircleGeometry(0.68, 20),
    new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.4 }),
    [0, 0.016, 0],
    [1, 1, 1],
    [-Math.PI / 2, 0, 0],
  );
  shadow.castShadow = false;

  const base = {
    hair: palette.hair,
    skin: palette.skin,
    trim: palette.trim ?? accentColor,
    aura: palette.aura ?? accentColor,
    armor: palette.armor ?? palette.outfit,
    underlayer: palette.underlayer ?? palette.outfit,
  };
  let transformed = false;

  function setTransformation(active) {
    transformed = Boolean(active && profile?.transformation);
    const transformation = profile?.transformation;
    mats.hairMat.color.set(transformed ? transformation.hairColor ?? base.hair : base.hair);
    mats.skinMat.color.set(transformed ? transformation.skinColor ?? base.skin : base.skin);
    mats.pupilMat.color.set(transformed ? transformation.eyeColor ?? '#20202a' : '#20202a');
    mats.trimMat.color.set(transformed && profile?.portrait === 'frieza'
      ? transformation.armorColor ?? transformation.hairColor ?? base.trim
      : base.trim);
    mats.auraMat.color.set(transformed ? transformation.auraColor ?? base.aura : base.aura);
    auraWing.material.color.set(transformed ? transformation.auraColor ?? base.aura : base.aura);
    mats.auraMat.opacity = transformed ? 0.72 : 0.35;
  }

  function updatePose({
    time = 0,
    walking = false,
    running = false,
    blocking = false,
    action = null,
    actionProgress = 0,
    jumpHeight = 0,
    victory = false,
    hit = false,
    transformed: isTransformed = transformed,
  } = {}) {
    const animation = profile?.animation ?? {
      bounce: 0.03,
      walkRate: 1,
      walkReach: 0.62,
      runRate: 1.4,
      runReach: 1.25,
      idleRate: 1.2,
      idleSway: 0.02,
      punchLean: 0.2,
      blockCrouch: 0.1,
      jumpTuck: 0.35,
    };
    const portrait = profile?.portrait ?? 'generic';
    const idlePhase = time * (animation.idleRate ?? 1.2);
    const gaitRate = animation.walkRate * (running ? animation.runRate ?? 1.4 : 1);
    const gaitReach = animation.walkReach * (running ? animation.runReach ?? 1.25 : 1);
    const phase = time * gaitRate;
    const stride = walking ? Math.sin(phase * 8) * gaitReach : 0;
    const bob = walking
      ? Math.abs(Math.sin(phase * 8)) * (running ? 0.065 : 0.035)
      : Math.sin(idlePhase) * (animation.bounce + (animation.idleSway ?? 0.02));
    bodyRig.position.y = 1.52 + bob - (blocking ? animation.blockCrouch : 0);
    bodyRig.rotation.set(running ? -0.12 : 0, Math.sin(idlePhase * 0.7) * 0.018, 0);
    headGroup.rotation.set(Math.sin(idlePhase * 1.5) * 0.025, 0, 0);
    modelRoot.position.y = portrait === 'frieza' && jumpHeight < 0.02
      ? 0.035 + Math.sin(time * 2.4) * 0.045
      : 0;
    arms[0].shoulder.rotation.set(stride * (running ? 0.4 : 0.28), 0, 0.06);
    arms[1].shoulder.rotation.set(-stride * (running ? 0.4 : 0.28), 0, -0.06);
    arms[0].elbow.rotation.x = 0;
    arms[1].elbow.rotation.x = 0;
    legs[0].hip.rotation.x = stride;
    legs[1].hip.rotation.x = -stride;
    for (let index = 0; index < legs.length; index += 1) {
      const leg = legs[index];
      leg.knee.rotation.x = Math.max(0, Math.sin(leg.hip.rotation.x)) * (running ? 0.58 : 0.35);
    }
    if (parts.tail) parts.tail.rotation.set(Math.sin(time * 2.2) * 0.16, Math.sin(time * 1.3) * 0.22, Math.sin(time * 1.8) * 0.1);
    if (parts.cape) parts.cape.rotation.z = Math.sin(time * (running ? 5 : 2.2)) * (running ? 0.1 : 0.035);

    if (!walking) {
      if (portrait === 'goku') {
        arms[0].shoulder.rotation.set(-0.18 + Math.sin(idlePhase * 1.3) * 0.04, 0, 0.16);
        arms[1].shoulder.rotation.set(-0.28 + Math.sin(idlePhase * 1.3 + 0.6) * 0.04, 0, -0.18);
        arms[0].elbow.rotation.x = -0.18;
        arms[1].elbow.rotation.x = -0.22;
      } else if (portrait === 'vegeta') {
        bodyRig.position.y -= 0.025;
        arms[0].shoulder.rotation.set(-0.34, 0, 0.22);
        arms[1].shoulder.rotation.set(-0.4, 0, -0.22);
        arms[0].elbow.rotation.x = -0.28;
        arms[1].elbow.rotation.x = -0.3;
        legs[0].hip.rotation.x = -0.06;
        legs[1].hip.rotation.x = -0.06;
      } else if (portrait === 'gohan') {
        bodyRig.rotation.x = -0.025 + Math.sin(idlePhase) * 0.012;
        arms[0].shoulder.rotation.set(-0.48, 0, 0.28);
        arms[1].shoulder.rotation.set(-0.42, 0, -0.22);
        arms[0].elbow.rotation.x = -0.34;
        arms[1].elbow.rotation.x = -0.26;
      } else if (portrait === 'piccolo') {
        arms[0].shoulder.rotation.set(-0.08, 0, 0.12);
        arms[1].shoulder.rotation.set(-0.12, 0, -0.12);
        bodyRig.rotation.y = Math.sin(idlePhase * 0.45) * 0.01;
      } else if (portrait === 'frieza') {
        arms[0].shoulder.rotation.set(-0.3, 0, 0.15);
        arms[1].shoulder.rotation.set(-0.24, 0, -0.15);
        arms[0].elbow.rotation.x = -0.16;
        arms[1].elbow.rotation.x = -0.12;
        legs[0].hip.rotation.x = 0.12;
        legs[1].hip.rotation.x = -0.12;
      }
    }

    if (running) {
      arms[0].shoulder.rotation.z += 0.08;
      arms[1].shoulder.rotation.z -= 0.08;
      bodyRig.rotation.x -= animation.runLean ?? 0.08;
    }

    if (blocking) {
      arms[0].shoulder.rotation.set(-0.7, 0, 0.32);
      arms[1].shoulder.rotation.set(-0.78, 0, -0.32);
      arms[0].elbow.rotation.x = -0.48;
      arms[1].elbow.rotation.x = -0.48;
      bodyRig.rotation.x = 0.04;
    }

    if (jumpHeight > 0.02) {
      bodyRig.rotation.x = -0.08;
      arms[0].shoulder.rotation.set(-0.45, 0, 0.26);
      arms[1].shoulder.rotation.set(-0.45, 0, -0.26);
      legs[0].hip.rotation.x = animation.jumpTuck;
      legs[1].hip.rotation.x = animation.jumpTuck;
      legs[0].knee.rotation.x = -0.5;
      legs[1].knee.rotation.x = -0.5;
    }

    if (action) {
      const progress = THREE.MathUtils.clamp(actionProgress, 0, 1);
      const strike = Math.sin(Math.PI * progress);
      const extension = progress < 0.38 ? progress / 0.38 : Math.max(0, 1 - (progress - 0.38) / 0.62);
      const drive = Math.max(0, extension);
      if (action === 'punch') {
        arms[1].shoulder.rotation.x = -1.12 * drive;
        arms[1].shoulder.rotation.z = -0.16 - 0.12 * drive;
        bodyRig.rotation.y = -animation.punchLean * drive;
      } else if (action === 'slash') {
        arms[1].shoulder.rotation.x = -0.95 * drive;
        arms[1].shoulder.rotation.z = -0.68 * strike;
        bodyRig.rotation.y = -0.5 * strike;
      } else if (action === 'tail' && parts.tail) {
        parts.tail.rotation.y = -0.7 * strike;
        arms[1].shoulder.rotation.x = -0.45 * drive;
      } else if (action === 'point') {
        arms[1].shoulder.rotation.x = -1.25 * drive;
        arms[1].shoulder.rotation.z = -0.2;
        arms[1].elbow.rotation.x = -0.12;
        bodyRig.rotation.y = -0.12 * drive;
      } else if (action === 'heavy') {
        arms[0].shoulder.rotation.x = -0.82 * drive;
        arms[1].shoulder.rotation.x = -1.0 * drive;
        bodyRig.rotation.y = -0.16 * strike;
        bodyRig.rotation.x = -0.08 * drive;
      } else if (action === 'beam' || action === 'ultimate') {
        const charge = Math.sin(Math.PI * progress);
        const pose = action === 'ultimate' && progress < 0.3 ? 0.45 + charge * 0.4 : 1;
        arms[0].shoulder.rotation.x = -1.05 * pose;
        arms[1].shoulder.rotation.x = -1.05 * pose;
        arms[0].shoulder.rotation.z = 0.2;
        arms[1].shoulder.rotation.z = -0.2;
        bodyRig.rotation.y = -0.08 * strike;
      } else if (action === 'dodge') {
        bodyRig.rotation.z = Math.sin(progress * Math.PI * 2) * 0.42;
        legs[0].hip.rotation.z = -0.32;
        legs[1].hip.rotation.z = 0.28;
        arms[0].shoulder.rotation.x = -0.48;
        arms[1].shoulder.rotation.x = -0.48;
      } else if (action === 'hit') {
        const recoil = Math.sin(Math.PI * progress);
        bodyRig.rotation.x = 0.2 * recoil;
        bodyRig.rotation.z = Math.sin(time * 34) * 0.07 * recoil;
        headGroup.rotation.x = -0.18 * recoil;
        arms[0].shoulder.rotation.set(-0.48 * recoil, 0, 0.28);
        arms[1].shoulder.rotation.set(-0.54 * recoil, 0, -0.28);
        arms[0].elbow.rotation.x = -0.3 * recoil;
        arms[1].elbow.rotation.x = -0.34 * recoil;
        legs[0].hip.rotation.x = -0.14 * recoil;
        legs[1].hip.rotation.x = 0.12 * recoil;
      }
      if (isTransformed) bodyRig.position.y += Math.sin(progress * Math.PI) * 0.025;
    }

    if (hit && action !== 'hit') bodyRig.rotation.z = Math.sin(time * 42) * 0.11;
    if (victory) {
      const style = animation.victory ?? 'raised-fist';
      if (style === 'crossed-arms') {
        arms[0].shoulder.rotation.set(-0.5, 0, 0.52);
        arms[1].shoulder.rotation.set(-0.5, 0, -0.52);
      } else if (style === 'open-palm') {
        arms[0].shoulder.rotation.z = 0.8;
        arms[1].shoulder.rotation.z = -0.8;
        arms[0].shoulder.rotation.x = -0.3;
        arms[1].shoulder.rotation.x = -0.3;
      } else if (style === 'cape-open') {
        arms[0].shoulder.rotation.z = 0.9;
        arms[1].shoulder.rotation.z = -0.9;
        bodyRig.rotation.y = Math.sin(time) * 0.1;
      } else if (style === 'hovering-bow') {
        bodyRig.rotation.x = Math.sin(time * 1.2) * 0.16;
        arms[0].shoulder.rotation.x = -0.35;
        arms[1].shoulder.rotation.x = -0.35;
      } else {
        arms[0].shoulder.rotation.z = 0.1;
        arms[1].shoulder.rotation.z = -1.2;
        arms[1].shoulder.rotation.x = -0.35;
      }
      legs[0].hip.rotation.x = -0.08;
      legs[1].hip.rotation.x = -0.08;
    }

    aura.rotation.z = Math.sin(time * 1.7) * 0.08;
    aura.scale.setScalar(isTransformed ? 1.08 + Math.sin(time * 9) * 0.07 : 1);
    auraWing.material.opacity = isTransformed ? 0.26 + Math.sin(time * 8) * 0.09 : 0.08;
    auraWing.rotation.y = time * (isTransformed ? 0.9 : 0.32);
    mats.outfitMat.emissive.set(hit ? '#ffffff' : '#000000');
    mats.outfitMat.emissiveIntensity = hit ? 0.65 : 0;
  }

  return {
    modelRoot,
    torso,
    pelvis,
    aura,
    updatePose,
    setTransformation,
    dispose() {
      modelRoot.removeFromParent();
      root.remove(aura, auraWing, shadow);
      for (const mat of Object.values(mats)) mat.dispose();
      auraWing.material.dispose();
      shadow.material.dispose();
      aura.geometry.dispose();
      auraWing.geometry.dispose();
      shadow.geometry.dispose();
    },
  };
}
