import { createDefaultBindings, normalizeBindings } from './controlBindings.js';

export const SAVE_KEY = 'anime-universe-kombat.progress';
export const SAVE_BACKUP_KEY = 'anime-universe-kombat.progress.recovery';
export const SAVE_VERSION = 1;
export const CPU_DIFFICULTY_OPTIONS = Object.freeze(['easy', 'normal', 'hard', 'expert']);
export const GAME_MODE_OPTIONS = Object.freeze(['versus', 'arcade', 'story', 'training', 'tournament']);
export const ARENA_ID_OPTIONS = Object.freeze(['rift-dojo', 'lantern-district', 'crystal-orbit']);
export const RENDER_QUALITY_OPTIONS = Object.freeze(['performance', 'balanced', 'detail']);

const asCount = (value, fallback = 0, max = 1_000_000) => (
  Number.isFinite(value) ? Math.max(0, Math.min(max, Math.floor(value))) : fallback
);

export function createDefaultProgress() {
  return {
    version: SAVE_VERSION,
    settings: {
      cpuDifficulty: 'normal',
      lastMode: 'versus',
      arenaId: 'rift-dojo',
      musicVolume: 0.2,
      effectsVolume: 0.55,
      musicMuted: false,
      effectsMuted: false,
      quality: 'balanced',
      bindings: createDefaultBindings(),
    },
    records: { versusWins: 0, arcadeWins: 0, storyWins: 0, tournamentWins: 0 },
    arcade: {
      bestWave: 0,
      completedRuns: 0,
      runs: 0,
      tokens: 0,
      currentWave: 1,
      playerCharacterId: null,
    },
    story: { chapter: 0, completed: false, unlockedChapters: 1, playerCharacterId: null },
    tournament: { wins: 0, active: null, lastWinnerId: null },
    unlocks: [],
  };
}

function isValidTournament(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  if (typeof value.playerId !== 'string' || !Array.isArray(value.entrants) || value.entrants.length !== 8) return false;
  if (new Set(value.entrants).size !== 8 || !value.entrants.every((id) => typeof id === 'string')) return false;
  if (!value.entrants.includes(value.playerId) || !Array.isArray(value.rounds) || value.rounds.length > 3) return false;
  if (!Number.isInteger(value.currentRound) || value.currentRound < 0 || value.currentRound > 2) return false;
  if (value.rounds.some((round, index) => (
    !Array.isArray(round)
    || round.length !== 4 / (2 ** index)
    || round.some((match) => (
      !match
      || !value.entrants.includes(match.aId)
      || !value.entrants.includes(match.bId)
      || (match.winnerId !== null && match.winnerId !== match.aId && match.winnerId !== match.bId)
    ))
  ))) return false;
  return value.championId === null || value.entrants.includes(value.championId);
}

function normalizeProgress(value) {
  const defaults = createDefaultProgress();
  let repaired = false;
  const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const settings = source.settings && typeof source.settings === 'object' ? source.settings : {};
  const records = source.records && typeof source.records === 'object' ? source.records : {};
  const arcade = source.arcade && typeof source.arcade === 'object' ? source.arcade : {};
  const story = source.story && typeof source.story === 'object' ? source.story : {};
  const tournament = source.tournament && typeof source.tournament === 'object' ? source.tournament : {};
  const unlocks = Array.isArray(source.unlocks) ? source.unlocks : [];

  if (!CPU_DIFFICULTY_OPTIONS.includes(settings.cpuDifficulty)) repaired ||= settings.cpuDifficulty !== undefined;
  if (!GAME_MODE_OPTIONS.includes(settings.lastMode)) repaired ||= settings.lastMode !== undefined;
  if (!ARENA_ID_OPTIONS.includes(settings.arenaId)) repaired ||= settings.arenaId !== undefined;
  if (!RENDER_QUALITY_OPTIONS.includes(settings.quality)) repaired ||= settings.quality !== undefined;
  if (settings.musicVolume !== undefined && (!Number.isFinite(settings.musicVolume) || settings.musicVolume < 0 || settings.musicVolume > 1)) repaired = true;
  if (settings.effectsVolume !== undefined && (!Number.isFinite(settings.effectsVolume) || settings.effectsVolume < 0 || settings.effectsVolume > 1)) repaired = true;
  if (settings.musicMuted !== undefined && typeof settings.musicMuted !== 'boolean') repaired = true;
  if (settings.effectsMuted !== undefined && typeof settings.effectsMuted !== 'boolean') repaired = true;
  if (settings.bindings !== undefined && JSON.stringify(normalizeBindings(settings.bindings)) !== JSON.stringify(settings.bindings)) repaired = true;
  if (!isValidTournament(tournament.active) && tournament.active != null) repaired = true;
  if (source.version !== SAVE_VERSION) repaired = true;

  const normalized = {
    version: SAVE_VERSION,
    settings: {
      cpuDifficulty: CPU_DIFFICULTY_OPTIONS.includes(settings.cpuDifficulty) ? settings.cpuDifficulty : defaults.settings.cpuDifficulty,
      lastMode: GAME_MODE_OPTIONS.includes(settings.lastMode) ? settings.lastMode : defaults.settings.lastMode,
      arenaId: ARENA_ID_OPTIONS.includes(settings.arenaId) ? settings.arenaId : defaults.settings.arenaId,
      musicVolume: Number.isFinite(settings.musicVolume) ? Math.max(0, Math.min(1, settings.musicVolume)) : defaults.settings.musicVolume,
      effectsVolume: Number.isFinite(settings.effectsVolume) ? Math.max(0, Math.min(1, settings.effectsVolume)) : defaults.settings.effectsVolume,
      musicMuted: typeof settings.musicMuted === 'boolean' ? settings.musicMuted : defaults.settings.musicMuted,
      effectsMuted: typeof settings.effectsMuted === 'boolean' ? settings.effectsMuted : defaults.settings.effectsMuted,
      quality: RENDER_QUALITY_OPTIONS.includes(settings.quality) ? settings.quality : defaults.settings.quality,
      bindings: normalizeBindings(settings.bindings),
    },
    records: {
      versusWins: asCount(records.versusWins),
      arcadeWins: asCount(records.arcadeWins),
      storyWins: asCount(records.storyWins),
      tournamentWins: asCount(records.tournamentWins),
    },
    arcade: {
      bestWave: asCount(arcade.bestWave, 0, 5),
      completedRuns: asCount(arcade.completedRuns),
      runs: asCount(arcade.runs),
      tokens: asCount(arcade.tokens),
      currentWave: Math.max(1, Math.min(5, asCount(arcade.currentWave, 1, 5))),
      playerCharacterId: typeof arcade.playerCharacterId === 'string' ? arcade.playerCharacterId.slice(0, 120) : null,
    },
    story: {
      chapter: asCount(story.chapter, 0, 5),
      completed: story.completed === true,
      unlockedChapters: Math.max(1, Math.min(6, asCount(story.unlockedChapters, 1, 6))),
      playerCharacterId: typeof story.playerCharacterId === 'string' ? story.playerCharacterId.slice(0, 120) : null,
    },
    tournament: {
      wins: asCount(tournament.wins),
      active: isValidTournament(tournament.active) ? structuredClone(tournament.active) : null,
      lastWinnerId: typeof tournament.lastWinnerId === 'string' ? tournament.lastWinnerId.slice(0, 120) : null,
    },
    unlocks: [...new Set(unlocks.filter((item) => typeof item === 'string').map((item) => item.slice(0, 80)))].slice(0, 64),
  };

  if (
    !records.versusWins && !records.arcadeWins && !records.storyWins && !records.tournamentWins
    && Object.values(records).some((count) => count !== 0 && count !== undefined)
  ) repaired = true;

  return { progress: normalized, repaired };
}

function preserveRecoveryCopy(storage, raw) {
  if (!storage || typeof raw !== 'string') return false;
  try {
    if (storage.getItem(SAVE_BACKUP_KEY) == null) storage.setItem(SAVE_BACKUP_KEY, raw);
    return true;
  } catch {
    return false;
  }
}

export function loadProgress(storage) {
  if (!storage) {
    return { progress: createDefaultProgress(), warning: 'unavailable', readOnly: true, backupSaved: false };
  }

  let raw;
  try {
    raw = storage.getItem(SAVE_KEY);
  } catch {
    return { progress: createDefaultProgress(), warning: 'unavailable', readOnly: true, backupSaved: false };
  }
  if (raw == null) {
    return { progress: createDefaultProgress(), warning: null, readOnly: false, backupSaved: false };
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      progress: createDefaultProgress(),
      warning: 'corrupt',
      readOnly: false,
      backupSaved: preserveRecoveryCopy(storage, raw),
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || !Number.isInteger(parsed.version)) {
    return {
      progress: createDefaultProgress(),
      warning: 'invalid',
      readOnly: false,
      backupSaved: preserveRecoveryCopy(storage, raw),
    };
  }
  if (parsed.version > SAVE_VERSION) {
    return { progress: createDefaultProgress(), warning: 'newer-version', readOnly: true, backupSaved: false };
  }
  if (parsed.version !== SAVE_VERSION) {
    return {
      progress: createDefaultProgress(),
      warning: 'unsupported-version',
      readOnly: false,
      backupSaved: preserveRecoveryCopy(storage, raw),
    };
  }

  const result = normalizeProgress(parsed);
  return {
    ...result,
    warning: result.repaired ? 'repaired' : null,
    readOnly: false,
    backupSaved: false,
  };
}

export function saveProgress(storage, progress) {
  if (!storage) return { ok: false, error: 'unavailable' };
  try {
    const normalized = normalizeProgress({ ...progress, version: SAVE_VERSION }).progress;
    storage.setItem(SAVE_KEY, JSON.stringify(normalized));
    return { ok: true, progress: normalized };
  } catch {
    return { ok: false, error: 'write-failed' };
  }
}

export function resetProgress(storage, { confirmed = false } = {}) {
  if (!confirmed) return { ok: false, error: 'confirmation-required' };
  if (!storage) return { ok: false, error: 'unavailable' };
  try {
    storage.removeItem(SAVE_KEY);
    storage.removeItem(SAVE_BACKUP_KEY);
    return { ok: true, progress: createDefaultProgress() };
  } catch {
    return { ok: false, error: 'remove-failed' };
  }
}
