import { GameEngine } from '../GameEngine';
import { GameModeMetadata, GameConfig } from '../types';

export class MarioKartVsRace extends GameEngine {
    
    public getMetadata(): GameModeMetadata {
        return {
            id: 'mario-kart-vs-race',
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

        const sorted = [...activePlayers].sort((a, b) => a.score - b.score);
        const leader = sorted[0];

        const remainingRounds = this.config.maxRounds - this.state.currentRound;
        
        const totalRacers = this.config.customConfig.totalRacers || 12;
        const worstPossibleScore = totalRacers;
        const bestPossibleScore = 1;

        activePlayers.forEach(player => {
            if (player.id === leader.id) return;
            const myMinFinal = player.score + (remainingRounds * bestPossibleScore);
            const leaderMaxFinal = leader.score + (remainingRounds * worstPossibleScore);
            if (myMinFinal > leaderMaxFinal) player.status = 'eliminated';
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
        
        // Sort Ascending (Low Score Best)
        const sorted = [...active].sort((a, b) => a.score - b.score);
        const leader = sorted[0];
        const player = this.state.players.find(p => p.id === playerId);
        if(!player) return null;

        // Check if I am TIED for first (my score equals leader's score)
        if (player.score === leader.score) {
            // I am a leader.
            // My "Lead" depends on the next BEST player who isn't ME.
            // If there are multiple people tied for 1st (e.g. P1=0, P2=0, P3=5),
            // Then P1's "Lead" over "2nd Place" (P2) is 0.
            // If P1=0, P2=5. Lead is 5.
            
            // Find the first player in sorted list who isn't me.
            const contender = sorted.find(p => p.id !== player.id);
            if (!contender) return "+0"; // Should not happen with >1 players
            
            const lead = contender.score - player.score;
            return `+${lead}`;
        } else {
            // Trailer
            // Show "Behind"
            const behind = player.score - leader.score;
            return `-${behind}`;
        }
    }
}
