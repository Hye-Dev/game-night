import { GameConfig, GameState, Player, GameModeMetadata } from "./types";
import { computeWinProbabilitySnapshots } from "./analytics";

export abstract class GameEngine {
  protected state: GameState;
  protected config: GameConfig;

  public abstract getMetadata(): GameModeMetadata;

  constructor(config: GameConfig) {
    this.config = config;
    this.state = {
      players: config.players || [],
      currentRound: 0,
      isGameOver: false,
      isRoundInProgress: false,
      history: [],
      winner: undefined,
      badges: {},
      recentEvents: [],
      winProbabilityHistory: [],
    };

    this.updateWinProbabilityAnalytics({
      recordHistory: true,
      roundOverride: 0,
      labelOverride: "Start",
    });
  }

  // --- Core Actions ---

  public addPlayer(name: string) {
    if (this.state.currentRound > 0)
      throw new Error("Cannot add players after game starts");
    const newPlayer: Player = {
      id: crypto.randomUUID(),
      name,
      score: 0,
      status: "active",
      roundScores: [],
    };
    this.state.players.push(newPlayer);
    this.updateWinProbabilityAnalytics();
  }

  public dropPlayer(playerId: string) {
    this.saveState();
    const player = this.state.players.find((p) => p.id === playerId);
    if (player) {
      player.status = "dropped";
    }
    this.checkGameStatus();
    this.updateWinProbabilityAnalytics();
  }

  public undo() {
    if (this.state.history.length === 0) return;
    const previousState = this.state.history.pop();
    if (previousState) {
      this.state = previousState;
    }
    this.updateWinProbabilityAnalytics();
  }

  public startRound() {
    this.state.isRoundInProgress = true;
  }

  public endRoundPhase() {
    this.state.isRoundInProgress = false;
  }

  // Record scores for the CURRENT round
  public submitRound(scores: { playerId: string; score: number }[]) {
    this.saveState();

    // Reset transient round data
    this.state.recentEvents = [];

    // Ensure every active player gets a history entry (number or null)
    this.state.players.forEach((player) => {
      if (player.status !== "active") {
        return;
      }

      const submitted = scores.find((s) => s.playerId === player.id);
      if (submitted) {
        player.score += submitted.score;
        player.roundScores.push(submitted.score);
      } else {
        // Did not play this round (1v1 mode, etc)
        player.roundScores.push(null);
      }
    });

    // Increment round count.
    this.state.currentRound++;
    this.state.isRoundInProgress = false;

    this.updateBadges();
    this.checkGameStatus();
    const label = this.state.isGameOver
      ? "Final"
      : `R${this.state.currentRound}`;
    this.updateWinProbabilityAnalytics({
      recordHistory: true,
      labelOverride: label,
      roundOverride: this.state.currentRound,
    });
  }

  // Edit a PAST round
  public updateRound(
    roundIndex: number,
    scores: { playerId: string; score: number }[]
  ) {
    this.saveState();
    this.state.recentEvents = [];

    scores.forEach(({ playerId, score }) => {
      const player = this.state.players.find((p) => p.id === playerId);
      if (player) {
        if (roundIndex < player.roundScores.length) {
          // Only update if it was not null? Or allow overwriting null?
          // Let's allow overwrite, assuming user knows what they are doing.
          player.roundScores[roundIndex] = score;

          // Re-calc Total
          player.score = player.roundScores.reduce<number>(
            (acc, value) => (typeof value === "number" ? acc + value : acc),
            0
          );
        }
      }
    });

    this.updateBadges();
    this.checkGameStatus();
    const entryRound = roundIndex + 1;
    const label = entryRound <= 0 ? "Start" : `R${entryRound}`;
    this.updateWinProbabilityAnalytics({
      recordHistory: true,
      labelOverride: label,
      roundOverride: entryRound,
    });
    this.updateWinProbabilityAnalytics();
  }

  public modifyScore(playerId: string, delta: number) {
    this.saveState();
    this.state.recentEvents = [];
    const player = this.state.players.find((p) => p.id === playerId);
    if (player) {
      player.score += delta;
    }
    this.checkGameStatus();
    this.updateWinProbabilityAnalytics();
  }

  public abstract getMagicNumber(playerId: string): number | string | null;

  protected abstract checkWinCondition(): void;

  // --- Helpers ---

  protected saveState() {
    const snapshot = JSON.parse(JSON.stringify(this.state));
    snapshot.history = [];
    this.state.history.push(snapshot);
  }

  protected updateBadges() {
    const badges: Record<string, string[]> = {};
    const newBadges: Record<string, string[]> = {};

    const activePlayers = this.state.players.filter(
      (p) => p.status === "active"
    );
    if (activePlayers.length === 0) return;

    const metadata = this.getMetadata();
    const isLowScoreWins = metadata.winCondition === "lowest-score";

    if (this.state.currentRound > 0) {
      const lastRoundIdx = this.state.currentRound - 1;
      const prevRoundIdx = this.state.currentRound - 2;
      const prev2RoundIdx = this.state.currentRound - 3;

      // Helper: Find Best Score in a round (ignoring nulls)
      const getRoundBest = (roundIdx: number) => {
        let best = isLowScoreWins ? Infinity : -Infinity;
        let hasData = false;
        activePlayers.forEach((p) => {
          const s = p.roundScores[roundIdx];
          if (typeof s === "number") {
            hasData = true;
            if (isLowScoreWins) {
              if (s < best) best = s;
            } else {
              if (s > best) best = s;
            }
          }
        });
        return hasData ? best : null;
      };

      const currentRoundBest = getRoundBest(lastRoundIdx);

      // Badge: Hot Streak (Best score in LAST 3 ROUNDS they played? Or global rounds?)
      // Requirement: "hot should be three in a row, not two."

      if (this.state.currentRound >= 3 && currentRoundBest !== null) {
        const prevRoundBest = getRoundBest(prevRoundIdx);
        const prev2RoundBest = getRoundBest(prev2RoundIdx);

        if (prevRoundBest !== null && prev2RoundBest !== null) {
          activePlayers.forEach((p) => {
            const s1 = p.roundScores[lastRoundIdx];
            const s2 = p.roundScores[prevRoundIdx];
            const s3 = p.roundScores[prev2RoundIdx];

            if (
              typeof s1 === "number" &&
              typeof s2 === "number" &&
              typeof s3 === "number"
            ) {
              // Check if they were the best in ALL 3 rounds
              if (
                s1 === currentRoundBest &&
                s2 === prevRoundBest &&
                s3 === prev2RoundBest
              ) {
                const badge = "Hot Streak";
                this.assignBadge(p.id, badge, badges, newBadges);
              }
            }
          });
        }
      }

      // Badge: Comeback (Bottom Half -> Winner)
      if (this.state.currentRound >= 2 && currentRoundBest !== null) {
        // Rank everyone in the PREV round
        const prevScores = activePlayers
          .map((p) => ({ id: p.id, score: p.roundScores[prevRoundIdx] }))
          .filter((item) => typeof item.score === "number") as {
          id: string;
          score: number;
        }[];

        if (prevScores.length >= 2) {
          prevScores.sort((a, b) =>
            isLowScoreWins ? a.score - b.score : b.score - a.score
          );

          // Bottom 50%
          const bottomHalfStart = Math.ceil(prevScores.length / 2);

          activePlayers.forEach((p) => {
            const sCurrent = p.roundScores[lastRoundIdx];
            // Must be winner NOW
            if (typeof sCurrent === "number" && sCurrent === currentRoundBest) {
              // Was in bottom half THEN
              const prevRankIdx = prevScores.findIndex((ps) => ps.id === p.id);
              if (prevRankIdx >= bottomHalfStart) {
                const badge = "Comeback";
                this.assignBadge(p.id, badge, badges, newBadges);
              }
            }
          });
        }
      }
    }

    this.state.badges = badges;
    this.state.newBadges = newBadges;
  }

  private assignBadge(
    pid: string,
    badge: string,
    badges: Record<string, string[]>,
    newBadges: Record<string, string[]>
  ) {
    if (!badges[pid]) badges[pid] = [];
    badges[pid].push(badge);

    const existing = this.state.badges[pid] || [];
    if (!existing.includes(badge)) {
      if (!newBadges[pid]) newBadges[pid] = [];
      newBadges[pid].push(badge);
    }
  }

  private updateWinProbabilityAnalytics(options?: {
    recordHistory?: boolean;
    roundOverride?: number;
    labelOverride?: string;
  }) {
    const activePlayers = this.state.players.filter(
      (player) => player.status === "active"
    );
    const allActiveHaveScores =
      activePlayers.length > 0 &&
      activePlayers.every((player) =>
        player.roundScores.some(
          (score): score is number => typeof score === "number"
        )
      );

    if (!allActiveHaveScores) {
      this.state.winProbabilitySnapshot = undefined;
      this.state.winProbabilityHistory =
        this.state.winProbabilityHistory
          ?.filter((entry) => entry.round <= this.state.currentRound)
          .sort((a, b) => a.round - b.round) ?? [];
      return;
    }

    const metadata = this.getMetadata();
    const snapshots = computeWinProbabilitySnapshots(
      this.state,
      this.config,
      metadata
    );

    this.state.winProbabilitySnapshot = Object.fromEntries(
      Object.entries(snapshots).map(([playerId, snapshot]) => [
        playerId,
        snapshot.probability,
      ])
    );

    if (!options?.recordHistory) {
      return;
    }

    const roundValue = options.roundOverride ?? this.state.currentRound;
    const label =
      options.labelOverride ??
      (roundValue <= 0
        ? "Start"
        : this.state.isGameOver
        ? "Final"
        : `R${roundValue}`);

    const entry = {
      round: roundValue,
      label,
      values: Object.fromEntries(
        Object.entries(snapshots).map(([playerId, snapshot]) => [
          playerId,
          snapshot.probability,
        ])
      ),
    };

    const history = this.state.winProbabilityHistory ?? [];
    const filtered = history.filter(
      (existing) => existing.round !== roundValue
    );
    filtered.push(entry);
    filtered.sort((a, b) => a.round - b.round);
    this.state.winProbabilityHistory = filtered;
  }

  public getWinProbability(playerId: string): string {
    this.updateWinProbabilityAnalytics();
    const probability = this.state.winProbabilitySnapshot?.[playerId];
    if (typeof probability !== "number") {
      return "—";
    }
    return (probability * 100).toFixed(0) + "%";
  }

  protected checkGameStatus() {
    // Check if we reached (or exceeded) the max rounds
    if (this.state.currentRound >= this.config.maxRounds) {
      const active = this.state.players.filter((p) => p.status !== "dropped");
      let isTie = false;

      if (active.length > 0) {
        const meta = this.getMetadata();
        const isLowScoreWins = meta.winCondition === "lowest-score";

        // Sort to check for tie
        // Note: We duplicate array to sort safely
        const sorted = [...active].sort((a, b) =>
          isLowScoreWins ? a.score - b.score : b.score - a.score
        );

        if (sorted.length >= 2) {
          const first = sorted[0];
          const second = sorted[1];
          if (first.score === second.score) {
            isTie = true;
            const targetScore = first.score;

            // Eliminate everyone who doesn't have the target score
            // This creates a "Sudden Death" among the top contenders
            active.forEach((p) => {
              if (p.score !== targetScore && p.status !== "eliminated") {
                p.status = "eliminated";
                this.state.recentEvents?.push({
                  type: "elimination",
                  playerId: p.id,
                  playerName: p.name,
                });
              }
            });
          }
        }
      }

      if (isTie) {
        // TIEBREAK DETECTED: Do NOT end game.
        // We continue to next round.
        // We do NOT run checkEliminations here to avoid aggressive elimination in overtime.
        this.state.recentEvents?.push({ type: "tiebreak" });
        return;
      } else {
        // Normal End
        this.state.isGameOver = true;
        this.state.isRoundInProgress = false;
        this.determineWinner();
        if (this.state.winner) {
          this.state.recentEvents?.push({
            type: "winner",
            playerId: this.state.winner.id,
            playerName: this.state.winner.name,
          });
        }
        return;
      }
    }

    this.checkEliminations();

    const activePlayers = this.state.players.filter(
      (p) => p.status === "active"
    );
    if (activePlayers.length <= 1) {
      this.state.isGameOver = true;
      this.state.isRoundInProgress = false;
      this.determineWinner();
      if (this.state.winner) {
        this.state.recentEvents?.push({
          type: "winner",
          playerId: this.state.winner.id,
          playerName: this.state.winner.name,
        });
      }
    }
  }

  protected abstract checkEliminations(): void;
  protected abstract determineWinner(): void;

  public getState(): GameState {
    return this.state;
  }

  public getConfig(): GameConfig {
    return this.config;
  }
}
