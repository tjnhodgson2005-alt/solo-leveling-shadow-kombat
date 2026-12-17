import * as THREE from 'three';
import './style.css';
import './selection.css';
import { createFighterVisual } from './src/game/proceduralFighter.js';
import { createCharacterPortrait } from './src/game/characterPortraits.js';
import { calculateDamage, chooseCpuAction, getCpuDifficulty } from './src/game/combatRules.js';
import { storyChapters } from './src/data/storyChapters.js';
import {
  createDefaultProgress,
  loadProgress,
  resetProgress,
  saveProgress,
} from './src/game/progressionSave.js';
import {
  recordArcadeRunLoss,
  recordArcadeWaveWin,
  recordStoryChapterWin,
  recordTournamentWin,
  recordVersusMatchWin,
} from './src/game/progressionRules.js';
import { completeTournamentMatch, createTournament, getCurrentTournamentMatch } from './src/game/tournament.js';
import { ARENAS, DEFAULT_ARENA_ID, createArenaEnvironment } from './src/game/arenas.js';
import { createLocalAudio } from './src/game/localAudio.js';
import {
  GAMEPAD_ACTIONS,
  KEYBOARD_ACTIONS,
  isActionPressed,
  normalizeBindings,
  updateBinding,
} from './src/game/controlBindings.js';

function getBrowserStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const browserStorage = getBrowserStorage();
const loadedProgress = loadProgress(browserStorage);
let progress = loadedProgress.progress;
let progressWarning = loadedProgress.warning;
let progressReadOnly = loadedProgress.readOnly;
let animeUniverses = [];
let totalCharacterSlots = 0;
let getAnimeUniverse = () => null;
let arcadeOpponents = [];
let rosterLoadPromise = null;
let modeSelectionLoadPending = false;

const game = document.querySelector('#game');
const startScreen = document.querySelector('#start-screen');
const settingsScreen = document.querySelector('#settings-screen');
const arenaScreen = document.querySelector('#arena-screen');
const modeButtons = [...document.querySelectorAll('[data-game-mode]')];
const progressSummaryElement = document.querySelector('#progress-summary');
const offlineStatusElement = document.querySelector('#offline-status');
const saveNoticeElement = document.querySelector('#save-notice');
const arcadeModeSummaryElement = document.querySelector('#arcade-mode-summary');
const storyModeSummaryElement = document.querySelector('#story-mode-summary');
const tournamentModeSummaryElement = document.querySelector('#tournament-mode-summary');
const resetProgressButton = document.querySelector('#reset-progress-button');
const settingsOpenButton = document.querySelector('#settings-open');
const settingsPauseOpenButton = document.querySelector('#settings-pause-open');
const settingsBackButton = document.querySelector('#settings-back');
const musicVolumeInput = document.querySelector('#music-volume');
const musicVolumeValue = document.querySelector('#music-volume-value');
const musicMuteButton = document.querySelector('#music-mute');
const effectsVolumeInput = document.querySelector('#effects-volume');
const effectsVolumeValue = document.querySelector('#effects-volume-value');
const effectsMuteButton = document.querySelector('#effects-mute');
const renderQualitySelect = document.querySelector('#render-quality');
const audioStatusElement = document.querySelector('#audio-status');
const bindingStatusElement = document.querySelector('#bindings-status');
const bindingResetButton = document.querySelector('#bindings-reset');
const keyboardP1BindingsElement = document.querySelector('#keyboard-p1-bindings');
const keyboardP2BindingsElement = document.querySelector('#keyboard-p2-bindings');
const gamepadBindingsElement = document.querySelector('#gamepad-bindings');
const arenaGrid = document.querySelector('#arena-grid');
const arenaMatchupSummary = document.querySelector('#arena-matchup-summary');
const arenaSelectedSummary = document.querySelector('#arena-selected-summary');
const arenaEyebrow = document.querySelector('#arena-eyebrow');
const arenaBackButton = document.querySelector('#arena-back');
const arenaStartButton = document.querySelector('#arena-start');
const universeScreen = document.querySelector('#universe-screen');
const characterScreen = document.querySelector('#character-screen');
const pauseScreen = document.querySelector('#pause-screen');
const modeDialogue = {
  root: document.querySelector('#mode-dialogue'),
  eyebrow: document.querySelector('#mode-dialogue-eyebrow'),
  title: document.querySelector('#mode-dialogue-title'),
  body: document.querySelector('#mode-dialogue-body'),
  details: document.querySelector('#mode-dialogue-details'),
  continue: document.querySelector('#mode-dialogue-continue'),
  menu: document.querySelector('#mode-dialogue-menu'),
};
const trainingPanel = document.querySelector('#training-panel');
const trainingMoveNameElement = document.querySelector('#training-move-name');
const trainingMoveDescriptionElement = document.querySelector('#training-move-description');
const trainingDamageElement = document.querySelector('#training-damage');
const hud = document.querySelector('#hud');
const controls = document.querySelector('#controls');
const toast = document.querySelector('#toast');
const message = document.querySelector('#fight-message');
const health1El = document.querySelector('#health1');
const health2El = document.querySelector('#health2');
const meter1El = document.querySelector('#meter1');
const meter2El = document.querySelector('#meter2');
const meterLabel1El = document.querySelector('#meter-label1');
const meterLabel2El = document.querySelector('#meter-label2');
const combo1El = document.querySelector('#combo1');
const combo2El = document.querySelector('#combo2');
const roundElement = document.querySelector('#round');
const activeModeLabelElement = document.querySelector('#active-mode-label');
const activeArenaLabelElement = document.querySelector('#active-arena-label');
const score1Element = document.querySelector('#score1');
const score2Element = document.querySelector('#score2');
const cpuDifficultySelect = document.querySelector('#cpu-difficulty');
const fighterOneNameEl = document.querySelector('#fighter-one-name');
const fighterTwoNameEl = document.querySelector('#fighter-two-name');
const universeGrid = document.querySelector('#universe-grid');
const opponentUniverseGrid = document.querySelector('#opponent-universe-grid');
const characterGrid = document.querySelector('#character-grid');
const audioManager = createLocalAudio(progress.settings, (status) => {
  audioStatusElement.textContent = status;
});

function prepareOfflineShell() {
  if (!offlineStatusElement) return;
  if (!('serviceWorker' in navigator)) {
    offlineStatusElement.textContent = 'OFFLINE CACHE UNAVAILABLE · This browser does not support service workers.';
    return;
  }
  if (!import.meta.env.PROD) {
    offlineStatusElement.textContent = 'Offline caching is enabled in the production build after an online visit.';
    return;
  }

  offlineStatusElement.textContent = 'Preparing this browser for offline play…';
  navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
    .then(async () => {
      const registration = await navigator.serviceWorker.ready;
      if (!registration.active) throw new Error('The offline service worker did not activate.');
      offlineStatusElement.textContent = 'OFFLINE READY · Game files are cached on this browser.';
    })
    .catch((error) => {
      console.warn('Offline cache setup failed; the game remains available online.', error);
      offlineStatusElement.textContent = 'OFFLINE SETUP FAILED · Stay online and reload to retry.';
    });
}
prepareOfflineShell();

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 7.5, 14.5);
camera.lookAt(0, 1.3, 0);

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
let renderQuality = progress.settings.quality;
function applyRenderQuality() {
  const settings = {
    performance: { scale: 0.72, cap: 0.82 },
    balanced: { scale: 1, cap: 1 },
    detail: { scale: 1.25, cap: 1.35 },
  }[renderQuality] ?? { scale: 1, cap: 1 };
  renderer.setPixelRatio(Math.min(devicePixelRatio * settings.scale, settings.cap));
}
applyRenderQuality();
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = false;
renderer.outputColorSpace = THREE.SRGBColorSpace;
game.prepend(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xb9a8ff, 0x171020, 2.0));
const keyLight = new THREE.DirectionalLight(0xffffff, 2.5);
keyLight.position.set(-5, 10, 7);
keyLight.castShadow = false;
scene.add(keyLight);

let activeArena = createArenaEnvironment(scene, progress.settings.arenaId ?? DEFAULT_ARENA_ID);
function setActiveArena(arenaId) {
  const next = ARENAS.some((arena) => arena.id === arenaId) ? arenaId : DEFAULT_ARENA_ID;
  if (activeArena?.id === next) return;
  activeArena?.dispose();
  activeArena = createArenaEnvironment(scene, next);
}

function colorAsHex(value) {
  if (typeof value === 'string') return value;
  return `#${Number(value).toString(16).padStart(6, '0')}`;
}

function makeFighter({ name, color, accent, x, facing }) {
  const root = new THREE.Group();
  root.position.set(x, 0, 0);
  scene.add(root);
  root.rotation.y = facing;
  const fighter = {
    name,
    root,
    health: 100,
    facing,
    blocking: false,
    attackTimer: 0,
    attackCooldown: 0,
    specialCooldown: 0,
    hitFlash: 0,
    walkPhase: 0,
    meter: 25,
    visual: null,
    profile: null,
    universeName: '',
    playerLabel: name,
    currentAction: null,
    jumpQueued: false,
    jumpTimer: 0,
    jumpDuration: 0.78,
    transformed: false,
    transformTimer: 0,
    transformCooldown: 0,
    evadeTimer: 0,
    dodgeCooldown: 0,
    blockTimer: 0,
    stunTimer: 0,
    knockbackVelocity: 0,
    comboCount: 0,
    comboDamage: 0,
    comboTimer: 0,
    displayedComboCount: 0,
    cpuThinkTimer: 0,
    poseState: {
      time: 0,
      walking: false,
      running: false,
      blocking: false,
      action: null,
      actionProgress: 0,
      jumpHeight: 0,
      victory: false,
      hit: false,
      transformed: false,
    },
  };
  fighter.visual = createFighterVisual(root, { color: colorAsHex(color), accentColor: colorAsHex(accent) });
  return fighter;
}

const p1 = makeFighter({ name: 'PLAYER ONE', color: 0x33245f, accent: 0x9c70ff, x: -3.2, facing: Math.PI / 2 });
const p2 = makeFighter({ name: 'PLAYER TWO', color: 0x63283b, accent: 0xff547b, x: 3.2, facing: -Math.PI / 2 });
const cpuMovement = { dx: 0, dz: 0 };
const gamepadInput = { x: 0, z: 0, buttons: null };

const keys = new Set();
let running = false;
let paused = false;
let gameOver = false;
let gameMode = 'versus';
let modeSession = null;
let modeContinueAction = null;
let settingsReturnTo = 'start';
let selectedArenaId = progress.settings.arenaId ?? DEFAULT_ARENA_ID;
let trainingLastDamage = 0;
let trainingTotalDamage = 0;
let trainingLastMove = '';
let lastTime = 0;
let lastRenderTime = 0;
const staticRenderInterval = 1000 / 24;
let round = 1;
const roundWins = [0, 0];
let roundOver = false;
let roundTransitionTimer = 0;
let toastTimer = 0;
let messageTimer = 0;
let fightTime = 0;
let cinematicTimer = 0;
let hitStopTimer = 0;
let impactShakeTimer = 0;
let impactShakeStrength = 0;
let winnerFighter = null;
const attackEffects = [];
let gamepadJumpWasPressed = false;
let gamepadUltimateWasPressed = false;
let gamepadTransformWasPressed = false;
let gamepadDodgeWasPressed = false;
let bindingCapture = null;
let bindingCaptureInterval = null;
let cpuMode = true;
let cpuDifficulty = progress.settings.cpuDifficulty;
const selection = {
  primaryUniverseId: null,
  crossoverUniverseId: null,
  opponentMode: 'same',
  showCrossoverGrid: false,
  step: 1,
  playerOne: null,
  playerTwo: null,
};

const selectionElements = {
  universeSearch: document.querySelector('#universe-search'),
  universeEmpty: document.querySelector('#universe-empty'),
  universeSummary: document.querySelector('#universe-summary'),
  characterSearch: document.querySelector('#character-search'),
  characterHeading: document.querySelector('#character-heading'),
  characterEyebrow: document.querySelector('#character-eyebrow'),
  characterDescription: document.querySelector('#character-universe-description'),
  characterEmpty: document.querySelector('#character-empty'),
  opponentModeControls: document.querySelector('#opponent-mode-controls'),
  opponentUniversePanel: document.querySelector('#opponent-universe-panel'),
  opponentUniverseSearch: document.querySelector('#opponent-universe-search'),
  opponentUniverseSearchControl: document.querySelector('#opponent-universe-search-control'),
  opponentUniverseTitle: document.querySelector('#opponent-universe-title'),
  opponentUniverseHint: document.querySelector('#opponent-universe-hint'),
  crossoverUniverseEmpty: document.querySelector('#crossover-universe-empty'),
  changeOpponentUniverse: document.querySelector('#change-opponent-universe'),
  playerOneChoice: document.querySelector('#player-one-choice'),
  playerTwoChoice: document.querySelector('#player-two-choice'),
  playerTwoSlot: document.querySelector('#player-two-slot'),
  fighterSlots: document.querySelector('.fighter-slots'),
  selectionStep: document.querySelector('#selection-step'),
  selectionFeedback: document.querySelector('#selection-feedback'),
  selectionBack: document.querySelector('#selection-back'),
  selectionNext: document.querySelector('#selection-next'),
  launchFight: document.querySelector('#launch-fight'),
};

function describeProgressWarning(warning) {
  if (warning === 'corrupt' || warning === 'invalid' || warning === 'unsupported-version') {
    return loadedProgress.backupSaved
      ? 'The local save could not be read. A fresh profile loaded; a recovery copy was kept in this browser.'
      : 'The local save could not be read. A fresh profile loaded, but a recovery copy could not be written.';
  }
  if (warning === 'newer-version') return 'This save belongs to a newer game version. It is read-only until you reset local progress.';
  if (warning === 'unavailable') return 'Browser storage is unavailable. The game still works, but progress will not survive a reload.';
  if (warning === 'repaired') return 'Some invalid save fields were repaired. Review your local progress before resetting it.';
  if (warning === 'write-failed') return 'The browser could not save progress. Check available local storage and try again.';
  if (warning === 'reset-failed') return 'The browser could not reset local progress. Try again after confirming the action.';
  return '';
}

function refreshModeMenu() {
  progressSummaryElement.textContent = `ARCADE BEST ${progress.arcade.bestWave}/5 · STORY ${progress.story.completed ? 'COMPLETE' : `CHAPTER ${Math.min(progress.story.chapter + 1, storyChapters.length)}/${storyChapters.length}`} · VERSUS ${progress.records.versusWins} · RIFT TOKENS ${progress.arcade.tokens} · UNLOCKS ${progress.unlocks.length}`;
  arcadeModeSummaryElement.textContent = progress.arcade.currentWave > 1
    ? `Continue at wave ${progress.arcade.currentWave}`
    : `Five escalating fights · best ${progress.arcade.bestWave}/5`;
  storyModeSummaryElement.textContent = progress.story.completed
    ? 'Replay the original four-chapter story'
    : progress.story.chapter > 0
      ? `Continue at chapter ${progress.story.chapter + 1}`
      : `${storyChapters.length} original chapters`;
  tournamentModeSummaryElement.textContent = progress.tournament.active
    ? `Resume round ${progress.tournament.active.currentRound + 1} of 3`
    : 'Eight-fighter local bracket';
  saveNoticeElement.textContent = describeProgressWarning(progressWarning);
  saveNoticeElement.classList.toggle('hidden', !progressWarning);
}

function persistProgress() {
  if (progressReadOnly) {
    if (progressWarning !== 'unavailable') progressWarning = 'newer-version';
    refreshModeMenu();
    return false;
  }
  const result = saveProgress(browserStorage, progress);
  if (!result.ok) {
    progressWarning = result.error === 'unavailable' ? 'unavailable' : 'write-failed';
    refreshModeMenu();
    return false;
  }
  progress = result.progress;
  progressWarning = null;
  refreshModeMenu();
  return true;
}

function unlockReward(reward) {
  if (!reward || progress.unlocks.includes(reward)) return false;
  progress.unlocks.push(reward);
  return true;
}

function findCharacterPick(characterId) {
  for (const universe of animeUniverses) {
    const character = universe.characters.find((entry) => entry.id === characterId);
    if (character) return { universe, character };
  }
  return null;
}

function showModeDialogue({ eyebrow, title, body, details = '', continueLabel = 'CONTINUE', onContinue = null, showMenu = true }) {
  modeDialogue.eyebrow.textContent = eyebrow;
  modeDialogue.title.textContent = title;
  modeDialogue.body.textContent = body;
  modeDialogue.details.textContent = details;
  modeDialogue.details.classList.toggle('hidden', !details);
  modeDialogue.continue.textContent = continueLabel;
  modeDialogue.menu.classList.toggle('hidden', !showMenu);
  modeContinueAction = onContinue;
  modeDialogue.root.classList.remove('hidden');
  paused = true;
  modeDialogue.continue.focus();
}

function hideModeDialogue() {
  modeDialogue.root.classList.add('hidden');
  modeContinueAction = null;
  paused = false;
}

function returnToModeMenu() {
  running = false;
  paused = false;
  keys.clear();
  modeSession = null;
  modeContinueAction = null;
  modeDialogue.root.classList.add('hidden');
  trainingPanel.classList.add('hidden');
  settingsScreen.classList.add('hidden');
  arenaScreen.classList.add('hidden');
  universeScreen.classList.add('hidden');
  characterScreen.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  hud.classList.add('hidden');
  controls.classList.add('hidden');
  startScreen.classList.remove('hidden');
  refreshModeMenu();
}

function refreshSettingsScreen() {
  musicVolumeInput.value = String(progress.settings.musicVolume);
  musicVolumeValue.value = `${Math.round(progress.settings.musicVolume * 100)}%`;
  effectsVolumeInput.value = String(progress.settings.effectsVolume);
  effectsVolumeValue.value = `${Math.round(progress.settings.effectsVolume * 100)}%`;
  musicMuteButton.textContent = progress.settings.musicMuted ? 'ON' : 'OFF';
  effectsMuteButton.textContent = progress.settings.effectsMuted ? 'ON' : 'OFF';
  musicMuteButton.setAttribute('aria-pressed', String(progress.settings.musicMuted));
  effectsMuteButton.setAttribute('aria-pressed', String(progress.settings.effectsMuted));
  renderQualitySelect.value = renderQuality;
  renderBindingControls();
}

function bindingDisplayName(code) {
  if (code === 'Space') return 'SPACE';
  if (code.startsWith('Arrow')) return code.replace('Arrow', '').toUpperCase();
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'ShiftLeft') return 'LEFT SHIFT';
  if (code === 'ShiftRight') return 'RIGHT SHIFT';
  return code.replace(/([A-Z])/g, ' $1').toUpperCase();
}

function makeBindingButton(device, player, action, value) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'binding-button';
  button.dataset.bindingDevice = device;
  button.dataset.bindingPlayer = player ?? '';
  button.dataset.bindingAction = action;
  button.textContent = bindingCapture?.device === device
    && bindingCapture.player === player && bindingCapture.action === action
    ? 'PRESS…'
    : device === 'keyboard' ? bindingDisplayName(value) : `BUTTON ${value + 1}`;
  return button;
}

function renderBindingControls() {
  if (!keyboardP1BindingsElement) return;
  const renderKeyboard = (target, player) => target.replaceChildren(...KEYBOARD_ACTIONS.map(({ id, label }) => {
    const row = document.createElement('div');
    row.className = 'binding-row';
    const name = document.createElement('span');
    name.textContent = label;
    row.append(name, makeBindingButton('keyboard', player, id, progress.settings.bindings.keyboard[player][id]));
    return row;
  }));
  renderKeyboard(keyboardP1BindingsElement, 'p1');
  renderKeyboard(keyboardP2BindingsElement, 'p2');
  gamepadBindingsElement.replaceChildren(...GAMEPAD_ACTIONS.map(({ id, label }) => {
    const row = document.createElement('div');
    row.className = 'binding-row';
    const name = document.createElement('span');
    name.textContent = label;
    row.append(name, makeBindingButton('gamepad', null, id, progress.settings.bindings.gamepad[id]));
    return row;
  }));
}

function stopBindingCapture() {
  bindingCapture = null;
  if (bindingCaptureInterval !== null) clearInterval(bindingCaptureInterval);
  bindingCaptureInterval = null;
  renderBindingControls();
}

function saveCapturedBinding(value) {
  if (!bindingCapture) return;
  const { device, player, action } = bindingCapture;
  const result = updateBinding(progress.settings.bindings, device, player, action, value);
  if (!result.ok) {
    bindingStatusElement.textContent = result.error === 'conflict'
      ? 'That input is already assigned. Choose a different input.'
      : 'That input cannot be assigned.';
    return;
  }
  stopBindingCapture();
  updateLocalSettings({ bindings: result.bindings });
  bindingStatusElement.textContent = 'Binding saved locally.';
}

function startBindingCapture(device, player, action) {
  stopBindingCapture();
  bindingCapture = { device, player, action };
  bindingStatusElement.textContent = device === 'keyboard'
    ? 'Press a key to assign it. Escape cancels.'
    : 'Press a controller button to assign it. Escape cancels.';
  renderBindingControls();
  if (device === 'gamepad') {
    bindingCaptureInterval = setInterval(() => {
      try {
        const pads = navigator.getGamepads?.();
        for (const pad of pads ?? []) {
          if (!pad) continue;
          const pressedIndex = [...pad.buttons].findIndex((button) => button.pressed);
          if (pressedIndex >= 0) {
            saveCapturedBinding(pressedIndex);
            break;
          }
        }
      } catch {
        // A missing or disconnected controller simply leaves capture active.
      }
    }, 80);
  }
}

document.querySelector('#settings-screen').addEventListener('click', (event) => {
  const button = event.target.closest('[data-binding-device]');
  if (button) startBindingCapture(button.dataset.bindingDevice, button.dataset.bindingPlayer || null, button.dataset.bindingAction);
});

bindingResetButton.addEventListener('click', () => {
  stopBindingCapture();
  const defaults = normalizeBindings(null);
  updateLocalSettings({ bindings: defaults });
  bindingStatusElement.textContent = 'Default bindings restored.';
});

function openSettings(returnTo = 'start') {
  settingsReturnTo = returnTo;
  startScreen.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  settingsScreen.classList.remove('hidden');
  refreshSettingsScreen();
  settingsBackButton.focus();
}

function closeSettings() {
  stopBindingCapture();
  settingsScreen.classList.add('hidden');
  if (settingsReturnTo === 'pause' && running) {
    pauseScreen.classList.remove('hidden');
    paused = true;
  } else {
    startScreen.classList.remove('hidden');
    paused = false;
  }
}

function updateLocalSettings(changes) {
  progress.settings = { ...progress.settings, ...changes };
  audioManager.setSettings(progress.settings);
  persistProgress();
  refreshSettingsScreen();
  refreshControlHelp();
}

function refreshControlHelp() {
  if (!controls) return;
  const keyboardSummary = (player) => KEYBOARD_ACTIONS.map(({ id, label }) => (
    `${bindingDisplayName(progress.settings.bindings.keyboard[player][id]).toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase())} ${label.toLowerCase()}`
  )).join(' · ');
  controls.textContent = `PLAYER 1 · ${keyboardSummary('p1')} · GAMEPAD BUTTONS CONFIGURABLE  |  PLAYER 2 · ${keyboardSummary('p2')}  |  ESC PAUSE`;
}

function makeArenaCard(arena) {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = `arena-card${arena.id === selectedArenaId ? ' selected' : ''}`;
  card.dataset.arenaId = arena.id;
  card.setAttribute('aria-pressed', String(arena.id === selectedArenaId));
  const preview = document.createElement('span');
  preview.className = 'arena-preview';
  preview.dataset.style = arena.style;
  preview.setAttribute('aria-hidden', 'true');
  preview.style.setProperty('--arena-sky', colorAsHex(arena.background));
  preview.style.setProperty('--arena-floor', colorAsHex(arena.floor));
  preview.style.setProperty('--arena-accent', colorAsHex(arena.accent));
  const name = document.createElement('strong');
  name.textContent = arena.name;
  const subtitle = document.createElement('small');
  subtitle.textContent = arena.subtitle;
  const description = document.createElement('span');
  description.textContent = arena.description;
  card.append(preview, name, subtitle, description);
  return card;
}

function renderArenaSelection() {
  arenaGrid.replaceChildren(...ARENAS.map(makeArenaCard));
  const selected = ARENAS.find((arena) => arena.id === selectedArenaId) ?? ARENAS[0];
  arenaSelectedSummary.textContent = `SELECTED: ${selected.name.toUpperCase()}`;
  const playerName = selection.playerOne?.character.name ?? 'Player fighter';
  const opponentName = gameMode === 'versus'
    ? selection.playerTwo?.character.name ?? 'Choose opponent'
    : gameMode === 'training'
      ? 'Training dummy'
      : gameMode === 'arcade'
        ? 'Arcade ladder'
        : gameMode === 'story'
          ? 'Story rival'
          : 'Tournament bracket';
  arenaMatchupSummary.textContent = `${playerName.toUpperCase()}  VS  ${opponentName.toUpperCase()}  ·  ${gameMode.toUpperCase()}`;
  arenaStartButton.disabled = !selected;
}

function showArenaSelection() {
  arenaEyebrow.textContent = gameMode === 'versus' ? 'FINAL STEP · CHOOSE YOUR STAGE' : 'STEP 02 · CHOOSE YOUR STAGE';
  selectedArenaId = progress.settings.arenaId ?? DEFAULT_ARENA_ID;
  startScreen.classList.add('hidden');
  settingsScreen.classList.add('hidden');
  universeScreen.classList.add('hidden');
  characterScreen.classList.add('hidden');
  arenaScreen.classList.remove('hidden');
  renderArenaSelection();
}

function leaveArenaSelection() {
  arenaScreen.classList.add('hidden');
  characterScreen.classList.remove('hidden');
  renderSelectionScreen();
}

function beginSelectedArena() {
  if (!ARENAS.some((arena) => arena.id === selectedArenaId)) return;
  progress.settings.arenaId = selectedArenaId;
  setActiveArena(selectedArenaId);
  persistProgress();
  arenaScreen.classList.add('hidden');
  if (gameMode === 'versus') begin();
  else beginSinglePlayerMode();
}

function makeUniverseCard(universe, { selectedId = null, crossover = false } = {}) {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = `universe-card${selectedId === universe.id ? ' selected' : ''}`;
  card.dataset[crossover ? 'crossoverUniverse' : 'universeId'] = universe.id;
  card.style.setProperty('--accent-color', universe.accentColor);
  card.setAttribute('aria-pressed', String(selectedId === universe.id));
  card.setAttribute('aria-label', `${universe.name}, ${universe.genre}, five fighters`);

  const mark = document.createElement('span');
  mark.className = 'universe-mark';
  mark.setAttribute('aria-hidden', 'true');
  mark.textContent = universe.mark;

  const meta = document.createElement('span');
  meta.className = 'universe-card-meta';
  const name = document.createElement('strong');
  name.textContent = universe.name;
  const genre = document.createElement('span');
  genre.textContent = universe.genre;
  meta.append(name, genre);
  card.append(mark, meta);
  return card;
}

function makeCharacterCard(universe, character, selectedId) {
  const profile = character.combatProfile;
  const card = document.createElement('button');
  card.type = 'button';
  card.className = `character-card${selectedId === character.id ? ' selected' : ''}`;
  card.dataset.characterId = character.id;
  card.style.setProperty('--accent-color', character.accentColor);
  card.setAttribute('aria-pressed', String(selectedId === character.id));
  const profileMoves = profile
    ? Object.values(profile.moves).map((move) => move.name).join(', ')
    : character.signatureAbility;
  const statSummary = profile?.stats
    ? `Power ${profile.stats.power}, speed ${profile.stats.speed}, defense ${profile.stats.defense}, range ${profile.stats.range}.`
    : '';
  const reviewSummary = profile?.referenceStatus
    ? 'Profile and ability data are prototype placeholders and have not been externally verified.'
    : '';
  card.setAttribute('aria-label', `${character.name}, ${character.style}. ${character.description} ${statSummary} Abilities: ${profileMoves}. ${reviewSummary}`);

  const portrait = document.createElement('span');
  portrait.className = 'character-art';
  const portraitSource = createCharacterPortrait(character);
  if (portraitSource) {
    const image = document.createElement('img');
    image.className = 'character-portrait';
    image.src = portraitSource;
    image.alt = '';
    image.setAttribute('aria-hidden', 'true');
    portrait.append(image);
  } else {
    const monogram = character.name.split(/[\s"'’.]+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
    const mark = document.createElement('span');
    mark.className = 'monogram';
    mark.dataset.monogram = monogram;
    mark.textContent = monogram;
    portrait.append(mark);
  }

  const details = document.createElement('span');
  details.className = 'character-details';
  const name = document.createElement('strong');
  name.className = 'character-name';
  name.textContent = character.name;
  const style = document.createElement('span');
  style.className = 'character-style';
  style.textContent = character.style;
  const description = document.createElement('span');
  description.className = 'character-description';
  description.textContent = character.description;
  details.append(name, style, description);
  if (profile) {
    if (profile.stats) {
      const stats = document.createElement('span');
      stats.className = 'character-stats';
      stats.textContent = `POW ${profile.stats.power} · SPD ${profile.stats.speed} · DEF ${profile.stats.defense} · RNG ${profile.stats.range}`;
      details.append(stats);
    }
    const moveList = document.createElement('span');
    moveList.className = 'character-move-list';
    moveList.setAttribute('aria-label', 'Combat ability previews');
    for (const type of ['light', 'heavy', 'special', 'ultimate']) {
      const row = document.createElement('span');
      row.className = 'character-move';
      const move = profile.moves[type];
      row.title = `${move.name}: ${move.description}`;
      row.setAttribute('aria-label', `${type} attack: ${move.name}. ${move.description}`);
      const label = document.createElement('small');
      label.textContent = type;
      const moveName = document.createElement('span');
      moveName.textContent = move.name;
      row.append(label, moveName);
      moveList.append(row);
    }
    details.append(moveList);
    const profileStatus = document.createElement('small');
    profileStatus.className = 'character-profile-status';
    profileStatus.textContent = profile.referenceStatus === 'prototype-move-data'
      ? 'PROCEDURAL MODEL · MOVE DETAILS ARE PROTOTYPES'
      : 'ORIGINAL PLACEHOLDER PROFILE · SOURCE REVIEW NEEDED';
    details.append(profileStatus);
  } else {
    const ability = document.createElement('span');
    ability.className = 'character-ability';
    ability.textContent = character.signatureAbility;
    ability.title = `Signature ability: ${character.signatureAbility}`;
    details.append(ability);
  }
  card.append(portrait, details);
  return card;
}

function normalizeSearchText(value) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .trim()
    .toLocaleLowerCase();
}

function renderUniverseCards(target, { query = '', excludeId = null, selectedId = null, crossover = false } = {}) {
  const normalizedQuery = normalizeSearchText(query);
  const visibleUniverses = animeUniverses.filter((universe) => (
    universe.id !== excludeId
    && normalizeSearchText(`${universe.name} ${universe.genre} ${universe.description}`).includes(normalizedQuery)
  ));
  target.replaceChildren(...visibleUniverses.map((universe) => makeUniverseCard(universe, { selectedId, crossover })));
  return visibleUniverses.length;
}

function getOpponentUniverse() {
  if (selection.opponentMode === 'same') return getAnimeUniverse(selection.primaryUniverseId);
  return getAnimeUniverse(selection.crossoverUniverseId);
}

function renderSelectionScreen() {
  const primaryUniverse = getAnimeUniverse(selection.primaryUniverseId);
  const isVersusMode = gameMode === 'versus';
  const isOpponentStep = isVersusMode && selection.step === 2;
  const opponentUniverse = isOpponentStep ? getOpponentUniverse() : null;
  const activeUniverse = isOpponentStep ? opponentUniverse : primaryUniverse;
  const selectedCharacter = isOpponentStep ? selection.playerTwo?.character : selection.playerOne?.character;
  const characterQuery = normalizeSearchText(selectionElements.characterSearch.value);

  selectionElements.opponentModeControls.classList.toggle('hidden', !isOpponentStep);
  selectionElements.opponentUniversePanel.classList.toggle('hidden', !(isOpponentStep && selection.opponentMode === 'crossover'));
  selectionElements.playerTwoSlot.classList.toggle('hidden', !isVersusMode);
  selectionElements.fighterSlots.classList.toggle('single-player', !isVersusMode);
  document.querySelectorAll('[data-opponent-mode]').forEach((button) => {
    const selected = button.dataset.opponentMode === selection.opponentMode;
    button.setAttribute('aria-pressed', String(selected));
    button.classList.toggle('selected', selected);
  });

  selectionElements.characterEyebrow.textContent = isOpponentStep
    ? 'STEP 03 · CHOOSE AN OPPONENT'
    : 'STEP 02 · SELECT YOUR FIGHTER';
  selectionElements.selectionStep.dataset.step = isOpponentStep ? '03' : '02';
  selectionElements.characterHeading.textContent = activeUniverse
    ? activeUniverse.name
    : isOpponentStep ? 'Choose a crossover universe' : 'Choose a character';
  selectionElements.selectionStep.textContent = isOpponentStep ? 'PLAYER 2 / CPU' : 'PLAYER 1';
  selectionElements.characterDescription.textContent = activeUniverse
    ? `${activeUniverse.genre} · ${activeUniverse.description}`
    : isOpponentStep ? 'Select another universe to load its five-character roster.' : 'Select a universe to see its five fighters.';

  selectionElements.playerOneChoice.textContent = selection.playerOne
    ? `${selection.playerOne.character.name} · ${selection.playerOne.universe.name}`
    : 'Choose a fighter';
  selectionElements.playerTwoChoice.textContent = selection.playerTwo
    ? `${selection.playerTwo.character.name} · ${selection.playerTwo.universe.name}`
    : 'Choose an opponent';

  const matchingCharacters = activeUniverse
    ? activeUniverse.characters.filter((character) => normalizeSearchText(`${character.name} ${character.style} ${character.description} ${character.signatureAbility}`).includes(characterQuery))
    : [];
  const selectedId = selectedCharacter?.id ?? null;
  characterGrid.replaceChildren(...matchingCharacters.map((character) => makeCharacterCard(activeUniverse, character, selectedId)));
  characterGrid.classList.toggle('hidden', matchingCharacters.length === 0);
  selectionElements.characterEmpty.classList.toggle('hidden', matchingCharacters.length > 0);
  selectionElements.characterEmpty.textContent = !activeUniverse
    ? 'Choose a different universe above to load its five fighters.'
    : 'No fighter matches that search.';

  if (isOpponentStep && selection.opponentMode === 'crossover') {
    const showUniversePicker = !opponentUniverse || selection.showCrossoverGrid;
    const universeCount = renderUniverseCards(opponentUniverseGrid, {
      query: selectionElements.opponentUniverseSearch.value,
      excludeId: selection.primaryUniverseId,
      selectedId: selection.crossoverUniverseId,
      crossover: true,
    });
    selectionElements.opponentUniverseTitle.textContent = opponentUniverse
      ? `CROSSOVER · ${opponentUniverse.name}`
      : 'CROSSOVER UNIVERSE';
    selectionElements.opponentUniverseHint.textContent = opponentUniverse
      ? `${opponentUniverse.genre} · Choose one of its five fighters below.`
      : 'Choose a different anime world for your opponent.';
    opponentUniverseGrid.classList.toggle('hidden', universeCount === 0 || !showUniversePicker);
    selectionElements.opponentUniverseSearchControl.classList.toggle('hidden', !showUniversePicker);
    selectionElements.crossoverUniverseEmpty.classList.toggle('hidden', universeCount > 0 || !showUniversePicker);
    selectionElements.changeOpponentUniverse.classList.toggle('hidden', !opponentUniverse || showUniversePicker);
  }

  selectionElements.selectionBack.textContent = isOpponentStep ? 'Back to player one' : 'Back to universes';
  selectionElements.selectionNext.classList.toggle('hidden', isOpponentStep);
  selectionElements.selectionNext.disabled = !selection.playerOne;
  selectionElements.selectionNext.textContent = isVersusMode ? 'Choose opponent' : 'Choose arena';
  selectionElements.launchFight.classList.toggle('hidden', !isOpponentStep || !selection.playerTwo);
  selectionElements.selectionFeedback.textContent = isOpponentStep
    ? selection.playerTwo
      ? 'Both fighters are ready.'
      : selection.opponentMode === 'crossover' && !opponentUniverse
        ? 'Choose a different universe, then select your opponent.'
        : 'Select one of the five fighters.'
    : selection.playerOne
      ? isVersusMode
        ? 'Fighter selected. Continue to choose an opponent.'
        : 'Fighter selected. Continue to choose an arena.'
      : 'Choose one of the five fighters.';
}

function showUniverseSelection() {
  startScreen.classList.add('hidden');
  characterScreen.classList.add('hidden');
  universeScreen.classList.remove('hidden');
  const count = renderUniverseCards(universeGrid, { query: selectionElements.universeSearch.value, selectedId: selection.primaryUniverseId });
  selectionElements.universeEmpty.classList.toggle('hidden', count > 0);
  selectionElements.universeSummary.textContent = `${count} of ${animeUniverses.length} universes · ${totalCharacterSlots} distinct fighter slots`;
}

function choosePrimaryUniverse(universeId) {
  selection.primaryUniverseId = universeId;
  selection.crossoverUniverseId = null;
  selection.opponentMode = 'same';
  selection.showCrossoverGrid = false;
  selection.step = 1;
  selection.playerOne = null;
  selection.playerTwo = null;
  selectionElements.characterSearch.value = '';
  selectionElements.opponentUniverseSearch.value = '';
  universeScreen.classList.add('hidden');
  characterScreen.classList.remove('hidden');
  renderSelectionScreen();
}

function chooseCrossoverUniverse(universeId) {
  selection.crossoverUniverseId = universeId;
  selection.showCrossoverGrid = false;
  selection.playerTwo = null;
  selectionElements.characterSearch.value = '';
  renderSelectionScreen();
}

function chooseCharacter(characterId) {
  const universe = selection.step === 1
    ? getAnimeUniverse(selection.primaryUniverseId)
    : getOpponentUniverse();
  const character = universe?.characters.find((entry) => entry.id === characterId);
  if (!universe || !character) return;

  const fighter = { universe, character };
  if (selection.step === 1) {
    selection.playerOne = fighter;
    selection.playerTwo = null;
  } else {
    selection.playerTwo = fighter;
  }
  renderSelectionScreen();
}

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
const genericMoves = {
  light: { name: 'Quick Strike', damage: 7, range: 1.95, cooldown: 0.38, animation: 'punch' },
  heavy: { name: 'Power Strike', damage: 13, range: 2.35, cooldown: 0.72, animation: 'heavy' },
  special: { name: 'Energy Burst', damage: 19, range: 4.8, cooldown: 1, specialCooldown: 4.5, animation: 'beam', effect: 'beam', effectColor: '#9d7aff' },
  ultimate: { name: 'Final Technique', damage: 36, range: 9.2, cooldown: 2, meterCost: 100, animation: 'ultimate', effect: 'beam', effectColor: '#f5d77a' },
};

function updateHealth() {
  health1El.style.width = `${Math.max(0, p1.health)}%`;
  health2El.style.width = `${Math.max(0, p2.health)}%`;
}

function updateRoundScore() {
  roundElement.textContent = String(round);
  score1Element.textContent = String(roundWins[0]);
  score2Element.textContent = String(roundWins[1]);
}

function updateCombos() {
  updateComboDisplay(p1, combo1El);
  updateComboDisplay(p2, combo2El);
}

function updateComboDisplay(fighter, element) {
  const show = fighter.comboCount >= 2 && fighter.comboTimer > 0;
  element.textContent = show ? `${fighter.comboCount} HIT · ${fighter.comboDamage} DAMAGE` : '';
  element.classList.toggle('hidden', !show);
  if (show && fighter.comboCount > fighter.displayedComboCount && typeof element.animate === 'function') {
    element.animate(
      [
        { transform: 'scale(0.84)', opacity: 0.55 },
        { transform: 'scale(1.12)', opacity: 1 },
        { transform: 'scale(1)', opacity: 1 },
      ],
      { duration: 300, easing: 'ease-out' },
    );
  }
  fighter.displayedComboCount = fighter.comboCount;
}

function updateMeters() {
  for (const [fighter, meter, label] of [[p1, meter1El, meterLabel1El], [p2, meter2El, meterLabel2El]]) {
    meter.style.width = `${Math.min(100, fighter.meter)}%`;
    const transformation = fighter.transformed ? ` · ${fighter.profile.transformation.name.toUpperCase()}` : '';
    label.textContent = `KI ${Math.round(fighter.meter)}%${transformation}`;
  }
}

function updateFighterStatus(fighter, statusElement) {
  const transformation = fighter.transformed ? ` · ${fighter.profile.transformation.name.toUpperCase()}` : '';
  statusElement.textContent = `${fighter.playerLabel} · ${fighter.universeName}${transformation}`;
}

function setAction(fighter, animation, duration) {
  fighter.currentAction = { animation, timer: duration, duration };
  fighter.attackTimer = duration;
}

function toggleTransformation(fighter, statusElement) {
  const transformation = fighter.profile?.transformation;
  if (!transformation) {
    showToast(`${fighter.name} HAS NO TRANSFORMATION`);
    return;
  }
  if (fighter.transformed) {
    fighter.transformed = false;
    fighter.transformTimer = 0;
    fighter.transformCooldown = Math.max(3, transformation.cooldown * 0.45);
  } else {
    if (fighter.transformCooldown > 0) {
      showToast(`TRANSFORMATION READY IN ${Math.ceil(fighter.transformCooldown)}s`);
      return;
    }
    fighter.transformed = true;
    fighter.transformTimer = transformation.duration;
    fighter.visual.setTransformation(true);
    setAction(fighter, 'ultimate', 0.7);
    announce(transformation.name.toUpperCase(), 1.2);
    showToast(`${fighter.name} TRANSFORMS`);
  }
  fighter.visual.setTransformation(fighter.transformed);
  updateFighterStatus(fighter, statusElement);
  updateMeters();
}

function resetRound() {
  roundOver = false;
  gameOver = false;
  roundTransitionTimer = 0;
  winnerFighter = null;
  cinematicTimer = 0;
  hitStopTimer = 0;
  impactShakeTimer = 0;
  impactShakeStrength = 0;
  fightTime = 0;
  p1.health = p2.health = 100;
  p1.meter = p2.meter = 25;
  p1.root.position.set(-3.2, 0, 0);
  p2.root.position.set(3.2, 0, 0);
  p1.root.rotation.y = Math.PI / 3;
  p2.root.rotation.y = -Math.PI / 3;
  p1.facing = Math.PI / 3;
  p2.facing = -Math.PI / 3;
  for (const fighter of [p1, p2]) {
    fighter.attackCooldown = 0;
    fighter.specialCooldown = 0;
    fighter.attackTimer = 0;
    fighter.currentAction = null;
    fighter.blocking = false;
    fighter.blockTimer = 0;
    fighter.hitFlash = 0;
    fighter.stunTimer = 0;
    fighter.knockbackVelocity = 0;
    fighter.evadeTimer = 0;
    fighter.dodgeCooldown = 0;
    fighter.comboCount = 0;
    fighter.comboDamage = 0;
    fighter.comboTimer = 0;
    fighter.jumpQueued = false;
    fighter.jumpTimer = 0;
    fighter.transformTimer = 0;
    fighter.transformCooldown = 0;
    fighter.transformed = false;
    fighter.cpuThinkTimer = 0;
    fighter.visual.setTransformation(false);
  }
  updateHealth();
  updateMeters();
  updateCombos();
  updateRoundScore();
  updateFighterStatus(p1, document.querySelector('#status1'));
  updateFighterStatus(p2, document.querySelector('#status2'));
  camera.position.set(0, 7.5, 14.5);
  camera.lookAt(0, 1.3, 0);
  announce(`ROUND ${round} · FIGHT!`, 1.2);
}

function resetFight() {
  for (const effect of attackEffects) {
    effect.group.traverse((node) => {
      if (node.isMesh) node.geometry.dispose();
    });
    effect.group.removeFromParent();
    effect.material.dispose();
  }
  attackEffects.length = 0;
  round = 1;
  roundWins[0] = 0;
  roundWins[1] = 0;
  resetRound();
}

function createAttackEffect(attacker, defender, move, isUltimate) {
  const group = new THREE.Group();
  const effectColor = move.effectColor ?? '#bda4ff';
  const effectMaterial = new THREE.MeshBasicMaterial({ color: effectColor, transparent: true, opacity: 0.9, depthWrite: false });
  const start = new THREE.Vector3(attacker.root.position.x, 1.45, attacker.root.position.z);
  const end = new THREE.Vector3(defender.root.position.x, 1.5 + defender.root.position.y, defender.root.position.z);
  const direction = end.clone().sub(start);
  const length = direction.length();
  const midpoint = start.clone().add(end).multiplyScalar(0.5);
  const style = move.effect ?? 'beam';

  if (style === 'ring' || style === 'slash') {
    group.position.copy(end);
    const shape = style === 'ring'
      ? new THREE.TorusGeometry(isUltimate ? 0.72 : 0.48, 0.065, 6, 28)
      : new THREE.BoxGeometry(isUltimate ? 1.35 : 0.9, 0.08, 0.08);
    const mark = new THREE.Mesh(shape, effectMaterial);
    mark.rotation.set(style === 'ring' ? Math.PI / 2 : 0.4, 0, style === 'slash' ? -0.62 : 0);
    group.add(mark);
    const flare = new THREE.Mesh(new THREE.SphereGeometry(isUltimate ? 0.32 : 0.2, 9, 7), effectMaterial);
    group.add(flare);
  } else if (style === 'orb' || style === 'orb-storm') {
    group.position.copy(end).add(new THREE.Vector3(0, style === 'orb' ? 1 : 0.3, 0));
    const count = style === 'orb-storm' ? 7 : 1;
    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * Math.PI * 2;
      const size = style === 'orb' ? 0.5 : 0.2;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(size, 10, 8), effectMaterial);
      orb.position.set(Math.cos(angle) * (style === 'orb' ? 0 : 0.68), Math.sin(angle) * (style === 'orb' ? 0 : 0.44), Math.sin(angle) * 0.18);
      group.add(orb);
    }
  } else {
    group.position.copy(midpoint);
    if (style === 'dragon') {
      const sideways = new THREE.Vector3(-direction.z, 0, direction.x).normalize();
      const points = Array.from({ length: 15 }, (_, index) => {
        const progress = index / 14;
        const point = start.clone().lerp(end, progress).sub(midpoint);
        point.y += Math.sin(progress * Math.PI * 2) * 0.24;
        point.addScaledVector(sideways, Math.sin(progress * Math.PI * 3) * 0.2);
        return point;
      });
      const dragonTrail = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 40, isUltimate ? 0.2 : 0.13, 6, false),
        effectMaterial,
      );
      group.add(dragonTrail);
      const impact = new THREE.Mesh(new THREE.SphereGeometry(isUltimate ? 0.56 : 0.3, 10, 8), effectMaterial);
      impact.position.copy(end).sub(midpoint);
      group.add(impact);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.045, 6, 20), effectMaterial);
      ring.position.copy(impact.position);
      ring.rotation.x = Math.PI / 2;
      group.add(ring);
    } else {
      const unitDirection = direction.clone().normalize();
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(isUltimate ? 0.24 : 0.11, isUltimate ? 0.3 : 0.16, Math.max(length, 0.7), 9, 1, true),
        effectMaterial,
      );
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), unitDirection);
      group.add(beam);
      const impact = new THREE.Mesh(new THREE.SphereGeometry(isUltimate ? 0.56 : 0.3, 10, 8), effectMaterial);
      impact.position.copy(end).sub(midpoint);
      group.add(impact);
      if (style === 'spiral') {
        const ringRotation = new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 0, 1),
          unitDirection,
        );
        for (let index = 0; index < 4; index += 1) {
          const progress = (index + 1) / 5;
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.25 + progress * 0.12, 0.035, 5, 18), effectMaterial);
          ring.position.copy(unitDirection).multiplyScalar((progress - 0.5) * length);
          ring.quaternion.copy(ringRotation);
          ring.rotateZ(progress * Math.PI * 1.8);
          group.add(ring);
        }
      }
    }
  }

  scene.add(group);
  attackEffects.push({ group, material: effectMaterial, time: 0, duration: isUltimate ? 1.25 : 0.4, style });
}

function updateAttackEffects(dt) {
  for (let index = attackEffects.length - 1; index >= 0; index -= 1) {
    const effect = attackEffects[index];
    effect.time += dt;
    const progress = Math.min(1, effect.time / effect.duration);
    effect.material.opacity = 0.9 * (1 - progress);
    effect.group.scale.set(0.74 + progress * 0.72, effect.style === 'beam' ? 0.85 + progress * 0.3 : 0.74 + progress * 0.72, 0.74 + progress * 0.72);
    effect.group.rotation.y += dt * (effect.style === 'orb-storm' ? 4.8 : 1.7);
    if (progress >= 1) {
      effect.group.traverse((node) => {
        if (node.isMesh) node.geometry.dispose();
      });
      effect.group.removeFromParent();
      effect.material.dispose();
      attackEffects.splice(index, 1);
    }
  }
}

function finishArcadeMatch(attacker) {
  const wave = modeSession?.wave ?? 1;
  const playerWon = attacker === p1;
  if (playerWon) {
    const result = recordArcadeWaveWin(progress, wave, ARCADE_WAVE_COUNT);
    progress = result.progress;
    if (result.completed) {
      persistProgress();
      showModeDialogue({
        eyebrow: 'ARCADE RUN COMPLETE',
        title: 'The Rift Circuit is cleared',
        body: `You defeated five opponents and earned four local Rift Tokens for the final wave.`,
        details: `BEST WAVE ${progress.arcade.bestWave}/5 · TOTAL TOKENS ${progress.arcade.tokens} · UNLOCKED: ARCADE CHAMPION`,
        continueLabel: 'RETURN TO MODES',
        onContinue: returnToModeMenu,
        showMenu: false,
      });
    } else {
      const nextWave = result.nextWave;
      progress.arcade.playerCharacterId = modeSession.playerPick.character.id;
      persistProgress();
      showModeDialogue({
        eyebrow: `ARCADE WAVE ${wave} CLEARED`,
        title: 'Next opponent ready',
        body: `You earned one Rift Token. The next opponent is stronger; CPU difficulty will rise for wave ${nextWave}.`,
        details: `BEST WAVE ${progress.arcade.bestWave}/5 · TOKENS ${progress.arcade.tokens}`,
        continueLabel: `FIGHT WAVE ${nextWave}`,
        onContinue: () => startArcadeWave(nextWave),
      });
    }
  } else {
    progress = recordArcadeRunLoss(progress);
    persistProgress();
    showModeDialogue({
      eyebrow: 'ARCADE RUN ENDED',
      title: `${p1.name} was stopped at wave ${wave}`,
      body: `The ladder is local and ready for another attempt. Your best wave remains saved.`,
      details: `BEST WAVE ${progress.arcade.bestWave}/5 · TOKENS ${progress.arcade.tokens}`,
      continueLabel: 'RUN AGAIN',
      onContinue: () => startArcadeRun(modeSession.playerPick),
    });
  }
}

function finishStoryMatch(attacker) {
  const { chapterIndex, playerPick } = modeSession;
  const chapter = storyChapters[chapterIndex];
  const playerWon = attacker === p1;
  if (playerWon) {
    const result = recordStoryChapterWin(progress, chapterIndex, storyChapters.length, chapter.id);
    progress = result.progress;
    const complete = result.completed;
    if (!complete) progress.story.playerCharacterId = playerPick.character.id;
    persistProgress();
    showModeDialogue({
      eyebrow: complete ? 'STORY COMPLETE' : `CHAPTER ${chapterIndex + 1} COMPLETE`,
      title: complete ? 'The rifts grow quiet' : 'A new crossing opens',
      body: chapter.victory,
      details: `UNLOCKED: ${chapter.reward}${complete ? ' · RIFT CHAMPION' : ''}`,
      continueLabel: complete ? 'RETURN TO MODES' : `CONTINUE TO CHAPTER ${chapterIndex + 2}`,
      onContinue: complete ? returnToModeMenu : () => startStoryChapter(playerPick, chapterIndex + 1),
      showMenu: !complete,
    });
  } else {
    showModeDialogue({
      eyebrow: `CHAPTER ${chapterIndex + 1} · TRY AGAIN`,
      title: 'The rival holds the crossing',
      body: chapter.defeat,
      details: 'Story progress stays at this chapter. Your local save is unchanged.',
      continueLabel: 'RETRY CHAPTER',
      onContinue: () => startStoryChapter(playerPick, chapterIndex),
    });
  }
}

function finishTournamentMatch(attacker) {
  const playerWon = attacker === p1;
  try {
    const bracket = completeTournamentMatch(
      modeSession.bracket,
      playerWon ? modeSession.bracket.playerId : (getCurrentTournamentMatch(modeSession.bracket)?.aId === modeSession.bracket.playerId
        ? getCurrentTournamentMatch(modeSession.bracket).bId
        : getCurrentTournamentMatch(modeSession.bracket).aId),
      arcadeOpponents,
    );
    modeSession.bracket = bracket;
    if (bracket.championId) {
      progress.tournament.active = null;
      progress.tournament.lastWinnerId = bracket.championId;
      const playerIsChampion = bracket.championId === bracket.playerId;
      if (playerIsChampion) {
        progress = recordTournamentWin(progress);
        progress.tournament.active = null;
        progress.tournament.lastWinnerId = bracket.championId;
      }
      persistProgress();
      const champion = findCharacterPick(bracket.championId)?.character.name ?? 'Unknown fighter';
      showModeDialogue({
        eyebrow: 'TOURNAMENT COMPLETE',
        title: playerIsChampion ? 'You are the champion' : `${champion} wins the bracket`,
        body: playerIsChampion
          ? 'You won every played match. The remaining local bracket results are now complete.'
          : 'Your run is over. The remaining local bracket matches were settled from fighter ratings.',
        details: `${describeTournamentBracket(bracket)}\n\nTOURNAMENT WINS ${progress.tournament.wins} · TOKENS ${progress.arcade.tokens}`,
        continueLabel: 'RETURN TO MODES',
        onContinue: returnToModeMenu,
        showMenu: false,
      });
    } else {
      progress.tournament.active = bracket;
      persistProgress();
      showModeDialogue({
        eyebrow: playerWon ? 'MATCH WON' : 'ELIMINATED',
        title: playerWon ? `${bracketRoundName(bracket.currentRound)} cleared` : 'The bracket continues without you',
        body: playerWon
          ? 'The next local match is ready. The saved bracket can be resumed from the mode menu.'
          : 'Your opponent advances. Other bracket matches are resolved locally and the winner will be recorded.',
        details: describeTournamentBracket(bracket),
        continueLabel: playerWon ? 'NEXT MATCH' : 'FINISH BRACKET',
        onContinue: playerWon ? startTournamentMatch : () => finishEliminatedTournament(bracket),
      });
    }
  } catch (error) {
    progress.tournament.active = null;
    persistProgress();
    showModeDialogue({
      eyebrow: 'TOURNAMENT RESULT',
      title: 'The bracket could not advance',
      body: error.message,
      continueLabel: 'RETURN TO MODES',
      onContinue: returnToModeMenu,
      showMenu: false,
    });
  }
}

function finishEliminatedTournament(bracket) {
  const champion = findCharacterPick(bracket.championId)?.character.name ?? 'Unknown fighter';
  showModeDialogue({
    eyebrow: 'TOURNAMENT COMPLETE',
    title: `${champion} wins the bracket`,
    body: 'The remaining matches were settled locally from fighter ratings.',
    details: describeTournamentBracket(bracket),
    continueLabel: 'RETURN TO MODES',
    onContinue: returnToModeMenu,
    showMenu: false,
  });
}

function finishModeMatch(attacker) {
  if (roundOver || gameMode === 'training') return;
  const winnerIndex = attacker === p1 ? 0 : 1;
  roundWins[winnerIndex] = 1;
  roundOver = true;
  gameOver = true;
  roundTransitionTimer = 0;
  winnerFighter = attacker;
  setAction(attacker, 'victory', 999);
  audioManager.playEffect('victory');
  updateRoundScore();
  announce(`${attacker.name} WINS`, 1.7);

  if (gameMode === 'arcade') finishArcadeMatch(attacker);
  else if (gameMode === 'story') finishStoryMatch(attacker);
  else if (gameMode === 'tournament') finishTournamentMatch(attacker);
}

function endRound(attacker) {
  if (roundOver) return;
  if (gameMode === 'training') return;
  if (gameMode !== 'versus' && gameMode !== 'training') {
    finishModeMatch(attacker);
    return;
  }
  const winnerIndex = attacker === p1 ? 0 : 1;
  roundWins[winnerIndex] += 1;
  roundOver = true;
  winnerFighter = attacker;
  setAction(attacker, 'victory', 999);
  gameOver = roundWins[winnerIndex] >= 2;
  roundTransitionTimer = gameOver ? 0 : 2.2;
  updateRoundScore();
  announce(gameOver ? `${attacker.name} WINS THE MATCH` : `${attacker.name} TAKES ROUND ${round}`, gameOver ? 3 : 1.8);
  showToast(gameOver ? 'MATCH COMPLETE · PRESS R TO REMATCH' : 'ROUND COMPLETE · NEXT ROUND STARTING');
  audioManager.playEffect(gameOver ? 'victory' : 'heavy');
  if (gameOver && gameMode === 'versus' && attacker === p1) {
    progress = recordVersusMatchWin(progress);
    persistProgress();
  }
  if (gameOver && gameMode === 'versus') {
    showModeDialogue({
      eyebrow: 'VERSUS · MATCH RESULT',
      title: `${attacker.name} wins the set`,
      body: 'The local best-of-three match is complete.',
      details: `${p1.name} ${roundWins[0]} — ${roundWins[1]} ${p2.name}`,
      continueLabel: 'REMATCH',
      onContinue: begin,
    });
  }
}

function startDodge(fighter, opponent, direction = { x: 0, z: 0 }) {
  if (!running || paused || roundOver || fighter.dodgeCooldown > 0 || fighter.attackTimer > 0) return false;
  let dx = direction.x;
  let dz = direction.z;
  if (Math.hypot(dx, dz) < 0.1) {
    dx = fighter.root.position.x - opponent.root.position.x;
    dz = fighter.root.position.z - opponent.root.position.z;
  }
  const length = Math.hypot(dx, dz) || 1;
  dx /= length;
  dz /= length;
  fighter.dodgeCooldown = 1.25;
  fighter.evadeTimer = 0.28;
  fighter.blockTimer = 0;
  fighter.root.position.x = THREE.MathUtils.clamp(fighter.root.position.x + dx * 1.15, -7.2, 7.2);
  fighter.root.position.z = THREE.MathUtils.clamp(fighter.root.position.z + dz * 1.15, -3.2, 3.2);
  setAction(fighter, 'dodge', 0.34);
  audioManager.playEffect('dodge');
  showToast(`${fighter.name} DODGES`);
  return true;
}

function attack(attacker, defender, type) {
  if (!running || paused || roundOver || hitStopTimer > 0 || attacker.attackCooldown > 0) return;
  const move = attacker.profile?.moves[type] ?? genericMoves[type];
  if (!move) return;
  if (type === 'special' && attacker.specialCooldown > 0) return;
  if (type === 'ultimate' && attacker.meter < (move.meterCost ?? 100)) {
    showToast(`ULTIMATE NEEDS ${Math.ceil((move.meterCost ?? 100) - attacker.meter)}% MORE KI`);
    return;
  }
  audioManager.playEffect(type);

  const distance = attacker.root.position.distanceTo(defender.root.position);
  const direction = Math.sign(defender.root.position.x - attacker.root.position.x) || (attacker === p1 ? 1 : -1);
  const transformation = attacker.profile?.transformation;
  const boost = attacker.transformed ? transformation.damageBoost : 1;
  const isSpecial = type === 'special';
  const isUltimate = type === 'ultimate';
  const actionDuration = isUltimate ? 1.35 : isSpecial ? 0.84 : type === 'heavy' ? 0.56 : 0.36;
  attacker.attackCooldown = move.cooldown;
  if (isSpecial) attacker.specialCooldown = move.specialCooldown ?? 4.2;
  if (isUltimate) attacker.meter = Math.max(0, attacker.meter - (move.meterCost ?? 100));
  else attacker.meter = Math.min(100, attacker.meter + (type === 'heavy' ? 7 : 4));
  setAction(attacker, move.animation, actionDuration);
  const approachLunge = distance > move.range ? Math.min(0.58, 0.16 + (distance - move.range) * 0.16) : 0.16;
  attacker.root.position.x = THREE.MathUtils.clamp(
    attacker.root.position.x + direction * (isSpecial || isUltimate ? 0.28 : approachLunge),
    -7.2,
    7.2,
  );

  if (distance <= move.range) {
    if (defender.evadeTimer > 0) {
      if (isSpecial || isUltimate) createAttackEffect(attacker, defender, move, isUltimate);
      showToast(`${defender.name} EVADED ${move.name.toUpperCase()}`);
      updateMeters();
      return;
    }
    const blocked = defender.blocking;
    const mitigation = isUltimate ? 0.42 : isSpecial ? 0.4 : 0.18;
    const actualDamage = calculateDamage({
      baseDamage: move.damage,
      power: (attacker.profile?.stats?.power ?? 75) * boost,
      defense: defender.profile?.stats?.defense ?? 75,
      blocked,
      blockMultiplier: mitigation,
    });
    defender.health = Math.max(0, defender.health - actualDamage);
    if (gameMode === 'training' && defender === p2) {
      trainingLastDamage = actualDamage;
      trainingTotalDamage += actualDamage;
      updateTrainingDamage();
    }
    defender.hitFlash = 0.16;
    if (!blocked) {
      defender.stunTimer = Math.max(defender.stunTimer, isUltimate ? 0.3 : isSpecial ? 0.27 : 0.22);
      setAction(defender, 'hit', defender.stunTimer);
      const knockback = isUltimate ? 2.15 : isSpecial ? 1.5 : type === 'heavy' ? 1.25 : 0.9;
      defender.knockbackVelocity += direction * knockback;
      attacker.comboCount = attacker.comboTimer > 0 ? attacker.comboCount + 1 : 1;
      attacker.comboDamage += actualDamage;
      attacker.comboTimer = 1.45;
    } else {
      attacker.comboCount = 0;
      attacker.comboDamage = 0;
      attacker.comboTimer = 0;
      defender.knockbackVelocity += direction * 0.3;
    }
    hitStopTimer = Math.max(hitStopTimer, blocked ? 0.022 : isUltimate ? 0.085 : isSpecial ? 0.06 : type === 'heavy' ? 0.048 : 0.034);
    impactShakeTimer = 0.18;
    impactShakeStrength = Math.max(impactShakeStrength, isUltimate ? 0.19 : isSpecial ? 0.12 : type === 'heavy' ? 0.085 : 0.045);
    defender.meter = Math.min(100, defender.meter + Math.max(5, actualDamage * 0.48));
    attacker.meter = Math.min(100, attacker.meter + 7);
    updateHealth();
    updateMeters();
    updateCombos();
    if (isSpecial || isUltimate) {
      createAttackEffect(attacker, defender, move, isUltimate);
      announce(move.name.toUpperCase(), isUltimate ? 1.4 : 0.9);
    }
    const comboText = !blocked && attacker.comboCount >= 2 ? ` · ${attacker.comboCount} HIT COMBO` : '';
    showToast(blocked
      ? `BLOCKED · ${actualDamage} DAMAGE`
      : `${move.name.toUpperCase()} · ${actualDamage} DAMAGE${comboText}`);
    if (isUltimate) cinematicTimer = 1.25;
    if (defender.health <= 0) {
      endRound(attacker);
    }
  } else {
    showToast(`${move.name.toUpperCase()} · OUT OF RANGE`);
    updateMeters();
  }
}

function toggleTransformationFor(fighter) {
  toggleTransformation(fighter, document.querySelector(fighter === p1 ? '#status1' : '#status2'));
}

function moveFighter(fighter, dx, dz, dt, running = false) {
  if (roundOver || fighter.stunTimer > 0) return false;
  const transformSpeed = fighter.transformed ? fighter.profile.transformation.speedBoost : 1;
  const speedStat = (fighter.profile?.stats?.speed ?? 75) / 75;
  const recoverySpeed = fighter.attackTimer > 0 ? 0.42 : 1;
  const speed = (fighter.blocking ? 1.7 : running ? 6.1 : 4.2) * transformSpeed * speedStat * recoverySpeed;
  const magnitude = Math.hypot(dx, dz);
  if (magnitude > 1) {
    dx /= magnitude;
    dz /= magnitude;
  }
  fighter.root.position.x += dx * speed * dt;
  fighter.root.position.z += dz * speed * dt;
  fighter.root.position.x = THREE.MathUtils.clamp(fighter.root.position.x, -7.2, 7.2);
  fighter.root.position.z = THREE.MathUtils.clamp(fighter.root.position.z, -3.2, 3.2);
  const moving = Math.abs(dx) + Math.abs(dz) > 0.02;
  if (moving) fighter.walkPhase += dt * (running ? 16 : 10);
  return moving;
}

function resolveFighterCollision() {
  const minDistance = 0.72 * ((p1.profile?.model?.width ?? 1) + (p2.profile?.model?.width ?? 1)) / 2;
  if (gameMode === 'training') {
    const dx = p1.root.position.x - p2.root.position.x;
    const dz = p1.root.position.z - p2.root.position.z;
    const distance = Math.hypot(dx, dz);
    if (distance < minDistance) {
      const safeDistance = Math.max(distance, 0.001);
      const nx = distance < 0.001 ? -1 : dx / safeDistance;
      const nz = distance < 0.001 ? 0 : dz / safeDistance;
      p1.root.position.x = THREE.MathUtils.clamp(p2.root.position.x + nx * minDistance, -7.2, 7.2);
      p1.root.position.z = THREE.MathUtils.clamp(p2.root.position.z + nz * minDistance, -3.2, 3.2);
    }
    return;
  }
  const firstX = p1.root.position.x;
  const firstZ = p1.root.position.z;
  const secondX = p2.root.position.x;
  const secondZ = p2.root.position.z;
  const dx = secondX - firstX;
  const dz = secondZ - firstZ;
  const distance = Math.hypot(dx, dz);
  if (distance >= minDistance) return;
  const safeDistance = Math.max(distance, 0.001);
  const push = (minDistance - distance) / 2;
  const nx = distance < 0.001 ? 1 : dx / safeDistance;
  const nz = distance < 0.001 ? 0 : dz / safeDistance;
  p1.root.position.x = THREE.MathUtils.clamp(firstX - nx * push, -7.2, 7.2);
  p1.root.position.z = THREE.MathUtils.clamp(firstZ - nz * push, -3.2, 3.2);
  p2.root.position.x = THREE.MathUtils.clamp(secondX + nx * push, -7.2, 7.2);
  p2.root.position.z = THREE.MathUtils.clamp(secondZ + nz * push, -3.2, 3.2);
}

function updateJump(fighter, dt) {
  if (fighter.jumpQueued && fighter.jumpTimer <= 0 && !roundOver) {
    fighter.jumpTimer = fighter.jumpDuration;
    fighter.jumpQueued = false;
    fighter.meter = Math.min(100, fighter.meter + 1);
  }
  if (fighter.jumpTimer > 0) {
    const progress = 1 - fighter.jumpTimer / fighter.jumpDuration;
    fighter.root.position.y = Math.sin(progress * Math.PI) * 1.55;
    fighter.jumpTimer = Math.max(0, fighter.jumpTimer - dt);
  } else {
    fighter.root.position.y = 0;
  }
}

function setFacing() {
  const dx = p2.root.position.x - p1.root.position.x;
  p1.facing = dx >= 0 ? Math.PI / 3 : -Math.PI / 3;
  p2.facing = dx >= 0 ? -Math.PI / 3 : Math.PI / 3;
  p1.root.rotation.y = p1.facing;
  p2.root.rotation.y = p2.facing;
}

function updateCpu(dt) {
  const tuning = getCpuDifficulty(cpuDifficulty);
  p2.cpuThinkTimer = Math.max(0, p2.cpuThinkTimer - dt);
  p2.blocking = p2.blockTimer > 0;

  const dx = p1.root.position.x - p2.root.position.x;
  const dz = p1.root.position.z - p2.root.position.z;
  const gap = Math.hypot(dx, dz);
  const profile = p2.profile;
  const moves = profile?.moves ?? genericMoves;
  const desiredRange = Math.max(
    tuning.preferredRange,
    (profile?.stats?.range ?? 70) > 84 ? moves.special.range * 0.62 : 0,
  );
  const rangedSpecialReady = (profile?.stats?.range ?? 70) > 84 && p2.specialCooldown <= 0;
  const approachRange = rangedSpecialReady
    ? desiredRange
    : Math.min(desiredRange, Math.max(0.9, moves.light.range - 0.5));
  let moveX = gap > approachRange + 0.24 ? Math.sign(dx) * tuning.approachSpeed : 0;
  if (rangedSpecialReady && gap < desiredRange - 0.5) {
    moveX = -Math.sign(dx) * Math.min(0.48, tuning.approachSpeed * 0.55);
  }
  const moveZ = Math.abs(dz) > 0.32 ? Math.sign(dz) * 0.48 : 0;
  cpuMovement.dx = moveX;
  cpuMovement.dz = moveZ;

  if (p2.cpuThinkTimer > 0) return cpuMovement;
  p2.cpuThinkTimer = tuning.thinkInterval;

  const threatened = Boolean(
    p1.currentAction
    && !['hit', 'dodge', 'victory'].includes(p1.currentAction.animation)
    && p1.attackTimer > 0,
  );
  const action = chooseCpuAction({
    difficulty: cpuDifficulty,
    distance: gap,
    lightRange: moves.light.range,
    heavyRange: moves.heavy.range,
    specialRange: moves.special.range,
    ultimateRange: moves.ultimate.range,
    meter: p2.meter,
    meterCost: moves.ultimate.meterCost ?? 100,
    specialReady: p2.specialCooldown <= 0,
    threatened,
    random: Math.random(),
  });

  if (action === 'dodge') startDodge(p2, p1, { x: -dx, z: -dz });
  else if (action === 'block') p2.blockTimer = Math.max(p2.blockTimer, tuning.thinkInterval * 2.2);
  else if (['light', 'heavy', 'special', 'ultimate'].includes(action)) attack(p2, p1, action);

  if (
    profile?.transformation
    && !p2.transformed
    && p2.transformCooldown <= 0
    && p2.health <= 70
    && Math.random() < (cpuDifficulty === 'easy' ? 0.04 : cpuDifficulty === 'expert' ? 0.34 : 0.18)
  ) {
    toggleTransformationFor(p2);
  }

  return cpuMovement;
}

function readGamepad() {
  try {
    const pads = navigator.getGamepads ? navigator.getGamepads() : null;
    if (!pads) return null;
    let pad = null;
    for (let index = 0; index < pads.length; index += 1) {
      if (pads[index]) {
        pad = pads[index];
        break;
      }
    }
    if (!pad) return null;
    const dead = 0.22;
    const axisX = pad.axes?.[0] || 0;
    const axisZ = pad.axes?.[1] || 0;
    const buttons = pad.buttons ?? [];
    const buttonPressed = (action) => {
      const index = progress.settings.bindings.gamepad[action];
      return Boolean(buttons[index]?.pressed);
    };
    gamepadInput.x = (buttonPressed('right') ? 1 : 0) - (buttonPressed('left') ? 1 : 0)
      || (Math.abs(axisX) > dead ? axisX : 0);
    gamepadInput.z = (buttonPressed('down') ? 1 : 0) - (buttonPressed('up') ? 1 : 0)
      || (Math.abs(axisZ) > dead ? axisZ : 0);
    gamepadInput.buttons = buttons;
    gamepadInput.buttonPressed = buttonPressed;
    return gamepadInput;
  } catch {
    // Browser Gamepad API access can fail when permission or device state changes.
    return null;
  }
}

function updateFighterTimers(fighter, dt) {
  fighter.attackCooldown = Math.max(0, fighter.attackCooldown - dt);
  fighter.specialCooldown = Math.max(0, fighter.specialCooldown - dt);
  fighter.hitFlash = Math.max(0, fighter.hitFlash - dt);
  fighter.evadeTimer = Math.max(0, fighter.evadeTimer - dt);
  fighter.dodgeCooldown = Math.max(0, fighter.dodgeCooldown - dt);
  fighter.blockTimer = Math.max(0, fighter.blockTimer - dt);
  fighter.stunTimer = Math.max(0, fighter.stunTimer - dt);
  fighter.comboTimer = Math.max(0, fighter.comboTimer - dt);
  if (fighter.comboTimer <= 0) {
    fighter.comboCount = 0;
    fighter.comboDamage = 0;
  }
  if (gameMode === 'training' && fighter === p2) {
    fighter.knockbackVelocity = 0;
  } else if (Math.abs(fighter.knockbackVelocity) > 0.03) {
    fighter.root.position.x = THREE.MathUtils.clamp(
      fighter.root.position.x + fighter.knockbackVelocity * dt,
      -7.2,
      7.2,
    );
    fighter.knockbackVelocity *= Math.exp(-7 * dt);
  } else {
    fighter.knockbackVelocity = 0;
  }
  fighter.blocking = false;
  if (fighter.currentAction && fighter.currentAction.animation !== 'victory') {
    fighter.currentAction.timer = Math.max(0, fighter.currentAction.timer - dt);
    fighter.attackTimer = fighter.currentAction.timer;
    if (fighter.currentAction.timer <= 0) fighter.currentAction = null;
  }
  if (fighter.transformed) {
    fighter.transformTimer -= dt;
    if (fighter.transformTimer <= 0) {
      fighter.transformed = false;
      fighter.transformCooldown = fighter.profile.transformation.cooldown;
      fighter.visual.setTransformation(false);
      updateFighterStatus(fighter, document.querySelector(fighter === p1 ? '#status1' : '#status2'));
      updateMeters();
    }
  } else {
    fighter.transformCooldown = Math.max(0, fighter.transformCooldown - dt);
  }
  updateJump(fighter, dt);
}

function updateFighterPose(fighter, moving = false, running = false, blocking = false) {
  const pose = fighter.poseState;
  const action = fighter.currentAction;
  pose.time = fightTime + (fighter === p2 ? 0.8 : 0);
  pose.walking = moving;
  pose.running = moving && running;
  pose.blocking = blocking;
  pose.action = action?.animation === 'victory' ? null : action?.animation ?? null;
  pose.actionProgress = action ? 1 - action.timer / action.duration : 0;
  pose.jumpHeight = fighter.root.position.y;
  pose.victory = winnerFighter === fighter;
  pose.hit = fighter.hitFlash > 0;
  pose.transformed = fighter.transformed;
  fighter.visual.updatePose(pose);
}

function update(dt) {
  if (hitStopTimer > 0) {
    hitStopTimer = Math.max(0, hitStopTimer - dt);
    return;
  }
  fightTime += dt;
  updateFighterTimers(p1, dt);
  updateFighterTimers(p2, dt);
  updateCombos();

  if (!roundOver) {
    const bindings = progress.settings.bindings;
    let p1dx = Number(isActionPressed(keys, bindings, 'p1', 'right')) - Number(isActionPressed(keys, bindings, 'p1', 'left'));
    let p1dz = Number(isActionPressed(keys, bindings, 'p1', 'down')) - Number(isActionPressed(keys, bindings, 'p1', 'up'));
    let p2dx = Number(isActionPressed(keys, bindings, 'p2', 'right')) - Number(isActionPressed(keys, bindings, 'p2', 'left'));
    let p2dz = Number(isActionPressed(keys, bindings, 'p2', 'down')) - Number(isActionPressed(keys, bindings, 'p2', 'up'));

    const pad = readGamepad();
    if (pad) {
      p1dx = THREE.MathUtils.clamp(p1dx + pad.x, -1, 1);
      p1dz = THREE.MathUtils.clamp(p1dz + pad.z, -1, 1);
      const buttonPressed = pad.buttonPressed;
      if (buttonPressed('light')) attack(p1, p2, 'light');
      if (buttonPressed('heavy')) attack(p1, p2, 'heavy');
      if (buttonPressed('block')) p1.blocking = true;
      if (buttonPressed('special')) attack(p1, p2, 'special');
      const jumpPressed = buttonPressed('jump');
      const ultimatePressed = buttonPressed('ultimate');
      const transformPressed = buttonPressed('transform');
      const dodgePressed = buttonPressed('dodge');
      if (jumpPressed && !gamepadJumpWasPressed) p1.jumpQueued = true;
      if (ultimatePressed && !gamepadUltimateWasPressed) attack(p1, p2, 'ultimate');
      if (transformPressed && !gamepadTransformWasPressed) toggleTransformationFor(p1);
      if (dodgePressed && !gamepadDodgeWasPressed) startDodge(p1, p2, { x: pad.x, z: pad.z });
      gamepadJumpWasPressed = jumpPressed;
      gamepadUltimateWasPressed = ultimatePressed;
      gamepadTransformWasPressed = transformPressed;
      gamepadDodgeWasPressed = dodgePressed;
    } else {
      gamepadJumpWasPressed = false;
      gamepadUltimateWasPressed = false;
      gamepadTransformWasPressed = false;
      gamepadDodgeWasPressed = false;
    }

    p1.blocking = p1.blocking || isActionPressed(keys, bindings, 'p1', 'block');
    if (isActionPressed(keys, bindings, 'p1', 'light')) attack(p1, p2, 'light');
    if (isActionPressed(keys, bindings, 'p1', 'heavy')) attack(p1, p2, 'heavy');
    if (isActionPressed(keys, bindings, 'p1', 'special')) attack(p1, p2, 'special');

    if (gameMode === 'training') {
      p2dx = 0;
      p2dz = 0;
      p2.blocking = false;
    } else if (cpuMode) {
      const cpuInput = updateCpu(dt);
      p2dx = cpuInput.dx;
      p2dz = cpuInput.dz;
    } else {
      p2.blocking = isActionPressed(keys, bindings, 'p2', 'block') || p2.blockTimer > 0;
      if (isActionPressed(keys, bindings, 'p2', 'light')) attack(p2, p1, 'light');
      if (isActionPressed(keys, bindings, 'p2', 'heavy')) attack(p2, p1, 'heavy');
      if (isActionPressed(keys, bindings, 'p2', 'special')) attack(p2, p1, 'special');
    }

    const runP1 = (isActionPressed(keys, bindings, 'p1', 'run') || Boolean(pad?.buttonPressed('run')))
      && (Math.abs(p1dx) + Math.abs(p1dz) > 0);
    const distanceForRun = Math.hypot(p1.root.position.x - p2.root.position.x, p1.root.position.z - p2.root.position.z);
    const runP2 = (isActionPressed(keys, bindings, 'p2', 'run') || (cpuMode && distanceForRun > 4.4))
      && (Math.abs(p2dx) + Math.abs(p2dz) > 0);
    const moving1 = moveFighter(p1, p1dx, p1dz, dt, runP1);
    const moving2 = moveFighter(p2, p2dx, p2dz, dt, runP2);
    resolveFighterCollision();
    setFacing();
    updateFighterPose(p1, moving1, runP1, p1.blocking);
    updateFighterPose(p2, moving2, runP2, p2.blocking);
  } else {
    updateFighterPose(p1);
    updateFighterPose(p2);
  }

  if (roundOver && !gameOver) {
    roundTransitionTimer = Math.max(0, roundTransitionTimer - dt);
    if (roundTransitionTimer <= 0) {
      round += 1;
      resetRound();
    }
  }

  updateAttackEffects(dt);
  cinematicTimer = Math.max(0, cinematicTimer - dt);
  impactShakeTimer = Math.max(0, impactShakeTimer - dt);
  if (impactShakeTimer <= 0) impactShakeStrength = 0;
  const midX = (p1.root.position.x + p2.root.position.x) / 2;
  const separation = Math.abs(p1.root.position.x - p2.root.position.x);
  const zoom = cinematicTimer > 0 ? 10.6 : 13.5 + separation * 0.28;
  const cinematicShake = cinematicTimer > 0 ? Math.sin(fightTime * 48) * 0.045 : 0;
  const hitShake = impactShakeTimer > 0
    ? Math.sin(fightTime * 78) * impactShakeStrength * (impactShakeTimer / 0.18)
    : 0;
  const shake = cinematicShake + hitShake;
  camera.position.x += (midX * 0.32 + shake - camera.position.x) * Math.min(1, dt * (cinematicTimer > 0 ? 5 : 2.8));
  camera.position.z += (zoom - camera.position.z) * Math.min(1, dt * (cinematicTimer > 0 ? 5 : 2.0));
  camera.position.y += ((cinematicTimer > 0 ? 6.6 : 7.2) - camera.position.y) * Math.min(1, dt * 2.0);
  camera.lookAt(midX, cinematicTimer > 0 ? 1.5 : 1.25, 0);
}

function animate(time) {
  requestAnimationFrame(animate);
  const dt = Math.min((time - lastTime) / 1000 || 0, 0.08);
  lastTime = time;
  if (running && !paused) update(dt);
  if (messageTimer > 0) {
    messageTimer -= dt;
    if (messageTimer <= 0) message.classList.remove('show');
  }
  if (!(running && !paused) && time - lastRenderTime < staticRenderInterval) return;
  lastRenderTime = time;
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);

function applySelectedFighter(fighter, pick, nameElement, statusElement, label) {
  const { universe, character } = pick;
  fighter.visual?.dispose();
  fighter.profile = character.combatProfile ?? null;
  fighter.universeName = universe.name;
  fighter.playerLabel = label;
  fighter.name = character.name.toUpperCase();
  fighter.visual = createFighterVisual(fighter.root, {
    profile: fighter.profile,
    color: colorAsHex(character.color),
    accentColor: colorAsHex(character.accentColor),
  });
  nameElement.textContent = character.name;
  updateFighterStatus(fighter, statusElement);
}

function launchArena(playerOnePick, playerTwoPick, mode = gameMode) {
  if (!playerOnePick || !playerTwoPick) return false;
  gameMode = mode;
  setActiveArena(progress.settings.arenaId ?? DEFAULT_ARENA_ID);
  cpuMode = mode !== 'training';
  applySelectedFighter(p1, playerOnePick, fighterOneNameEl, document.querySelector('#status1'), 'PLAYER 1');
  const playerTwoLabel = mode === 'training'
    ? 'TRAINING DUMMY'
    : `PLAYER 2 / CPU · ${getCpuDifficulty(cpuDifficulty).label}`;
  applySelectedFighter(p2, playerTwoPick, fighterTwoNameEl, document.querySelector('#status2'), playerTwoLabel);
  activeModeLabelElement.textContent = mode === 'arcade'
    ? `ARCADE · WAVE ${modeSession?.wave ?? progress.arcade.currentWave}/5`
    : mode === 'story'
      ? 'STORY'
      : mode === 'training'
        ? 'TRAINING'
        : mode === 'tournament'
          ? `TOURNAMENT · ${bracketRoundName(modeSession?.bracket?.currentRound ?? 0)}`
          : 'VERSUS';
  activeArenaLabelElement.textContent = ARENAS.find((arena) => arena.id === activeArena.id)?.name ?? 'ARENA';
  running = true;
  paused = false;
  startScreen.classList.add('hidden');
  universeScreen.classList.add('hidden');
  characterScreen.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  modeDialogue.root.classList.add('hidden');
  hud.classList.remove('hidden');
  controls.classList.remove('hidden');
  refreshControlHelp();
  trainingPanel.classList.toggle('hidden', mode !== 'training');
  resetFight();
  showToast(mode === 'training'
    ? 'TRAINING DUMMY · MOVE DEMONSTRATIONS READY'
    : `CPU · ${getCpuDifficulty(cpuDifficulty).label.toUpperCase()} · PRESS V FOR LOCAL KEYBOARD VERSUS`);
  return true;
}

function begin() {
  if (gameMode !== 'versus' || !selection.playerOne || !selection.playerTwo) return;
  modeSession = { mode: 'versus' };
  launchArena(selection.playerOne, selection.playerTwo, 'versus');
}

const ARCADE_WAVE_COUNT = 5;

function modeDifficultyForWave(wave) {
  return ['easy', 'normal', 'hard', 'hard', 'expert'][wave - 1] ?? 'expert';
}

function getArcadeOpponent(wave, playerCharacterId) {
  const start = (wave * 37 + 19) % arcadeOpponents.length;
  for (let offset = 0; offset < arcadeOpponents.length; offset += 1) {
    const character = arcadeOpponents[(start + offset) % arcadeOpponents.length];
    if (character.id !== playerCharacterId) return findCharacterPick(character.id);
  }
  return null;
}

function getStoryOpponent(chapter, playerCharacterId) {
  const preferred = findCharacterPick(chapter.opponentId);
  if (preferred?.character.id !== playerCharacterId) return preferred;
  return preferred?.universe.characters
    .filter((character) => character.id !== playerCharacterId)
    .map((character) => ({ universe: preferred.universe, character }))[0]
    ?? arcadeOpponents.map((character) => findCharacterPick(character.id)).find((pick) => pick?.character.id !== playerCharacterId)
    ?? null;
}

function bracketRoundName(roundIndex) {
  return ['QUARTERFINAL', 'SEMIFINAL', 'FINAL'][roundIndex] ?? 'TOURNAMENT';
}

function describeTournamentBracket(bracket) {
  const nameFor = (characterId) => findCharacterPick(characterId)?.character.name ?? 'Unknown fighter';
  return bracket.rounds.map((round, roundIndex) => {
    const lines = round.map((match, matchIndex) => {
      const isPlayerMatch = match.aId === bracket.playerId || match.bId === bracket.playerId;
      const result = match.winnerId ? ` · ${nameFor(match.winnerId)} advances` : isPlayerMatch ? ' · YOUR MATCH' : ' · pending';
      return `${roundIndex + 1}.${matchIndex + 1}  ${nameFor(match.aId)} vs ${nameFor(match.bId)}${result}`;
    });
    return `${bracketRoundName(roundIndex)}\n${lines.join('\n')}`;
  }).join('\n\n');
}

async function loadAnimeRoster() {
  if (animeUniverses.length > 0) return true;
  if (!rosterLoadPromise) {
    rosterLoadPromise = import('./src/data/animeRoster.js')
      .then((roster) => {
        animeUniverses = roster.animeUniverses;
        totalCharacterSlots = roster.totalCharacterSlots;
        getAnimeUniverse = roster.getAnimeUniverse;
        arcadeOpponents = animeUniverses.flatMap((universe) => universe.characters);
        return true;
      })
      .catch((error) => {
        console.error('The local anime roster could not be loaded.', error);
        rosterLoadPromise = null;
        showToast('LOCAL ANIME ROSTER FAILED TO LOAD');
        return false;
      });
  }
  return rosterLoadPromise;
}

async function startSelectedMode(mode) {
  if (!['versus', 'arcade', 'story', 'training', 'tournament'].includes(mode) || modeSelectionLoadPending) return;
  modeSelectionLoadPending = true;
  const rosterReady = await loadAnimeRoster();
  modeSelectionLoadPending = false;
  if (!rosterReady) return;
  gameMode = mode;
  cpuDifficulty = progress.settings.cpuDifficulty;
  cpuDifficultySelect.value = cpuDifficulty;
  selectedArenaId = progress.settings.arenaId ?? DEFAULT_ARENA_ID;
  progress.settings.lastMode = mode;
  persistProgress();
  selection.step = 1;
  selection.primaryUniverseId = null;
  selection.crossoverUniverseId = null;
  selection.opponentMode = 'same';
  selection.showCrossoverGrid = false;
  selection.playerOne = null;
  selection.playerTwo = null;

  if (mode === 'arcade' && progress.arcade.currentWave > 1 && progress.arcade.playerCharacterId) {
    const pick = findCharacterPick(progress.arcade.playerCharacterId);
    if (pick) {
      startArcadeRun(pick, { resume: true });
      return;
    }
  }
  if (mode === 'story' && !progress.story.completed && progress.story.chapter > 0 && progress.story.playerCharacterId) {
    const pick = findCharacterPick(progress.story.playerCharacterId);
    if (pick) {
      startStoryChapter(pick, progress.story.chapter);
      return;
    }
  }
  if (mode === 'tournament' && progress.tournament.active) {
    resumeTournament();
    return;
  }

  showUniverseSelection();
}

function beginSinglePlayerMode() {
  const pick = selection.playerOne;
  if (!pick || gameMode === 'versus') return;
  if (gameMode === 'arcade') {
    startArcadeRun(pick);
  } else if (gameMode === 'story') {
    const chapterIndex = progress.story.completed ? 0 : progress.story.chapter;
    progress.story.chapter = chapterIndex;
    progress.story.completed = false;
    progress.story.playerCharacterId = pick.character.id;
    persistProgress();
    startStoryChapter(pick, chapterIndex);
  } else if (gameMode === 'training') {
    const dummy = pick.universe.characters.find((character) => character.id !== pick.character.id)
      ?? arcadeOpponents.find((character) => character.id !== pick.character.id);
    const dummyPick = dummy
      ? { universe: findCharacterPick(dummy.id).universe, character: dummy }
      : null;
    if (!dummyPick) return;
    modeSession = { mode: 'training', playerPick: pick, dummyPick };
    trainingLastDamage = 0;
    trainingTotalDamage = 0;
    trainingLastMove = '';
    trainingMoveNameElement.textContent = 'Choose a move to demonstrate';
    trainingMoveDescriptionElement.textContent = 'The opponent stays still. Attacks and damage work normally.';
    updateTrainingDamage();
    launchArena(pick, dummyPick, 'training');
  } else if (gameMode === 'tournament') {
    startTournament(pick);
  }
}

function startArcadeRun(playerPick, { resume = false } = {}) {
  if (!playerPick) return;
  if (!resume) {
    progress.arcade.runs += 1;
    progress.arcade.currentWave = 1;
    progress.arcade.playerCharacterId = playerPick.character.id;
  }
  persistProgress();
  startArcadeWave(resume ? progress.arcade.currentWave : 1, playerPick);
}

function startArcadeWave(wave, playerPick = modeSession?.playerPick) {
  if (!playerPick || wave < 1 || wave > ARCADE_WAVE_COUNT) returnToModeMenu();
  else {
    cpuDifficulty = modeDifficultyForWave(wave);
    modeSession = { mode: 'arcade', wave, playerPick };
    progress.arcade.currentWave = wave;
    progress.arcade.playerCharacterId = playerPick.character.id;
    persistProgress();
    const opponent = getArcadeOpponent(wave, playerPick.character.id);
    if (!opponent) returnToModeMenu();
    else {
      launchArena(playerPick, opponent, 'arcade');
      announce(`ARCADE WAVE ${wave} OF ${ARCADE_WAVE_COUNT}`, 1.4);
    }
  }
}

function startStoryChapter(playerPick, chapterIndex) {
  const chapter = storyChapters[chapterIndex];
  if (!chapter || !playerPick) {
    returnToModeMenu();
    return;
  }
  const opponent = getStoryOpponent(chapter, playerPick.character.id);
  if (!opponent) returnToModeMenu();
  else {
    cpuDifficulty = chapter.difficulty;
    modeSession = { mode: 'story', chapterIndex, playerPick };
    progress.story.playerCharacterId = playerPick.character.id;
    persistProgress();
    launchArena(playerPick, opponent, 'story');
    showModeDialogue({
      eyebrow: `ORIGINAL STORY · CHAPTER ${chapterIndex + 1} · ${chapter.role.toUpperCase()}`,
      title: chapter.title,
      body: chapter.intro,
      details: `RIVAL: ${opponent.character.name} · REWARD: ${chapter.reward}`,
      continueLabel: 'BEGIN CHAPTER',
      onContinue: () => { paused = false; },
    });
  }
}

function startTournament(playerPick) {
  try {
    const bracket = createTournament(playerPick.character.id, arcadeOpponents);
    progress.tournament.active = bracket;
    progress.tournament.lastWinnerId = null;
    persistProgress();
    modeSession = { mode: 'tournament', playerPick, bracket };
    startTournamentMatch();
  } catch (error) {
    showToast(error.message);
    returnToModeMenu();
  }
}

function resumeTournament() {
  const bracket = progress.tournament.active;
  const playerPick = bracket ? findCharacterPick(bracket.playerId) : null;
  if (!bracket || !playerPick) {
    progress.tournament.active = null;
    persistProgress();
    showUniverseSelection();
    return;
  }
  modeSession = { mode: 'tournament', playerPick, bracket };
  startTournamentMatch();
}

function startTournamentMatch() {
  const bracket = modeSession?.bracket;
  const match = getCurrentTournamentMatch(bracket);
  if (!match) {
    returnToModeMenu();
    return;
  }
  const opponentId = match.aId === bracket.playerId ? match.bId : match.aId;
  const opponent = findCharacterPick(opponentId);
  if (!opponent) {
    progress.tournament.active = null;
    persistProgress();
    returnToModeMenu();
    return;
  }
  cpuDifficulty = ['normal', 'hard', 'expert'][bracket.currentRound] ?? 'expert';
  launchArena(modeSession.playerPick, opponent, 'tournament');
  showModeDialogue({
    eyebrow: `LOCAL TOURNAMENT · ${bracketRoundName(bracket.currentRound)}`,
    title: `Round ${bracket.currentRound + 1} of 3`,
    body: `${modeSession.playerPick.character.name} faces ${opponent.character.name}. Non-player matches are settled locally from fighter ratings.`,
    details: describeTournamentBracket(bracket),
    continueLabel: 'BEGIN MATCH',
    onContinue: () => { paused = false; },
  });
}

function updateTrainingDamage() {
  trainingDamageElement.textContent = `LAST HIT ${trainingLastDamage} · TOTAL ${trainingTotalDamage}${trainingLastMove ? ` · ${trainingLastMove.toUpperCase()}` : ''}`;
}

function resetTrainingDummy() {
  if (gameMode !== 'training') return;
  p2.health = 100;
  p2.meter = 25;
  p2.blocking = false;
  p2.stunTimer = 0;
  p2.knockbackVelocity = 0;
  p2.root.position.set(3.2, 0, 0);
  trainingLastDamage = 0;
  trainingTotalDamage = 0;
  updateHealth();
  updateMeters();
  updateTrainingDamage();
  showToast('TRAINING DUMMY RESET');
}

function resetTrainingSession() {
  if (gameMode !== 'training') return;
  trainingLastDamage = 0;
  trainingTotalDamage = 0;
  trainingLastMove = '';
  resetFight();
  trainingMoveNameElement.textContent = 'Choose a move to demonstrate';
  trainingMoveDescriptionElement.textContent = 'The opponent stays still. Attacks and damage work normally.';
  updateTrainingDamage();
  showToast('TRAINING SESSION RESET');
}

function demonstrateTrainingMove(type) {
  if (!running || gameMode !== 'training') return;
  const move = p1.profile?.moves?.[type];
  if (!move) return;
  trainingLastMove = type;
  trainingMoveNameElement.textContent = move.name;
  trainingMoveDescriptionElement.textContent = move.description;
  if (type === 'ultimate') {
    p1.meter = 100;
    updateMeters();
  }
  if (type === 'special') p1.specialCooldown = 0;
  attack(p1, p2, type);
  updateTrainingDamage();
}

modeButtons.forEach((button) => {
  button.addEventListener('click', () => startSelectedMode(button.dataset.gameMode));
});
settingsOpenButton.addEventListener('click', () => openSettings('start'));
settingsPauseOpenButton.addEventListener('click', () => openSettings('pause'));
settingsBackButton.addEventListener('click', closeSettings);
musicVolumeInput.addEventListener('input', () => {
  const musicVolume = Number(musicVolumeInput.value);
  updateLocalSettings({ musicVolume });
  musicVolumeValue.value = `${Math.round(musicVolume * 100)}%`;
});
effectsVolumeInput.addEventListener('input', () => {
  const effectsVolume = Number(effectsVolumeInput.value);
  updateLocalSettings({ effectsVolume });
  effectsVolumeValue.value = `${Math.round(effectsVolume * 100)}%`;
});
musicMuteButton.addEventListener('click', () => updateLocalSettings({ musicMuted: !progress.settings.musicMuted }));
effectsMuteButton.addEventListener('click', () => updateLocalSettings({ effectsMuted: !progress.settings.effectsMuted }));
renderQualitySelect.addEventListener('change', () => {
  renderQuality = renderQualitySelect.value;
  updateLocalSettings({ quality: renderQuality });
  applyRenderQuality();
});
document.querySelector('#back-to-title').addEventListener('click', () => {
  universeScreen.classList.add('hidden');
  startScreen.classList.remove('hidden');
  refreshModeMenu();
});
universeGrid.addEventListener('click', (event) => {
  const card = event.target.closest('[data-universe-id]');
  if (card) choosePrimaryUniverse(card.dataset.universeId);
});
opponentUniverseGrid.addEventListener('click', (event) => {
  const card = event.target.closest('[data-crossover-universe]');
  if (card) chooseCrossoverUniverse(card.dataset.crossoverUniverse);
});
characterGrid.addEventListener('click', (event) => {
  const card = event.target.closest('[data-character-id]');
  if (card) chooseCharacter(card.dataset.characterId);
});
selectionElements.universeSearch.addEventListener('input', showUniverseSelection);
selectionElements.characterSearch.addEventListener('input', renderSelectionScreen);
selectionElements.opponentUniverseSearch.addEventListener('input', renderSelectionScreen);
document.querySelectorAll('[data-opponent-mode]').forEach((button) => {
  button.addEventListener('click', () => {
    selection.opponentMode = button.dataset.opponentMode;
    selection.crossoverUniverseId = null;
      selection.showCrossoverGrid = selection.opponentMode === 'crossover';
    selection.playerTwo = null;
    selectionElements.characterSearch.value = '';
    selectionElements.opponentUniverseSearch.value = '';
    renderSelectionScreen();
  });
});
selectionElements.changeOpponentUniverse.addEventListener('click', () => {
  selection.showCrossoverGrid = true;
  selection.playerTwo = null;
  selectionElements.characterSearch.value = '';
  renderSelectionScreen();
});
selectionElements.selectionBack.addEventListener('click', () => {
  if (selection.step === 2) {
    selection.step = 1;
    selection.playerTwo = null;
    selection.opponentMode = 'same';
    selection.crossoverUniverseId = null;
    selection.showCrossoverGrid = false;
    selectionElements.characterSearch.value = '';
    renderSelectionScreen();
    return;
  }
  characterScreen.classList.add('hidden');
  showUniverseSelection();
});
selectionElements.selectionNext.addEventListener('click', () => {
  if (!selection.playerOne) return;
  if (gameMode !== 'versus') {
    showArenaSelection();
    return;
  }
  selection.step = 2;
  selection.playerTwo = null;
  selection.opponentMode = 'same';
  selection.crossoverUniverseId = null;
  selection.showCrossoverGrid = false;
  selectionElements.characterSearch.value = '';
  selectionElements.opponentUniverseSearch.value = '';
  renderSelectionScreen();
});
selectionElements.launchFight.addEventListener('click', showArenaSelection);
arenaGrid.addEventListener('click', (event) => {
  const card = event.target.closest('[data-arena-id]');
  if (!card) return;
  selectedArenaId = card.dataset.arenaId;
  renderArenaSelection();
});
arenaBackButton.addEventListener('click', leaveArenaSelection);
arenaStartButton.addEventListener('click', beginSelectedArena);
cpuDifficultySelect.addEventListener('change', () => {
  cpuDifficulty = cpuDifficultySelect.value;
  progress.settings.cpuDifficulty = cpuDifficulty;
  persistProgress();
  if (gameMode === 'versus' && cpuMode && running) {
    p2.playerLabel = `PLAYER 2 / CPU · ${getCpuDifficulty(cpuDifficulty).label}`;
    updateFighterStatus(p2, document.querySelector('#status2'));
  }
});
resetProgressButton.addEventListener('click', () => {
  if (!window.confirm('Reset local progress? This deletes saved records, unlocked rewards, story progress, and the active tournament on this browser.')) return;
  const result = resetProgress(browserStorage, { confirmed: true });
  if (result.ok) {
    progress = result.progress;
    progressReadOnly = false;
    progressWarning = null;
    cpuDifficulty = progress.settings.cpuDifficulty;
    cpuDifficultySelect.value = cpuDifficulty;
    renderQuality = progress.settings.quality;
    selectedArenaId = progress.settings.arenaId;
    audioManager.setSettings(progress.settings);
    applyRenderQuality();
    setActiveArena(selectedArenaId);
    persistProgress();
    showToast('LOCAL PROGRESS RESET');
  } else {
    progressWarning = result.error === 'unavailable' ? 'unavailable' : 'reset-failed';
    refreshModeMenu();
  }
});
document.querySelectorAll('[data-training-move]').forEach((button) => {
  button.addEventListener('click', () => demonstrateTrainingMove(button.dataset.trainingMove));
});
document.querySelector('#training-reset-dummy').addEventListener('click', resetTrainingDummy);
document.querySelector('#training-reset-session').addEventListener('click', resetTrainingSession);
document.querySelector('#training-exit').addEventListener('click', returnToModeMenu);
modeDialogue.continue.addEventListener('click', () => {
  const onContinue = modeContinueAction;
  hideModeDialogue();
  onContinue?.();
});
modeDialogue.menu.addEventListener('click', returnToModeMenu);
document.querySelector('#resume-button').addEventListener('click', () => {
  paused = false;
  pauseScreen.classList.add('hidden');
});
document.querySelector('#restart-button').addEventListener('click', () => {
  paused = false;
  pauseScreen.classList.add('hidden');
  modeDialogue.root.classList.add('hidden');
  if (gameMode === 'training') resetTrainingSession();
  else resetFight();
});
document.querySelector('#change-fighters-button').addEventListener('click', () => {
  running = false;
  paused = false;
  keys.clear();
  pauseScreen.classList.add('hidden');
  modeDialogue.root.classList.add('hidden');
  hud.classList.add('hidden');
  controls.classList.add('hidden');
  trainingPanel.classList.add('hidden');
  selection.primaryUniverseId = null;
  selection.step = 1;
  selection.playerOne = null;
  selection.playerTwo = null;
  showUniverseSelection();
});
document.querySelector('#mode-menu-button').addEventListener('click', returnToModeMenu);

addEventListener('pointerdown', () => audioManager.unlock(), { once: true });
addEventListener('keydown', () => audioManager.unlock(), { once: true });
addEventListener('pagehide', (event) => {
  audioManager.destroy();
  if (event.persisted) return;
  activeArena.dispose();
  p1.visual?.dispose();
  p2.visual?.dispose();
  renderer.dispose();
}, { once: true });
settingsScreen.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.stopPropagation();
    closeSettings();
  }
});

addEventListener('keydown', (event) => {
  if (bindingCapture) {
    event.preventDefault();
    event.stopPropagation();
    if (event.key === 'Escape') {
      stopBindingCapture();
      bindingStatusElement.textContent = 'Binding capture cancelled.';
    } else if (!event.repeat) {
      saveCapturedBinding(event.code);
    }
    return;
  }
  if (event.target instanceof Element && event.target.closest('input, textarea, select')) return;
  const key = event.key.toLowerCase();
  const code = event.code?.toLowerCase();
  if (key === 'escape' && !settingsScreen.classList.contains('hidden')) {
    closeSettings();
    return;
  }
  const bindings = progress.settings.bindings;
  const p1Action = KEYBOARD_ACTIONS.find(({ id }) => bindings.keyboard.p1[id]?.toLowerCase() === code)?.id;
  const p2Action = KEYBOARD_ACTIONS.find(({ id }) => bindings.keyboard.p2[id]?.toLowerCase() === code)?.id;
  if (running && (p1Action || p2Action) && ['up', 'down', 'left', 'right', 'jump'].includes(p1Action ?? p2Action)) event.preventDefault();
  keys.add(key);
  if (code) keys.add(code);
  if (running && !paused && !event.repeat) {
    if (p1Action === 'jump') p1.jumpQueued = true;
    if (p2Action === 'jump' && !cpuMode) p2.jumpQueued = true;
    if (p1Action === 'dodge') startDodge(p1, p2, {
      x: Number(isActionPressed(keys, bindings, 'p1', 'right')) - Number(isActionPressed(keys, bindings, 'p1', 'left')),
      z: Number(isActionPressed(keys, bindings, 'p1', 'down')) - Number(isActionPressed(keys, bindings, 'p1', 'up')),
    });
    if (p2Action === 'dodge' && !cpuMode) startDodge(p2, p1, {
      x: Number(isActionPressed(keys, bindings, 'p2', 'right')) - Number(isActionPressed(keys, bindings, 'p2', 'left')),
      z: Number(isActionPressed(keys, bindings, 'p2', 'down')) - Number(isActionPressed(keys, bindings, 'p2', 'up')),
    });
    if (p1Action === 'ultimate') attack(p1, p2, 'ultimate');
    if (p1Action === 'transform') toggleTransformationFor(p1);
    if (p2Action === 'ultimate' && !cpuMode) attack(p2, p1, 'ultimate');
    if (p2Action === 'transform' && !cpuMode) toggleTransformationFor(p2);
  }
  if (key === 'escape' && running) {
    if (!modeDialogue.root.classList.contains('hidden')) return;
    paused = !paused;
    pauseScreen.classList.toggle('hidden', !paused);
  }
  if (key === 'r' && running && modeDialogue.root.classList.contains('hidden')) {
    modeDialogue.root.classList.add('hidden');
    paused = false;
    if (gameMode === 'training') resetTrainingSession();
    else resetFight();
  }
  if (key === 'v' && running && gameMode === 'versus') {
    cpuMode = !cpuMode;
    if (selection.playerTwo) {
      p2.playerLabel = cpuMode ? `PLAYER 2 / CPU · ${getCpuDifficulty(cpuDifficulty).label}` : 'PLAYER 2';
      updateFighterStatus(p2, document.querySelector('#status2'));
    }
    showToast(cpuMode ? 'CPU OPPONENT' : 'LOCAL PLAYER 2');
  }
});
addEventListener('keyup', (event) => {
  keys.delete(event.key.toLowerCase());
  keys.delete(event.code.toLowerCase());
});
addEventListener('blur', () => keys.clear());

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  applyRenderQuality();
});

addEventListener('gamepadconnected', (event) => showToast(`CONTROLLER CONNECTED: ${event.gamepad.id}`));
addEventListener('gamepaddisconnected', () => showToast('CONTROLLER DISCONNECTED'));

cpuDifficultySelect.value = cpuDifficulty;
renderQuality = progress.settings.quality;
selectedArenaId = progress.settings.arenaId;
audioManager.setSettings(progress.settings);
refreshSettingsScreen();
refreshModeMenu();
