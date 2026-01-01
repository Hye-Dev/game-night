import {
  GameConfig,
  GameModeMetadata,
  GameState,
  Player,
  WinCondition,
} from "./types";

interface PlayerProjection {
  playerId: string;
  projectedMean: number;
  projectedVariance: number;
}

export interface WinProbabilitySnapshot {
  probability: number;
  projectedScore: number;
  volatility: number;
}

const DEFAULT_HIGH_SCORE_MEAN = 8;
const DEFAULT_LOW_SCORE_MEAN = 5;
const DEFAULT_HIGH_STD = 6;
const DEFAULT_LOW_STD = 3;

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

const average = (values: number[]): number => {
  if (values.length === 0) return 0;
  return values.reduce((sum, val) => sum + val, 0) / values.length;
};

const variance = (values: number[], mean: number): number => {
  if (values.length === 0) return 0;
  const sum = values.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0);
  return sum / values.length;
};

const standardDeviation = (values: number[], mean?: number): number => {
  if (values.length === 0) return 0;
  const avg = mean ?? average(values);
  return Math.sqrt(variance(values, avg));
};

const erf = (x: number) => {
  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;

  const t = 1 / (1 + p * absX);
  const y =
    1 -
    ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-absX * absX);
  return sign * y;
};

const normalCdf = (x: number) => 0.5 * (1 + erf(x / Math.sqrt(2)));

const computeRecencyWeight = (roundsPlayed: number) => {
  if (roundsPlayed <= 1) return 0.5;
  if (roundsPlayed <= 3) return 0.6;
  if (roundsPlayed <= 6) return 0.65;
  return 0.7;
};

const buildPlayerProjection = (
  player: Player,
  winCondition: WinCondition,
  roundsRemaining: number
): PlayerProjection => {
  const numericScores = player.roundScores.filter(
    (value): value is number => typeof value === "number"
  );
  const roundsPlayed = numericScores.length;
  const isLowScoreWins = winCondition === "lowest-score";

  const defaultMean = isLowScoreWins
    ? DEFAULT_LOW_SCORE_MEAN
    : DEFAULT_HIGH_SCORE_MEAN;
  const defaultStd = isLowScoreWins ? DEFAULT_LOW_STD : DEFAULT_HIGH_STD;

  const overallMean = numericScores.length
    ? average(numericScores)
    : defaultMean;
  const overallStd = numericScores.length
    ? standardDeviation(numericScores, overallMean)
    : defaultStd;

  const recentWindow = numericScores.slice(-Math.min(3, numericScores.length));
  const recentMean = recentWindow.length ? average(recentWindow) : overallMean;
  const recencyWeight = computeRecencyWeight(roundsPlayed);
  const blendedMean =
    recentMean * recencyWeight + overallMean * (1 - recencyWeight);

  const volatility = Math.max(overallStd, defaultStd * 0.7);

  const perRoundMean = Math.max(blendedMean, 0.1);
  const futureMean = perRoundMean * roundsRemaining;
  const futureVariance = Math.pow(volatility, 2) * Math.max(roundsRemaining, 1);

  return {
    playerId: player.id,
    projectedMean: player.score + futureMean,
    projectedVariance: futureVariance,
  };
};

const pairwiseWinProbability = (
  projectionA: PlayerProjection,
  projectionB: PlayerProjection,
  isLowScoreWins: boolean
) => {
  const meanDiff = isLowScoreWins
    ? projectionB.projectedMean - projectionA.projectedMean
    : projectionA.projectedMean - projectionB.projectedMean;
  const varianceSum =
    projectionA.projectedVariance + projectionB.projectedVariance + 1e-6;
  const z = meanDiff / Math.sqrt(varianceSum);
  const probability = normalCdf(z);
  return clamp(probability, 0.001, 0.999);
};

export const computeWinProbabilitySnapshots = (
  state: GameState,
  config: GameConfig,
  metadata: GameModeMetadata
): Record<string, WinProbabilitySnapshot> => {
  const results: Record<string, WinProbabilitySnapshot> = {};
  const isLowScoreWins = metadata.winCondition === "lowest-score";

  if (state.players.length === 0) return results;

  if (state.isGameOver) {
    const winnerId = state.winner?.id;
    state.players.forEach((player) => {
      const probability = winnerId && player.id === winnerId ? 1 : 0;
      results[player.id] = {
        probability,
        projectedScore: player.score,
        volatility: 0,
      };
    });
    return results;
  }

  const activePlayers = state.players.filter(
    (player) => player.status === "active"
  );
  if (activePlayers.length === 0) {
    state.players.forEach((player) => {
      results[player.id] = {
        probability: 0,
        projectedScore: player.score,
        volatility: 0,
      };
    });
    return results;
  }

  let roundsRemaining = config.maxRounds - state.currentRound;
  if (roundsRemaining <= 0) roundsRemaining = 1; // Sudden death / overtime

  const projections = activePlayers.map((player) =>
    buildPlayerProjection(player, metadata.winCondition, roundsRemaining)
  );

  const logStrength: Record<string, number> = {};

  projections.forEach((projectionA) => {
    let totalLogProb = 0;
    projections.forEach((projectionB) => {
      if (projectionA.playerId === projectionB.playerId) return;
      const probability = pairwiseWinProbability(
        projectionA,
        projectionB,
        isLowScoreWins
      );
      totalLogProb += Math.log(probability);
    });
    logStrength[projectionA.playerId] = totalLogProb;
  });

  const maxLog = Math.max(...Object.values(logStrength));
  const expStrength: Record<string, number> = {};
  let sumExp = 0;
  Object.entries(logStrength).forEach(([playerId, logScore]) => {
    const expValue = Math.exp(logScore - maxLog);
    expStrength[playerId] = expValue;
    sumExp += expValue;
  });

  state.players.forEach((player) => {
    const strength = expStrength[player.id] ?? 0;
    const projection = projections.find((proj) => proj.playerId === player.id);
    const probability = sumExp === 0 ? 0 : strength / sumExp;

    results[player.id] = {
      probability,
      projectedScore: projection?.projectedMean ?? player.score,
      volatility: projection ? Math.sqrt(projection.projectedVariance) : 0,
    };
  });

  return results;
};

export interface MomentumPoint {
  round: number;
  label: string;
  values: Record<string, number>;
}

export const buildMomentumSeries = (
  players: Player[],
  winCondition: WinCondition,
  totalRounds: number
): MomentumPoint[] => {
  if (players.length === 0) return [];
  const rounds = Math.max(
    ...players.map((player) => player.roundScores.length)
  );
  if (rounds === 0) return [];

  const normalizedTotalRounds = totalRounds > 0 ? totalRounds : rounds;

  const normalizedHistory = players.map(() => [] as number[]);
  const cumulativeScores = players.map(() => 0);
  const series: MomentumPoint[] = [];
  const isLowScoreWins = winCondition === "lowest-score";

  for (let roundIndex = 0; roundIndex < rounds; roundIndex++) {
    const participantIndices = players.reduce<number[]>((acc, player, idx) => {
      if (roundIndex < player.roundScores.length) {
        acc.push(idx);
      }
      return acc;
    }, []);

    if (participantIndices.length === 0) {
      continue;
    }

    const roundScores = participantIndices.map((idx) => {
      const value = players[idx].roundScores[roundIndex];
      return typeof value === "number" ? value : null;
    });

    const numericValues = roundScores.filter(
      (value): value is number => value !== null
    );
    const roundMean = numericValues.length ? average(numericValues) : 0;
    const roundStd =
      numericValues.length > 1
        ? standardDeviation(numericValues, roundMean)
        : 1;

    participantIndices.forEach((idx, participantIdx) => {
      const roundValue = roundScores[participantIdx];
      if (typeof roundValue === "number") {
        cumulativeScores[idx] += roundValue;
      }
    });

    let leaderScore = cumulativeScores[participantIndices[0]];
    participantIndices.forEach((idx) => {
      const score = cumulativeScores[idx];
      if (isLowScoreWins) {
        if (score < leaderScore) leaderScore = score;
      } else {
        if (score > leaderScore) leaderScore = score;
      }
    });

    const roundsCompleted = roundIndex + 1;
    const roundsRemaining = Math.max(
      normalizedTotalRounds - roundsCompleted,
      0
    );
    const urgency =
      normalizedTotalRounds === 0
        ? 1
        : 1 - roundsRemaining / normalizedTotalRounds;

    const roundEntry: MomentumPoint = {
      round: roundsCompleted,
      label: `R${roundsCompleted}`,
      values: {},
    };

    const distances = participantIndices.map((idx) =>
      isLowScoreWins
        ? cumulativeScores[idx] - leaderScore
        : leaderScore - cumulativeScores[idx]
    );
    const maxDistance = Math.max(
      1,
      ...distances.map((value) => Math.abs(value))
    );

    participantIndices.forEach((idx, participantIdx) => {
      const roundValue = roundScores[participantIdx];
      let performance = 0;
      if (typeof roundValue === "number") {
        const oriented = isLowScoreWins
          ? roundMean - roundValue
          : roundValue - roundMean;
        performance = roundStd === 0 ? oriented : oriented / roundStd;
      } else {
        performance = -0.25; // penalize sitting out
      }

      const history = normalizedHistory[idx];
      history.push(performance);
      if (history.length > 3) history.shift();
      const rollingAverage =
        history.reduce((sum, value) => sum + value, 0) / history.length;

      const distancePenalty = -distances[participantIdx] / maxDistance;
      const scarcityMultiplier = 1 / Math.max(1, roundsRemaining + 1);
      const gapComponent =
        distancePenalty * (0.5 + 0.5 * urgency) * scarcityMultiplier * 2;
      const clutchBoost =
        (typeof roundValue === "number" ? performance : -0.3) * urgency * 0.3;

      const momentumValue = parseFloat(
        (
          0.55 * rollingAverage +
          0.3 * gapComponent +
          0.15 * clutchBoost
        ).toFixed(3)
      );

      roundEntry.values[players[idx].id] = momentumValue;
    });

    series.push(roundEntry);
  }

  return series;
};
