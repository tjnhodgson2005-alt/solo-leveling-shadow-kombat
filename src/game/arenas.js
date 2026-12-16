import * as THREE from 'three';

export const DEFAULT_ARENA_ID = 'rift-dojo';

export const ARENAS = Object.freeze([
  {
    id: 'rift-dojo',
    name: 'Rift Dojo',
    subtitle: 'The original convergence arena',
    description: 'A quiet stone platform framed by ancient gates and violet rift light.',
    background: 0x090817,
    fog: 0x090817,
    floor: 0x171526,
    accent: 0x8f69df,
    detail: 0x30264a,
    style: 'dojo',
  },
  {
    id: 'lantern-district',
    name: 'Lantern District',
    subtitle: 'Midnight on the old streets',
    description: 'Warm paper lights and narrow rooftops overlook a rain-darkened plaza.',
    background: 0x07151c,
    fog: 0x07151c,
    floor: 0x142328,
    accent: 0xffa35f,
    detail: 0x38545a,
    style: 'lantern',
  },
  {
    id: 'crystal-orbit',
    name: 'Crystal Orbit',
    subtitle: 'A ring beyond the atmosphere',
    description: 'Floating mineral spires and orbital bands surround a deep-space platform.',
    background: 0x080a1d,
    fog: 0x10102e,
    floor: 0x171a34,
    accent: 0x59d8e8,
    detail: 0x45407c,
    style: 'crystal',
  },
]);

const geometryCache = new Map();
const materialCache = new Map();

function cachedGeometry(key, create) {
  if (!geometryCache.has(key)) geometryCache.set(key, create());
  return geometryCache.get(key);
}

function cachedMaterial(color, emissive = 0x000000, intensity = 0) {
  const key = `${color}:${emissive}:${intensity}`;
  if (!materialCache.has(key)) {
    materialCache.set(key, new THREE.MeshStandardMaterial({
      color,
      roughness: 0.82,
      metalness: 0.08,
      emissive,
      emissiveIntensity: intensity,
    }));
  }
  return materialCache.get(key);
}

function addMesh(group, geometry, material, position, scale = [1, 1, 1], rotation = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.rotation.set(...rotation);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  group.add(mesh);
  return mesh;
}

function addBox(group, material, position, scale) {
  return addMesh(
    group,
    cachedGeometry('box', () => new THREE.BoxGeometry(1, 1, 1)),
    material,
    position,
    scale,
  );
}

function addPillar(group, x, z, height, material) {
  addBox(group, material, [x, height / 2 - 0.04, z], [0.65, height, 0.65]);
  addBox(group, material, [x, height - 0.04, z], [0.92, 0.16, 0.92]);
}

function addOrb(group, x, y, z, radius, material) {
  return addMesh(
    group,
    cachedGeometry(`sphere-${radius}`, () => new THREE.SphereGeometry(radius, 10, 8)),
    material,
    [x, y, z],
  );
}

function addRing(group, material, radius, tube, position) {
  return addMesh(
    group,
    cachedGeometry(`ring-${radius}-${tube}`, () => new THREE.TorusGeometry(radius, tube, 5, 48)),
    material,
    position,
    [1, 1, 1],
    [Math.PI / 2, 0, 0],
  );
}

function createLandmarks(group, arena) {
  const accent = cachedMaterial(arena.accent, arena.accent, 0.32);
  const detail = cachedMaterial(arena.detail, arena.detail, 0.12);

  if (arena.style === 'dojo') {
    addRing(group, detail, 6.2, 0.045, [0, 0.02, 0]);
    for (const x of [-11, -7, 7, 11]) {
      addPillar(group, x, -5.8, 5.5 + (Math.abs(x) % 3), detail);
      addPillar(group, x, 5.8, 3.4, cachedMaterial(0x201b35));
    }
    addBox(group, accent, [0, 3.8, -10], [8.6, 0.08, 0.18]);
    addBox(group, detail, [-4.25, 2.1, -10], [0.16, 3.4, 0.18]);
    addBox(group, detail, [4.25, 2.1, -10], [0.16, 3.4, 0.18]);
  }

  if (arena.style === 'lantern') {
    addRing(group, detail, 6.5, 0.05, [0, 0.025, 0]);
    for (const side of [-1, 1]) {
      for (let index = 0; index < 3; index += 1) {
        const x = side * (8.5 + index * 1.1);
        const height = 4.4 + (index % 2) * 1.6;
        addBox(group, detail, [x, height / 2, -5.5 - index * 1.1], [2.4, height, 1.8]);
        addBox(group, cachedMaterial(0x0e1922), [x, height + 0.12, -5.5 - index * 1.1], [2.7, 0.24, 2.05]);
      }
    }
    for (const x of [-8.1, -4.4, 4.4, 8.1]) {
      addBox(group, detail, [x, 2.45, -3.4], [0.1, 4.9, 0.1]);
      addOrb(group, x, 4.2, -3.4, 0.34, accent);
      addBox(group, accent, [x, 4.2, -3.4], [0.52, 0.74, 0.52]);
      addOrb(group, x, 4.2, 0.8, 0.2, accent);
    }
  }

  if (arena.style === 'crystal') {
    const crystalGeometry = cachedGeometry('crystal', () => new THREE.ConeGeometry(0.8, 4, 5, 1));
    addRing(group, detail, 7.2, 0.055, [0, 0.025, 0]);
    for (const [x, z, height, lean] of [
      [-10.5, -4.8, 6.2, -0.12], [-8.1, -6.4, 4.4, 0.14], [-11.2, 4.7, 4.8, 0.08],
      [10.5, -4.8, 6.2, 0.12], [8.1, -6.4, 4.4, -0.14], [11.2, 4.7, 4.8, -0.08],
    ]) {
      addMesh(group, crystalGeometry, accent, [x, height / 2 - 0.04, z], [1, height / 4, 0.7], [lean, 0, lean * 0.4]);
    }
    addRing(group, accent, 9.8, 0.025, [0, 3.5, -3.2]);
    addRing(group, detail, 12.3, 0.02, [0, 5.7, -4.4]);
    for (const x of [-5.2, 5.2]) {
      addOrb(group, x, 2.1, -5.3, 0.28, accent);
      addBox(group, detail, [x, 1.05, -5.3], [0.12, 2.1, 0.12]);
    }
  }
}

export function createArenaEnvironment(scene, arenaId = DEFAULT_ARENA_ID) {
  const arena = ARENAS.find((item) => item.id === arenaId) ?? ARENAS[0];
  const group = new THREE.Group();
  group.name = `arena-${arena.id}`;
  const floorGeometry = cachedGeometry('floor-34x24', () => new THREE.PlaneGeometry(34, 24));
  const floor = addMesh(
    group,
    floorGeometry,
    cachedMaterial(arena.floor),
    [0, -0.04, 0],
    [1, 1, 1],
    [-Math.PI / 2, 0, 0],
  );
  floor.receiveShadow = false;

  const grid = new THREE.GridHelper(34, 34, arena.accent, arena.detail);
  grid.position.y = 0.005;
  for (const material of Array.isArray(grid.material) ? grid.material : [grid.material]) {
    material.transparent = true;
    material.opacity = 0.3;
  }
  group.add(grid);
  createLandmarks(group, arena);
  scene.add(group);
  scene.background = new THREE.Color(arena.background);
  scene.fog = new THREE.Fog(arena.fog, 17, 38);

  return {
    id: arena.id,
    group,
    dispose() {
      group.removeFromParent();
      grid.geometry.dispose();
      if (Array.isArray(grid.material)) grid.material.forEach((material) => material.dispose());
      else grid.material.dispose();
    },
  };
}
