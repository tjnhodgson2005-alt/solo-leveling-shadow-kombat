import * as THREE from 'three';
import './style.css';

const game = document.querySelector('#game');
const startScreen = document.querySelector('#start-screen');
const pauseScreen = document.querySelector('#pause-screen');
const hud = document.querySelector('#hud');
const controls = document.querySelector('#controls');
const toast = document.querySelector('#toast');
const message = document.querySelector('#fight-message');
const health1El = document.querySelector('#health1');
const health2El = document.querySelector('#health2');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x090817);
scene.fog = new THREE.Fog(0x090817, 17, 38);

const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 7.5, 14.5);
camera.lookAt(0, 1.3, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
game.prepend(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xb9a8ff, 0x171020, 2.0));
const keyLight = new THREE.DirectionalLight(0xffffff, 2.5);
keyLight.position.set(-5, 10, 7);
keyLight.castShadow = true;
scene.add(keyLight);
const violetLight = new THREE.PointLight(0x7545ff, 28, 18);
violetLight.position.set(-4, 3, -2);
scene.add(violetLight);
const redLight = new THREE.PointLight(0xff385f, 20, 16);
redLight.position.set(4, 3, 1);
scene.add(redLight);

// Static, original dungeon-inspired arena.
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(34, 24),
  new THREE.MeshStandardMaterial({ color: 0x171526, roughness: 0.88, metalness: 0.12 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.04;
floor.receiveShadow = true;
scene.add(floor);

const grid = new THREE.GridHelper(34, 34, 0x58418c, 0x30264a);
grid.position.y = 0.005;
grid.material.transparent = true;
grid.material.opacity = 0.32;
scene.add(grid);

function addPillar(x, z, height, color) {
  const pillar = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, height, 0.65),
    new THREE.MeshStandardMaterial({ color, roughness: 0.55, emissive: color, emissiveIntensity: 0.12 })
  );
  pillar.position.set(x, height / 2, z);
  pillar.castShadow = true;
  pillar.receiveShadow = true;
  scene.add(pillar);
}
for (const x of [-11, -7, 7, 11]) {
  addPillar(x, -5.8, 5.5 + (Math.abs(x) % 3), 0x292044);
  addPillar(x, 5.8, 3.4, 0x201b35);
}

function makeFighter({ name, color, accent, x, facing }) {
  const root = new THREE.Group();
  root.position.set(x, 0, 0);
  scene.add(root);

  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0.12 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.2, roughness: 0.35 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x171321, roughness: 0.8 });

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.48, 0.75, 5, 10), bodyMat);
  torso.position.y = 1.65;
  torso.castShadow = true;
  root.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), new THREE.MeshStandardMaterial({ color: 0xe7c6b4, roughness: 0.85 }));
  head.position.y = 2.55;
  head.castShadow = true;
  root.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.39, 12, 9), darkMat);
  hair.scale.set(1.05, 0.58, 1.05);
  hair.position.set(0, 2.79, 0);
  hair.castShadow = true;
  root.add(hair);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.16, 0.52), accentMat);
  belt.position.y = 1.15;
  root.add(belt);

  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.72, 4, 8), darkMat);
    leg.position.set(side * 0.23, 0.52, 0);
    leg.castShadow = true;
    root.add(leg);
    legs.push(leg);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.65, 4, 8), bodyMat);
    arm.position.set(side * 0.62, 1.7, 0);
    arm.rotation.z = side * -0.16;
    arm.castShadow = true;
    root.add(arm);
  }

  const aura = new THREE.Mesh(
    new THREE.TorusGeometry(0.75, 0.035, 6, 32),
    new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.62 })
  );
  aura.rotation.x = Math.PI / 2;
  aura.position.y = 0.08;
  root.add(aura);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.78, 24),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  root.rotation.y = facing;
  return {
    name, root, torso, head, legs, aura, health: 100, facing,
    blocking: false, attackTimer: 0, attackCooldown: 0, hitFlash: 0,
    specialCooldown: 0, walkPhase: 0, bodyMat, accentMat
  };
}

const p1 = makeFighter({ name: 'SHADOW HUNTER', color: 0x33245f, accent: 0x9c70ff, x: -3.2, facing: Math.PI / 2 });
const p2 = makeFighter({ name: 'DUNGEON KNIGHT', color: 0x63283b, accent: 0xff547b, x: 3.2, facing: -Math.PI / 2 });

const keys = new Set();
let running = false;
let paused = false;
let gameOver = false;
let lastTime = 0;
let round = 1;
let toastTimer = 0;
let messageTimer = 0;
let cpuMode = true;

function showToast(text) {
  toast.textContent = text;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 1500);
}
function announce(text, duration = 1.1) {
  message.textContent = text;
  message.classList.add('show');
  messageTimer = duration;
}
function updateHealth() {
  health1El.style.width = `${Math.max(0, p1.health)}%`;
  health2El.style.width = `${Math.max(0, p2.health)}%`;
}
function resetFight() {
  p1.health = p2.health = 100;
  p1.root.position.set(-3.2, 0, 0);
  p2.root.position.set(3.2, 0, 0);
  p1.root.rotation.y = Math.PI / 2;
  p2.root.rotation.y = -Math.PI / 2;
  p1.attackCooldown = p2.attackCooldown = 0;
  p1.specialCooldown = p2.specialCooldown = 0;
  p1.blocking = p2.blocking = false;
  gameOver = false;
  updateHealth();
  announce('FIGHT!', 1.2);
}

function attack(attacker, defender, type) {
  if (!running || paused || gameOver || attacker.attackCooldown > 0) return;
  if (type === 'special' && attacker.specialCooldown > 0) return;

  const distance = attacker.root.position.distanceTo(defender.root.position);
  const isSpecial = type === 'special';
  const range = isSpecial ? 4.3 : type === 'heavy' ? 2.35 : 1.95;
  const damage = isSpecial ? 19 : type === 'heavy' ? 13 : 7;
  attacker.attackCooldown = isSpecial ? 1.0 : type === 'heavy' ? 0.72 : 0.38;
  if (isSpecial) attacker.specialCooldown = 4.5;
  attacker.attackTimer = 0.22;

  // Small forward lunge gives attacks a readable impact.
  const direction = Math.sign(defender.root.position.x - attacker.root.position.x);
  attacker.root.position.x += direction * (isSpecial ? 0.35 : 0.18);

  if (distance <= range) {
    const blocked = defender.blocking && !isSpecial;
    const actualDamage = blocked ? Math.max(1, Math.round(damage * 0.18)) : damage;
    defender.health = Math.max(0, defender.health - actualDamage);
    defender.hitFlash = 0.16;
    defender.root.position.x += direction * (blocked ? 0.08 : isSpecial ? 0.55 : 0.25);
    updateHealth();
    showToast(blocked ? 'BLOCKED!' : `${actualDamage} DAMAGE`);
    if (defender.health <= 0) {
      gameOver = true;
      announce(`${attacker === p1 ? 'PLAYER 1' : 'PLAYER 2'} WINS`, 3);
      showToast('ROUND COMPLETE · PRESS R TO REMATCH');
    }
  } else {
    showToast(isSpecial ? 'SPECIAL MISSED' : 'OUT OF RANGE');
  }
}

function moveFighter(fighter, dx, dz, dt) {
  if (gameOver || fighter.attackTimer > 0) return;
  const speed = fighter.blocking ? 1.7 : 4.2;
  fighter.root.position.x += dx * speed * dt;
  fighter.root.position.z += dz * speed * dt;
  fighter.root.position.x = THREE.MathUtils.clamp(fighter.root.position.x, -7.2, 7.2);
  fighter.root.position.z = THREE.MathUtils.clamp(fighter.root.position.z, -3.2, 3.2);
  if (Math.abs(dx) + Math.abs(dz) > 0) {
    fighter.walkPhase += dt * 10;
    fighter.legs[0].rotation.x = Math.sin(fighter.walkPhase) * 0.45;
    fighter.legs[1].rotation.x = -Math.sin(fighter.walkPhase) * 0.45;
  } else {
    fighter.legs[0].rotation.x *= 0.8;
    fighter.legs[1].rotation.x *= 0.8;
  }
}

function setFacing() {
  const dx = p2.root.position.x - p1.root.position.x;
  p1.root.rotation.y = dx >= 0 ? Math.PI / 2 : -Math.PI / 2;
  p2.root.rotation.y = dx >= 0 ? -Math.PI / 2 : Math.PI / 2;
}

function readGamepad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const pad = [...pads].find(Boolean);
  if (!pad) return null;
  const dead = 0.22;
  const x = Math.abs(pad.axes[0] || 0) > dead ? pad.axes[0] : 0;
  const z = Math.abs(pad.axes[1] || 0) > dead ? pad.axes[1] : 0;
  return { x, z, buttons: pad.buttons };
}

function update(dt) {
  for (const f of [p1, p2]) {
    f.attackCooldown = Math.max(0, f.attackCooldown - dt);
    f.specialCooldown = Math.max(0, f.specialCooldown - dt);
    f.attackTimer = Math.max(0, f.attackTimer - dt);
    f.hitFlash = Math.max(0, f.hitFlash - dt);
    f.blocking = false;
    f.aura.material.opacity = 0.42 + Math.sin(performance.now() * 0.004 + (f === p1 ? 0 : 2)) * 0.18;
    f.torso.material = f.hitFlash > 0 ? new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff }) : f.bodyMat;
  }

  if (paused || gameOver) return;

  let p1dx = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0);
  let p1dz = (keys.has('s') ? 1 : 0) - (keys.has('w') ? 1 : 0);
  let p2dx = (keys.has('arrowright') ? 1 : 0) - (keys.has('arrowleft') ? 1 : 0);
  let p2dz = (keys.has('arrowdown') ? 1 : 0) - (keys.has('arrowup') ? 1 : 0);

  const pad = readGamepad();
  if (pad) {
    p1dx = pad.x;
    p1dz = pad.z;
    if (pad.buttons[0]?.pressed) attack(p1, p2, 'light');
    if (pad.buttons[2]?.pressed) attack(p1, p2, 'heavy');
    if (pad.buttons[1]?.pressed) p1.blocking = true;
    if (pad.buttons[3]?.pressed) attack(p1, p2, 'special');
  }

  p1.blocking = p1.blocking || keys.has('l');
  if (keys.has('j')) attack(p1, p2, 'light');
  if (keys.has('k')) attack(p1, p2, 'heavy');
  if (keys.has('u')) attack(p1, p2, 'special');

  if (cpuMode) {
    const dx = p1.root.position.x - p2.root.position.x;
    const dz = p1.root.position.z - p2.root.position.z;
    if (Math.abs(dx) > 1.7) p2dx = Math.sign(dx) * 0.7;
    if (Math.abs(dz) > 0.5) p2dz = Math.sign(dz) * 0.5;
    if (Math.abs(dx) < 2.1 && Math.random() < 0.025) attack(p2, p1, Math.random() < 0.22 ? 'heavy' : 'light');
    if (Math.abs(dx) < 2 && Math.random() < 0.012) p2.blocking = true;
  } else {
    p2.blocking = keys.has('3');
    if (keys.has('1')) attack(p2, p1, 'light');
    if (keys.has('2')) attack(p2, p1, 'heavy');
    if (keys.has('4')) attack(p2, p1, 'special');
  }

  moveFighter(p1, p1dx, p1dz, dt);
  moveFighter(p2, p2dx, p2dz, dt);
  setFacing();

  // Cinematic follow camera: tracks both fighters and eases wider as they separate.
  const midX = (p1.root.position.x + p2.root.position.x) / 2;
  const separation = Math.abs(p1.root.position.x - p2.root.position.x);
  const targetZ = 13.5 + separation * 0.28;
  camera.position.x += (midX * 0.32 - camera.position.x) * Math.min(1, dt * 2.8);
  camera.position.z += (targetZ - camera.position.z) * Math.min(1, dt * 2.0);
  camera.position.y += (7.2 - camera.position.y) * Math.min(1, dt * 2.0);
  camera.lookAt(midX, 1.25, 0);
}

function animate(time) {
  requestAnimationFrame(animate);
  const dt = Math.min((time - lastTime) / 1000 || 0, 0.04);
  lastTime = time;
  if (running && !paused) update(dt);
  if (messageTimer > 0) {
    messageTimer -= dt;
    if (messageTimer <= 0) message.classList.remove('show');
  }
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);

function begin() {
  running = true;
  paused = false;
  startScreen.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  hud.classList.remove('hidden');
  controls.classList.remove('hidden');
  resetFight();
  showToast('PLAYER 2 IS CPU · CONNECT A SECOND KEYBOARD SETUP LATER FOR LOCAL VERSUS');
}
document.querySelector('#start-button').addEventListener('click', begin);
document.querySelector('#resume-button').addEventListener('click', () => {
  paused = false;
  pauseScreen.classList.add('hidden');
});
document.querySelector('#restart-button').addEventListener('click', resetFight);

addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  keys.add(key);
  if (key === 'escape' && running) {
    paused = !paused;
    pauseScreen.classList.toggle('hidden', !paused);
  }
  if (key === 'r' && running) resetFight();
  if (key === 'v' && running) {
    cpuMode = !cpuMode;
    showToast(cpuMode ? 'CPU OPPONENT' : 'LOCAL PLAYER 2');
  }
});
addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
});

addEventListener('gamepadconnected', (event) => showToast(`CONTROLLER CONNECTED: ${event.gamepad.id}`));
addEventListener('gamepaddisconnected', () => showToast('CONTROLLER DISCONNECTED'));
