import { GameEngine } from "../GameEngine";
import { GameConfig, GameModeMetadata } from "../types";

const INSURMOUNTABLE_GAP = 10;

export class RocketLeagueSoccar1v1 extends GameEngine {
  public getMetadata(): GameModeMetadata {
    return {
      id: "rl-soccar-1v1",
      name: "Rocket League - Soccar Duel",
      description:
        "8-match King of the Hill duel. A 10-goal lead clinches the set.",
      winCondition: "highest-score",
      inputType: "koth-1v1",
      defaultMaxRounds: 8,
      scoreLabel: "Goals",
      configFields: [],
    };
  }

  constructor(config: GameConfig) {
    super({ ...config, maxRounds: config.maxRounds || 8 });
  }

  protected checkWinCondition(): void {}

  protected checkEliminations(): void {
    const activePlayers = this.state.players.filter(
      (p) => p.status === "active"
    );
    if (activePlayers.length < 2) return;

    const sorted = [...activePlayers].sort((a, b) => b.score - a.score);
    const leader = sorted[0];

    activePlayers.forEach((player) => {
      if (player.id === leader.id || player.status !== "active") return;

      const gap = leader.score - player.score;
      if (gap >= INSURMOUNTABLE_GAP) {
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
    const activePlayers = this.state.players.filter(
      (p) => p.status === "active"
    );
    if (activePlayers.length < 2) return 0;

    const sorted = [...activePlayers].sort((a, b) => b.score - a.score);
    const leader = sorted[0];
    const player = this.state.players.find((p) => p.id === playerId);
    if (!player) return null;

    if (player.id === leader.id) {
      const closestChallenger = sorted.find((p) => p.id !== playerId);
      if (!closestChallenger) return 0;
      const cushion = player.score - closestChallenger.score;
      if (cushion <= 0) return 0;
      return Math.max(0, INSURMOUNTABLE_GAP - cushion);
    }

    const gap = leader.score - player.score;
    if (gap >= INSURMOUNTABLE_GAP) return "OUT";
    if (gap === 0) return 0;
    return `-${gap}`;
  }
}
