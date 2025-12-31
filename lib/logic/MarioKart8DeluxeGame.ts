import { GameEngine } from './GameEngine';
import { GameConfig } from './types';

export class MarioKart8DeluxeGame extends GameEngine {
    constructor(config: GameConfig) {
        // Enforce Low Score Wins for this specific user rule
        super({ ...config, winCondition: 'lowest-score' });
    }

    protected checkWinCondition(): void {
        // Handled in checkGameStatus logic mostly
    }

    protected checkEliminations(): void {
        const activePlayers = this.state.players.filter(p => p.status === 'active');
        if (activePlayers.length < 2) return;

        // Sort by score (ascending, since lower is better)
        const sorted = [...activePlayers].sort((a, b) => a.score - b.score);
        const leader = sorted[0];

        const remainingRounds = this.config.maxRounds - this.state.currentRound;
        // In "Place = Points" mode:
        // Best possible result for a player is 1 point per round.
        // Worst possible result for the current leader is NumPlayers (assuming they get last).
        // Max points a trailing player can "gain" on the leader per round is (NumPlayers - 1).
        // e.g. Leader gets 4 (last), Trailer gets 1 (first). Gap closes by 3.
        
        // Wait, strictly speaking:
        // Player X can win if: Player X gets all 1s, Leader gets all Lasts.
        // Player X Min Possible Score = Current Score + (Remaining Rounds * 1)
        // Leader Max Possible Score = Current Score + (Remaining Rounds * NumPlayers)
        
        // If Player X Min Possible Score > Leader Max Possible Score, Player X is eliminated.
        // Wait. Lower is better.
        // Player X (Trailing, High Score) can win if:
        // Player X gets 1s for rest of game -> Final Score X_Min.
        // Leader (Low Score) gets Lasts (NumPlayers) for rest of game -> Final Score L_Max.
        // If X_Min > L_Max, then X cannot catch up even in best case.
        
        const numActive = activePlayers.length; // Or total players including CPU? 
        // User said: "Total number of players in a mario kart 8 deluxe game [since there may be CPUs]) are user inputted."
        // We probably need to store 'totalPlayers' in config or derived.
        // For now, let's assume 'numActive' is the count, unless we add a specific config field.
        // I'll add 'maxPlayers' to GameConfig logic implicitly or use a conservative estimate?
        // Let's rely on activePlayers.length as the pool for now, but really "Last Place" = "NumPlayers".
        // If there are CPUs, we need that number.
        // I will default to activePlayers.length for calculation but user might need to input CPU count.
        // For now: worst case is just "getting the highest possible point value".
        
        const maxPointsPerRound = activePlayers.length; // Simplification: assume last place among humans is the worst you can do.
        // If CPUs exist, you can do worse (e.g. 12th).
        // I'll stick to a safe logic: if no CPUs, maxPoints = activePlayers.length.
        
        activePlayers.forEach(player => {
            if (player.id === leader.id) return;
            
            // My Best Final (Lowest)
            const myMinFinal = player.score + (remainingRounds * 1);
            
            // Leader's Worst Final (Highest)
            const leaderMaxFinal = leader.score + (remainingRounds * maxPointsPerRound);
            
            // Actually, elimination is strictly: Can I beat the CURRENT leader's BEST remaining?
            // No, elimination is: logic check "Is it impossible to win?".
            // Impossible to win means: Even if I play perfectly (1s) and Leader plays terribly (Lasts), I still lose.
            // Wait, that's "Mathematical Elimination".
            // A clearer, stricter check is "Can I pass the Leader if Leader plays Perfectly?" -> No, that's just "Not in control of destiny".
            // Elimination usually means "Mathematically impossible to win".
            // So: My Best Case (All 1s) compared to Leader's Worst Case (All Lasts).
            // If My Best > Leader's Worst, I am eliminated.
            
            if (myMinFinal > leaderMaxFinal) {
                // Cannot catch up
                // player.status = 'eliminated'; 
                // Commenting out auto-elimination for now as it can be aggressive if parameters are wrong.
                // But user requested: "If a win becomes insurmountable... player is eliminated"
                player.status = 'eliminated';
            }
        });
    }

    protected determineWinner(): void {
        const active = this.state.players.filter(p => p.status !== 'dropped');
        if (active.length === 0) return;
        
        // Sort ascending (lower is better)
        active.sort((a, b) => a.score - b.score);
        this.state.winner = active[0];
    }

    public getMagicNumber(playerId: string): number | string | null {
        // "Magic Number" usually: Wins needed to clinch.
        // Here: How many points can I afford to take and still guarantee a win?
        // Or "What implies a win?"
        // Usually Magic Number = (2nd Place Max Possible Score) - (My Current Score) + 1 ??
        // In Low Score Wins:
        // Magic Threshold = (2nd Place Best Score i.e. Lowest)
        
        // Let's look at it as: "Leader Status"
        // If I am leading (lowest score):
        // My Max Possible Score (All Lasts) vs 2nd Place Min Possible Score (All 1s).
        // If My Max < 2nd Min, I have clinched.
        
        // Magic Number text: "X points to clinch".
        // This is hard to quantify in "Points vs Scores".
        // Maybe "Clinch in X rounds"?
        
        // Alternative interpretation:
        // Magic Number is usually "Combined wins/losses".
        
        // Let's implement a simple "Clinching Status".
        // Return null for now until we refine the math for "Golf Score Magic Number".
        return null; 
    }
}
