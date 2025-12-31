import { GameEngine } from './GameEngine';
import { GameConfig } from './types';

export class SuperSmashBrosUltimateGame extends GameEngine {
    constructor(config: GameConfig) {
        // Enforce High Score Wins
        super({ ...config, winCondition: 'highest-score' });
    }

    protected checkWinCondition(): void {
        // Handled in checkGameStatus
    }

    protected checkEliminations(): void {
        const activePlayers = this.state.players.filter(p => p.status === 'active');
        if (activePlayers.length < 2) return;

        // Sort by score (descending, higher is better)
        const sorted = [...activePlayers].sort((a, b) => b.score - a.score);
        const leader = sorted[0];

        const remainingRounds = this.config.maxRounds - this.state.currentRound;
        const stocksPerGame = this.config.stocks || 3; // Default 3 stocks if not set

        // Max points available per remaining round = stocksPerGame (taking all stocks)
        const maxPointsRemaining = remainingRounds * stocksPerGame;

        activePlayers.forEach(player => {
            if (player.id === leader.id) return;
            
            // If Player Score + Max Points Remaining < Leader Score
            // Then Player cannot catch up even if they get ALL stocks and Leader gets 0.
            if (player.score + maxPointsRemaining < leader.score) {
                player.status = 'eliminated';
            }
        });
    }

    protected determineWinner(): void {
        const active = this.state.players.filter(p => p.status !== 'dropped');
        if (active.length === 0) return;
        
        // Sort descending (higher is better)
        active.sort((a, b) => b.score - a.score);
        this.state.winner = active[0];
    }

    public getMagicNumber(playerId: string): number | string | null {
        // High Score Magic Number
        // Points needed to guarantee win.
        // My Score + X > 2nd Place Max Possible
        // X > (2nd Place Max Possible) - My Score
        
        const activePlayers = this.state.players.filter(p => p.status === 'active');
        if (activePlayers.length < 2) return 0; // Already won?

        const sorted = [...activePlayers].sort((a, b) => b.score - a.score);
        
        if (sorted[0].id !== playerId) {
            // Not the leader, no magic number (or it's infinite)
            return null;
        }

        const leader = sorted[0];
        const contender = sorted[1];
        
        const remainingRounds = this.config.maxRounds - this.state.currentRound;
        const stocksPerGame = this.config.stocks || 3;
        const maxPointsRemaining = remainingRounds * stocksPerGame;

        // Contender Max Possible = Contender.score + maxPointsRemaining
        const contenderMax = contender.score + maxPointsRemaining;
        
        // Leader needs to reach logic:
        // Leader Current + Needed > Contender Max
        // Needed > Contender Max - Leader Current
        const needed = contenderMax - leader.score + 1;
        
        return Math.max(0, needed);
    }
}
