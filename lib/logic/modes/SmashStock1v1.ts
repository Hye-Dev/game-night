import { GameEngine } from '../GameEngine';
import { GameModeMetadata, GameConfig } from '../types';

export class SmashStock1v1 extends GameEngine {

    public getMetadata(): GameModeMetadata {
        return {
            id: 'smash-stock-1v1',
            name: 'Smash Ultimate - Stock 1v1',
            description: '8 Matches (1v1). High Score Wins. King of the Hill style.',
            winCondition: 'highest-score',
            inputType: 'koth-1v1',
            configFields: [
                {
                    key: 'stocks',
                    label: 'Stocks per Game',
                    type: 'number',
                    defaultValue: 3,
                    min: 1
                }
            ]
        };
    }

    constructor(config: GameConfig) {
        super(config);
    }

    protected checkWinCondition(): void {}

    protected checkEliminations(): void {
        const activePlayers = this.state.players.filter(p => p.status === 'active');
        if (activePlayers.length < 2) return;

        const sorted = [...activePlayers].sort((a, b) => b.score - a.score);
        const leader = sorted[0];

        const remainingRounds = this.config.maxRounds - this.state.currentRound;
        const stocksPerGame = this.config.customConfig.stocks || 3; 
        
        const maxPointsRemaining = remainingRounds * stocksPerGame;

        activePlayers.forEach(player => {
            if (player.id === leader.id) return;
            
            if (player.score + maxPointsRemaining < leader.score) {
                player.status = 'eliminated';
                this.state.recentEvents?.push({ type: 'elimination', playerId: player.id, playerName: player.name });
            }
        });
    }

    protected determineWinner(): void {
        const active = this.state.players.filter(p => p.status !== 'dropped');
        if (active.length === 0) return;
        active.sort((a, b) => b.score - a.score);
        this.state.winner = active[0];
    }

    public getMagicNumber(playerId: string): number | string | null {
        const activePlayers = this.state.players.filter(p => p.status === 'active');
        if (activePlayers.length < 2) return 0;

        // Sort Descending (High Score Best)
        const sorted = [...activePlayers].sort((a, b) => b.score - a.score);
        const leader = sorted[0];
        const player = this.state.players.find(p => p.id === playerId);
        if(!player) return null;

        // If I am TIED for first
        if (player.score === leader.score) {
            // I am a leader.
            // Calculate clinch number against the best CONTENDER (highest score that isn't me).
            // If P1=0, P2=0. P1's contender is P2. P2's contender is P1.
            const contender = sorted.find(p => p.id !== playerId);
            if (!contender) return 0; // Should not happen

            const remainingRounds = this.config.maxRounds - this.state.currentRound;
            const stocksPerGame = this.config.customConfig.stocks || 3;
            const maxPointsRemaining = remainingRounds * stocksPerGame;
            
            // Needed to guarantee win:
            // My Current + Needed > Contender Max Possible
            const contenderMax = contender.score + maxPointsRemaining;
            const needed = contenderMax - player.score + 1;
            return Math.max(0, needed);
        } else {
            // Trailer
            const gap = leader.score - player.score;
            return `-${gap}`;
        }
    }
}
