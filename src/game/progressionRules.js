function addUnlock(progress, reward) {
  if (reward && !progress.unlocks.includes(reward)) progress.unlocks.push(reward);
}

export function recordArcadeWaveWin(progress, wave, totalWaves = 5) {
  const next = structuredClone(progress);
  next.arcade.bestWave = Math.max(next.arcade.bestWave, wave);
  next.arcade.tokens += 1;
  next.records.arcadeWins += 1;
  addUnlock(next, `arcade-wave-${wave}`);

  if (wave >= totalWaves) {
    next.arcade.completedRuns += 1;
    next.arcade.currentWave = 1;
    next.arcade.playerCharacterId = null;
    next.arcade.tokens += 3;
    addUnlock(next, 'arcade-champion');
    return { progress: next, completed: true, nextWave: null };
  }

  next.arcade.currentWave = wave + 1;
  return { progress: next, completed: false, nextWave: wave + 1 };
}

export function recordArcadeRunLoss(progress) {
  const next = structuredClone(progress);
  next.arcade.currentWave = 1;
  next.arcade.playerCharacterId = null;
  return next;
}

export function recordStoryChapterWin(progress, chapterIndex, chapterCount, reward) {
  const next = structuredClone(progress);
  const completed = chapterIndex >= chapterCount - 1;
  next.story.chapter = chapterIndex + 1;
  next.story.unlockedChapters = Math.max(next.story.unlockedChapters, chapterIndex + 2);
  addUnlock(next, `story-${reward}`);
  if (completed) {
    next.story.completed = true;
    next.story.playerCharacterId = null;
    next.records.storyWins += 1;
    addUnlock(next, 'story-rift-champion');
  }
  return { progress: next, completed };
}

export function recordVersusMatchWin(progress) {
  const next = structuredClone(progress);
  next.records.versusWins += 1;
  return next;
}

export function recordTournamentWin(progress) {
  const next = structuredClone(progress);
  next.tournament.wins += 1;
  next.records.tournamentWins += 1;
  next.arcade.tokens += 2;
  addUnlock(next, 'tournament-champion');
  return next;
}
