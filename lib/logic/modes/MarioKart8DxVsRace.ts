import { GameEngine } from '../GameEngine';
import { GameModeMetadata, GameConfig } from '../types';

export class MarioKart8DxVsRace extends GameEngine {
    
    public getMetadata(): GameModeMetadata {
        return {
            id: 'mk8dx-vs-race',
            name: 'Mario Kart 8 Deluxe - VS Race',
            description: '8 Races. Low Score Wins. Configurable CPU count.',
            winCondition: 'lowest-score',
            inputType: 'all-players',
            configFields: [
                {
                    key: 'totalRacers',
                    label: 'Total Racers (inc. CPUs)',
                    type: 'number',
                    defaultValue: 12,
                    min: 2,
                    max: 12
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
        
        // Skip elimination checking if we are in overtime (tiebreaker)
        // or effectively last round, to assume all contenders play.
        const remainingRounds = this.config.maxRounds - this.state.currentRound;
        if (remainingRounds <= 0) return;

        const sorted = [...activePlayers].sort((a, b) => a.score - b.score);
        const leader = sorted[0];

        // remainingRounds is already calculated above
        
        const totalRacers = this.config.customConfig.totalRacers || 12;
        const worstPossibleScore = totalRacers;
        const bestPossibleScore = 1;

        activePlayers.forEach(player => {
            if (player.id === leader.id) return;
            const myMinFinal = player.score + (remainingRounds * bestPossibleScore);
            const leaderMaxFinal = leader.score + (remainingRounds * worstPossibleScore);
            if (myMinFinal > leaderMaxFinal) {
                player.status = 'eliminated';
                this.state.recentEvents?.push({ type: 'elimination', playerId: player.id, playerName: player.name });
            }
        });
    }

    protected determineWinner(): void {
        const active = this.state.players.filter(p => p.status !== 'dropped');
        if (active.length === 0) return;
        active.sort((a, b) => a.score - b.score);
        this.state.winner = active[0];
    }

    public getMagicNumber(playerId: string): number | string | null {
        const active = this.state.players.filter(p => p.status === 'active');
        if (active.length < 2) return null;
        
        const sorted = [...active].sort((a, b) => a.score - b.score);
        const leader = sorted[0];
        const player = this.state.players.find(p => p.id === playerId);
        if(!player) return null;

        if (player.score === leader.score) {
            const contender = sorted.find(p => p.id !== player.id);
            if (!contender) return "+0";
            const lead = contender.score - player.score;
            return `+${lead}`;
        } else {
            const behind = player.score - leader.score;
            return `-${behind}`;
        }
    }
}
