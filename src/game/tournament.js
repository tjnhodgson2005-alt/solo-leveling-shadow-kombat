function fighterRating(character) {
  const stats = character?.combatProfile?.stats ?? {};
  return (stats.power ?? 70) + (stats.speed ?? 70) + (stats.defense ?? 70) + (stats.range ?? 70);
}

function deterministicWinner(aId, bId, roster) {
  const a = roster.find((character) => character.id === aId);
  const b = roster.find((character) => character.id === bId);
  const ratingDifference = fighterRating(a) - fighterRating(b);
  if (ratingDifference !== 0) return ratingDifference > 0 ? aId : bId;
  return aId.localeCompare(bId) < 0 ? aId : bId;
}

function completeAutomatedMatches(bracket, roster) {
  while (bracket.currentRound < bracket.rounds.length) {
    const round = bracket.rounds[bracket.currentRound];
    for (const match of round) {
      if (match.winnerId || match.aId === bracket.playerId || match.bId === bracket.playerId) continue;
      match.winnerId = deterministicWinner(match.aId, match.bId, roster);
    }

    if (round.some((match) => !match.winnerId)) break;
    const winners = round.map((match) => match.winnerId);
    if (winners.length === 1) {
      bracket.championId = winners[0];
      break;
    }

    bracket.rounds.push(Array.from({ length: winners.length / 2 }, (_, index) => ({
      aId: winners[index * 2],
      bId: winners[index * 2 + 1],
      winnerId: null,
    })));
    bracket.currentRound += 1;
  }
  return bracket;
}

export function createTournament(playerId, roster) {
  const uniqueRoster = [...new Map(roster.map((character) => [character.id, character])).values()];
  if (!uniqueRoster.some((character) => character.id === playerId)) throw new Error('The selected tournament fighter is not in the roster.');
  if (uniqueRoster.length < 8) throw new Error('A tournament requires at least eight distinct fighters.');

  const opponents = uniqueRoster.filter((character) => character.id !== playerId).slice(0, 7);
  const entrants = [playerId, ...opponents.map((character) => character.id)];
  const bracket = {
    playerId,
    entrants,
    currentRound: 0,
    championId: null,
    rounds: [Array.from({ length: 4 }, (_, index) => ({
      aId: entrants[index * 2],
      bId: entrants[index * 2 + 1],
      winnerId: null,
    }))],
  };
  return completeAutomatedMatches(bracket, uniqueRoster);
}

export function getCurrentTournamentMatch(bracket) {
  if (!bracket || bracket.championId) return null;
  const round = bracket.rounds[bracket.currentRound] ?? [];
  return round.find((match) => (
    !match.winnerId && (match.aId === bracket.playerId || match.bId === bracket.playerId)
  )) ?? null;
}

export function completeTournamentMatch(bracket, winnerId, roster) {
  if (!bracket || bracket.championId) throw new Error('The tournament is already complete.');
  const match = getCurrentTournamentMatch(bracket);
  if (!match || (winnerId !== match.aId && winnerId !== match.bId)) {
    throw new Error('The result does not belong to the current tournament match.');
  }
  const nextBracket = structuredClone(bracket);
  const activeMatch = getCurrentTournamentMatch(nextBracket);
  activeMatch.winnerId = winnerId;
  return completeAutomatedMatches(nextBracket, roster);
}
