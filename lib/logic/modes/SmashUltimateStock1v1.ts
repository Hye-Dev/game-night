import { GameEngine } from '../GameEngine';
import { GameModeMetadata, GameConfig } from '../types';

export class SmashUltimateStock1v1 extends GameEngine {

    public getMetadata(): GameModeMetadata {
        return {
            id: 'ssbu-stock-1v1',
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

        const sorted = [...activePlayers].sort((a, b) => b.score - a.score);
        const leader = sorted[0];
        const player = this.state.players.find(p => p.id === playerId);
        if(!player) return null;

        if (player.score === leader.score) {
            const contender = sorted.find(p => p.id !== playerId);
            if (!contender) return 0; 

            const remainingRounds = this.config.maxRounds - this.state.currentRound;
            const stocksPerGame = this.config.customConfig.stocks || 3;
            const maxPointsRemaining = remainingRounds * stocksPerGame;
            
            const contenderMax = contender.score + maxPointsRemaining;
            const needed = contenderMax - player.score + 1;
            return Math.max(0, needed);
        } else {
            const gap = leader.score - player.score;
            return `-${gap}`;
        }
    }
}
