import { GameEngine } from "../GameEngine";
import { GameConfig, GameModeMetadata } from "../types";

export class UltimateChickenHorseParty extends GameEngine {
  private readonly perRoundCap: number;

  public getMetadata(): GameModeMetadata {
    return {
      id: "uch-party",
      name: "Ultimate Chicken Horse - Party",
      description: "3 party rounds. Highest total (max 5 pts/round) wins.",
      winCondition: "highest-score",
      inputType: "all-players",
      defaultMaxRounds: 3,
      scoreLabel: "Points",
      scorePerRoundMax: 5,
      configFields: [],
    };
  }

  constructor(config: GameConfig) {
    super({ ...config, maxRounds: config.maxRounds || 3 });
    const cap = this.getMetadata().scorePerRoundMax;
    this.perRoundCap = typeof cap === "number" && cap > 0 ? cap : 5;
  }

  protected checkWinCondition(): void {}

  protected checkEliminations(): void {
    if (this.perRoundCap <= 0) return;

    const activePlayers = this.state.players.filter(
      (player) => player.status === "active"
    );
    if (activePlayers.length < 2) return;

    const remainingRounds = Math.max(
      this.config.maxRounds - this.state.currentRound,
      0
    );
    if (remainingRounds <= 0) return;

    const sorted = [...activePlayers].sort((a, b) => b.score - a.score);
    const leader = sorted[0];

    activePlayers.forEach((player) => {
      if (player.id === leader.id) return;

      const playerCeiling = player.score + remainingRounds * this.perRoundCap;
      const leaderFloor = leader.score; // Leader can't lose points.

      if (playerCeiling < leaderFloor && player.status !== "eliminated") {
        player.status = "eliminated";
        this.state.recentEvents?.push({
          type: "elimination",
          playerId: player.id,
          playerName: player.name,
        });
      }
    });
  }

  protected determineWinner(): void {
    const contenders = this.state.players.filter((p) => p.status !== "dropped");
    if (contenders.length === 0) return;
    contenders.sort((a, b) => b.score - a.score);
    this.state.winner = contenders[0];
  }

  public getMagicNumber(playerId: string): number | string | null {
    const player = this.state.players.find((p) => p.id === playerId);
    if (!player) return null;

    const active = this.state.players.filter((p) => p.status === "active");
    if (active.length === 0)
      return player.status === "eliminated" ? "OUT" : null;

    const sorted = [...active].sort((a, b) => b.score - a.score);
    const leader = sorted[0];
    if (!leader) return player.status === "eliminated" ? "OUT" : null;

    const remainingRounds = Math.max(
      this.config.maxRounds - this.state.currentRound,
      0
    );

    if (player.score === leader.score) {
      const contender = sorted.find((p) => p.id !== player.id);
      if (!contender) return "+0";
      const lead = player.score - contender.score;
      return `+${lead}`;
    }

    const behind = leader.score - player.score;
    if (
      player.status === "eliminated" ||
      this.perRoundCap <= 0 ||
      remainingRounds <= 0
    ) {
      return player.status === "eliminated" ? "OUT" : `-${behind}`;
    }

    const playerCeiling = player.score + remainingRounds * this.perRoundCap;
    if (playerCeiling < leader.score) {
      return "OUT";
    }
    return `-${behind}`;
  }
}
