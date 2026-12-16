import test from 'node:test';
import assert from 'node:assert/strict';
import { animeUniverses } from '../src/data/animeRoster.js';
import { storyChapters } from '../src/data/storyChapters.js';
import {
  createDefaultProgress,
  loadProgress,
  resetProgress,
  SAVE_BACKUP_KEY,
  SAVE_KEY,
  SAVE_VERSION,
  saveProgress,
} from '../src/game/progressionSave.js';
import { completeTournamentMatch, createTournament, getCurrentTournamentMatch } from '../src/game/tournament.js';
import {
  recordArcadeRunLoss,
  recordArcadeWaveWin,
  recordStoryChapterWin,
  recordTournamentWin,
  recordVersusMatchWin,
} from '../src/game/progressionRules.js';

const roster = animeUniverses.flatMap((universe) => universe.characters);

class MemoryStorage {
  values = new Map();

  getItem(key) {
    return this.values.has(key) ? this.values.get(key) : null;
  }

  setItem(key, value) {
    this.values.set(key, String(value));
  }

  removeItem(key) {
    this.values.delete(key);
  }
}

test('local saves preserve versioned records and reject unconfirmed resets', () => {
  const storage = new MemoryStorage();
  const progress = createDefaultProgress();
  progress.settings.cpuDifficulty = 'hard';
  progress.arcade.bestWave = 3;
  progress.arcade.tokens = 7;
  progress.story.chapter = 2;
  progress.records.versusWins = 4;

  const saved = saveProgress(storage, progress);
  assert.equal(saved.ok, true);
  const loaded = loadProgress(storage);
  assert.equal(loaded.progress.version, SAVE_VERSION);
  assert.equal(loaded.progress.settings.cpuDifficulty, 'hard');
  assert.equal(loaded.progress.arcade.bestWave, 3);
  assert.equal(loaded.progress.arcade.tokens, 7);
  assert.equal(loaded.progress.story.chapter, 2);
  assert.equal(loaded.progress.records.versusWins, 4);
  assert.equal(resetProgress(storage).error, 'confirmation-required');
  assert.equal(resetProgress(storage, { confirmed: true }).ok, true);
  assert.equal(loadProgress(storage).progress.arcade.tokens, 0);
});

test('corrupt local data is recovered without discarding its recovery copy', () => {
  const storage = new MemoryStorage();
  storage.setItem(SAVE_KEY, '{invalid json');
  const loaded = loadProgress(storage);
  assert.equal(loaded.warning, 'corrupt');
  assert.equal(loaded.progress.version, SAVE_VERSION);
  assert.equal(loaded.backupSaved, true);
  assert.equal(storage.getItem(SAVE_BACKUP_KEY), '{invalid json');
});

test('future save versions load read-only and invalid fields are bounded', () => {
  const storage = new MemoryStorage();
  storage.setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION + 1, records: { arcadeWins: 900 } }));
  assert.equal(loadProgress(storage).readOnly, true);

  storage.setItem(SAVE_KEY, JSON.stringify({
    version: SAVE_VERSION,
    settings: { cpuDifficulty: 'unrecognized', lastMode: 'online' },
    arcade: { bestWave: 900, currentWave: -40, tokens: -1 },
  }));
  const repaired = loadProgress(storage);
  assert.equal(repaired.progress.settings.cpuDifficulty, 'normal');
  assert.equal(repaired.progress.arcade.bestWave, 5);
  assert.equal(repaired.progress.arcade.currentWave, 1);
  assert.equal(repaired.progress.arcade.tokens, 0);
});

test('story chapters use original local dialogue and valid roster opponents', () => {
  assert.equal(storyChapters.length, 4);
  assert.equal(storyChapters.at(-1).role, 'Boss');
  for (const chapter of storyChapters) {
    assert.ok(roster.some((character) => character.id === chapter.opponentId), `${chapter.title} opponent should exist`);
    assert.ok(chapter.intro.length > 40);
    assert.ok(chapter.victory.length > 35);
    assert.ok(chapter.defeat.length > 30);
  }
});

test('local tournament advances an eight-fighter bracket to the player champion', () => {
  const playerId = 'dragon-ball-son-goku';
  let bracket = createTournament(playerId, roster);
  assert.equal(bracket.entrants.length, 8);
  assert.equal(new Set(bracket.entrants).size, 8);
  assert.ok(getCurrentTournamentMatch(bracket));

  let playedRounds = 0;
  while (!bracket.championId && playedRounds < 3) {
    const match = getCurrentTournamentMatch(bracket);
    assert.ok(match);
    bracket = completeTournamentMatch(bracket, playerId, roster);
    playedRounds += 1;
  }
  assert.equal(playedRounds, 3);
  assert.equal(bracket.championId, playerId);
  assert.equal(bracket.rounds.length, 3);
});

test('arcade wins advance saved waves, award tokens, and complete the five-wave run', () => {
  let progress = createDefaultProgress();
  progress.arcade.playerCharacterId = 'dragon-ball-son-goku';
  for (let wave = 1; wave <= 4; wave += 1) {
    const result = recordArcadeWaveWin(progress, wave);
    progress = result.progress;
    assert.equal(result.nextWave, wave + 1);
    assert.equal(progress.arcade.currentWave, wave + 1);
  }

  const final = recordArcadeWaveWin(progress, 5);
  assert.equal(final.completed, true);
  assert.equal(final.progress.arcade.completedRuns, 1);
  assert.equal(final.progress.arcade.currentWave, 1);
  assert.equal(final.progress.arcade.bestWave, 5);
  assert.equal(final.progress.arcade.tokens, 8);
  assert.ok(final.progress.unlocks.includes('arcade-champion'));
  const lostRun = { ...final.progress, arcade: { ...final.progress.arcade, currentWave: 4, playerCharacterId: 'dragon-ball-son-goku' } };
  assert.equal(recordArcadeRunLoss(lostRun).arcade.currentWave, 1);
  assert.equal(recordArcadeRunLoss(lostRun).arcade.playerCharacterId, null);
});

test('story chapter wins unlock chapters and award the campaign completion record', () => {
  let progress = createDefaultProgress();
  for (let index = 0; index < storyChapters.length; index += 1) {
    const result = recordStoryChapterWin(progress, index, storyChapters.length, storyChapters[index].id);
    progress = result.progress;
    assert.equal(result.completed, index === storyChapters.length - 1);
    assert.equal(progress.story.chapter, index + 1);
  }
  assert.equal(progress.story.completed, true);
  assert.equal(progress.story.unlockedChapters, storyChapters.length + 1);
  assert.equal(progress.records.storyWins, 1);
  assert.ok(progress.unlocks.includes('story-rift-champion'));
});

test('versus and tournament victories persist local records and rewards', () => {
  let progress = createDefaultProgress();
  progress = recordVersusMatchWin(progress);
  progress = recordTournamentWin(progress);
  assert.equal(progress.records.versusWins, 1);
  assert.equal(progress.records.tournamentWins, 1);
  assert.equal(progress.tournament.wins, 1);
  assert.equal(progress.arcade.tokens, 2);
  assert.ok(progress.unlocks.includes('tournament-champion'));
});

test('eliminating the player still settles and records the local bracket winner', () => {
  const playerId = 'dragon-ball-son-goku';
  let bracket = createTournament(playerId, roster);
  const firstMatch = getCurrentTournamentMatch(bracket);
  const opponentId = firstMatch.aId === playerId ? firstMatch.bId : firstMatch.aId;
  bracket = completeTournamentMatch(bracket, opponentId, roster);
  assert.ok(bracket.championId);
  assert.notEqual(bracket.championId, playerId);
  assert.equal(bracket.rounds.length, 3);
});
