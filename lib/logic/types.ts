export type PlayerStatus = "active" | "eliminated" | "dropped";

export interface Player {
  id: string;
  name: string;
  score: number;
  status: PlayerStatus;
  roundScores: (number | null)[];
}

export type GameModeId =
  | "mk8dx-vs-race"
  | "ssbu-stock-1v1"
  | "uch-party"
  | "rl-soccar-1v1";

export type WinCondition = "lowest-score" | "highest-score";

export interface GameConfigField {
  key: string;
  label: string;
  type: "number" | "text" | "boolean";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  defaultValue: any;
  min?: number;
  max?: number;
}

export interface GameModeMetadata {
  id: GameModeId;
  name: string;
  description: string;
  winCondition: WinCondition;
  configFields: GameConfigField[];
  inputType: "all-players" | "koth-1v1";
  defaultMaxRounds: number;
  scoreLabel?: string;
  scorePerRoundMax?: number;
}

export interface GameConfig {
  modeId: GameModeId;
  maxRounds: number;
  players?: Player[];
  customConfig: Record<string, unknown>;
}

export type GameEvent =
  | { type: "elimination"; playerId: string; playerName: string }
  | { type: "tiebreak" }
  | { type: "winner"; playerId: string; playerName: string };

export interface WinProbabilityHistoryEntry {
  round: number;
  label: string;
  values: Record<string, number>;
}

export interface GameState {
  players: Player[];
  currentRound: number;
  isGameOver: boolean;
  isRoundInProgress: boolean;
  winner?: Player | null;
  history: GameState[];
  badges: Record<string, string[]>; // PlayerId -> Badge List
  newBadges?: Record<string, string[]>; // New badges earned this round (for animation)
  recentEvents?: GameEvent[]; // New events this round (for animation)
  winProbabilitySnapshot?: Record<string, number>;
  winProbabilityHistory: WinProbabilityHistoryEntry[];
}
