import { GameConfig, GameState, Player, GameModeMetadata, GameConfigField } from './types';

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
      recentEvents: []
    };
  }

  // --- Core Actions ---

  public addPlayer(name: string) {
    if (this.state.currentRound > 0) throw new Error("Cannot add players after game starts");
    const newPlayer: Player = {
      id: crypto.randomUUID(),
      name,
      score: 0,
      status: 'active',
      roundScores: []
    };
    this.state.players.push(newPlayer);
  }

  public dropPlayer(playerId: string) {
    this.saveState();
    const player = this.state.players.find(p => p.id === playerId);
    if (player) {
      player.status = 'dropped';
    }
    this.checkGameStatus();
  }

  public undo() {
    if (this.state.history.length === 0) return;
    const previousState = this.state.history.pop();
    if (previousState) {
        this.state = previousState;
    }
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
    this.state.players.forEach(player => {
        if (player.status !== 'dropped') {
             const submitted = scores.find(s => s.playerId === player.id);
             if (submitted) {
                 player.score += submitted.score;
                 player.roundScores.push(submitted.score);
             } else {
                 // Did not play this round (1v1 mode, etc)
                 player.roundScores.push(null);
             }
        } else {
             // Dropped players just exist frozen? 
             // To keep arrays aligned, let's push null too or just rely on status.
             // Best to push null to keep index = round
             player.roundScores.push(null);
        }
    });

    // Increment round count.
    this.state.currentRound++;
    this.state.isRoundInProgress = false;
    
    this.updateBadges();
    this.checkGameStatus();
  }

  // Edit a PAST round
  public updateRound(roundIndex: number, scores: { playerId: string; score: number }[]) {
      this.saveState();
      this.state.recentEvents = [];

      scores.forEach(({ playerId, score }) => {
          const player = this.state.players.find(p => p.id === playerId);
          if (player) {
              if (roundIndex < player.roundScores.length) {
                  // Only update if it was not null? Or allow overwriting null?
                  // Let's allow overwrite, assuming user knows what they are doing.
                  player.roundScores[roundIndex] = score;
                  
                  // Re-calc Total
                  player.score = player.roundScores.reduce((a, b) => (typeof b === 'number' ? a + b : a), 0);
              }
          }
      });
      
      this.updateBadges();
      this.checkGameStatus();
  }

  public modifyScore(playerId: string, delta: number) {
      this.saveState();
      this.state.recentEvents = [];
      const player = this.state.players.find(p => p.id === playerId);
      if (player) {
          player.score += delta;
      }
      this.checkGameStatus();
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
      
      const activePlayers = this.state.players.filter(p => p.status !== 'dropped');
      if (activePlayers.length === 0) return;

      const metadata = this.getMetadata();
      const isLowScoreWins = metadata.winCondition === 'lowest-score';

      if (this.state.currentRound > 0) {
          const lastRoundIdx = this.state.currentRound - 1;
          const prevRoundIdx = this.state.currentRound - 2;
          const prev2RoundIdx = this.state.currentRound - 3;

          // Helper: Find Best Score in a round (ignoring nulls)
          const getRoundBest = (roundIdx: number) => {
              let best = isLowScoreWins ? Infinity : -Infinity;
              let hasData = false;
              activePlayers.forEach(p => {
                  const s = p.roundScores[roundIdx];
                  if (typeof s === 'number') {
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
                  activePlayers.forEach(p => {
                      const s1 = p.roundScores[lastRoundIdx];
                      const s2 = p.roundScores[prevRoundIdx];
                      const s3 = p.roundScores[prev2RoundIdx];
                      
                      if (typeof s1 === 'number' && typeof s2 === 'number' && typeof s3 === 'number') {
                          // Check if they were the best in ALL 3 rounds
                          if (s1 === currentRoundBest && s2 === prevRoundBest && s3 === prev2RoundBest) {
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
                    .map(p => ({ id: p.id, score: p.roundScores[prevRoundIdx] }))
                    .filter(item => typeof item.score === 'number') as { id: string, score: number }[];
               
               if (prevScores.length >= 2) {
                   prevScores.sort((a, b) => isLowScoreWins ? a.score - b.score : b.score - a.score);
                   
                   // Bottom 50%
                   const bottomHalfStart = Math.ceil(prevScores.length / 2);

                   activePlayers.forEach(p => {
                      const sCurrent = p.roundScores[lastRoundIdx];
                      // Must be winner NOW
                      if (typeof sCurrent === 'number' && sCurrent === currentRoundBest) {
                           // Was in bottom half THEN
                           const prevRankIdx = prevScores.findIndex(ps => ps.id === p.id);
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

  private assignBadge(pid: string, badge: string, badges: Record<string, string[]>, newBadges: Record<string, string[]>) {
       if (!badges[pid]) badges[pid] = [];
       badges[pid].push(badge);

       const existing = this.state.badges[pid] || [];
       if (!existing.includes(badge)) {
           if (!newBadges[pid]) newBadges[pid] = [];
           newBadges[pid].push(badge);
       }
  }

  public getWinProbability(playerId: string): string {
      const simulations = 1000;
      const player = this.state.players.find(p => p.id === playerId);
      if (!player || player.status !== 'active') return "0%";
      
      if (this.state.isGameOver) {
          if (!this.state.winner) return "0%";
          if (player.score === this.state.winner.score) return "100%";
          return "0%";
      }

      const meta = this.getMetadata();
      const isLowScoreWins = meta.winCondition === 'lowest-score';
      const maxRounds = this.config.maxRounds;
      let roundsRemaining = maxRounds - this.state.currentRound;

      // In overtime (tiebreak), assume 1 round remaining for probability calculation
      if (roundsRemaining <= 0) roundsRemaining = 1; 

      if (roundsRemaining <= 0) return "0%"; // Should not happen with above check, but safety 

      let wins = 0;
      const activePlayers = this.state.players.filter(p => p.status === 'active');
      const isKoth = meta.inputType === 'koth-1v1';

      // 1. Calculate Stats (Mean + StdDev, ignoring nulls)
      const stats = activePlayers.map(p => {
          const scores = p.roundScores.filter((s): s is number => typeof s === 'number');
          if (scores.length < 2) {
               return { mean: scores.length === 1 ? scores[0] : 5, stdDev: 5 }; 
          }
          const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
          const variance = scores.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / scores.length;
          return { mean, stdDev: Math.sqrt(variance) };
      });

      for (let i = 0; i < simulations; i++) {
          const simScores = activePlayers.map(p => p.score); 
          
          for (let r = 0; r < roundsRemaining; r++) {
               
               // Determine who plays this projected round
               let participatingIndices: number[] = [];
               
               if (isKoth) {
                   if (activePlayers.length < 2) {
                       participatingIndices = activePlayers.map((_, idx) => idx);
                   } else {
                        // Pick 2 random players
                        const idx1 = Math.floor(Math.random() * activePlayers.length);
                        let idx2 = Math.floor(Math.random() * activePlayers.length);
                        while (idx2 === idx1) {
                            idx2 = Math.floor(Math.random() * activePlayers.length);
                        }
                        participatingIndices = [idx1, idx2];
                   }
               } else {
                   // Everyone plays
                   participatingIndices = activePlayers.map((_, idx) => idx);
               }

               participatingIndices.forEach(idx => {
                   const { mean, stdDev } = stats[idx];
                   
                   const u1 = Math.random();
                   const u2 = Math.random();
                   const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
                   
                   let projected = mean + (z * stdDev);
                   
                   projected = Math.round(projected);
                   if (isLowScoreWins && projected < 1) projected = 1;
                   if (!isLowScoreWins && projected < 0) projected = 0;

                   simScores[idx] += projected;
               });
          }

          let winnerIdx = -1;
          let bestScore = isLowScoreWins ? Infinity : -Infinity;
          let currentWinners: number[] = [];
          
          simScores.forEach((s, idx) => {
             let isBetter = false;
             if (isLowScoreWins) {
                 if (s < bestScore) isBetter = true;
             } else {
                 if (s > bestScore) isBetter = true;
             }
             
             if (isBetter) {
                 bestScore = s;
                 currentWinners = [idx];
             } else if (s === bestScore) {
                 currentWinners.push(idx);
             }
          });

          if (currentWinners.length > 0) {
              const randomIndex = Math.floor(Math.random() * currentWinners.length);
              winnerIdx = currentWinners[randomIndex];
          }

          if (winnerIdx !== -1 && activePlayers[winnerIdx].id === playerId) {
              wins++;
          }
      }

      return ((wins / simulations) * 100).toFixed(0) + "%";
  }

  protected checkGameStatus() {
     // Check if we reached (or exceeded) the max rounds
     if (this.state.currentRound >= this.config.maxRounds) {
         
         const active = this.state.players.filter(p => p.status !== 'dropped');
         let isTie = false;

         if (active.length > 0) {
             const meta = this.getMetadata();
             const isLowScoreWins = meta.winCondition === 'lowest-score';
             
             // Sort to check for tie
             // Note: We duplicate array to sort safely
             const sorted = [...active].sort((a, b) => isLowScoreWins ? a.score - b.score : b.score - a.score);
             
             if (sorted.length >= 2) {
                 const first = sorted[0];
                 const second = sorted[1];
                 if (first.score === second.score) {
                     isTie = true;
                     const targetScore = first.score;
                     
                     // Eliminate everyone who doesn't have the target score
                     // This creates a "Sudden Death" among the top contenders
                     active.forEach(p => {
                        if (p.score !== targetScore && p.status !== 'eliminated') {
                            p.status = 'eliminated';
                            this.state.recentEvents?.push({ type: 'elimination', playerId: p.id, playerName: p.name });
                        }
                     });
                 }
             }
         }

         if (isTie) {
             // TIEBREAK DETECTED: Do NOT end game.
             // We continue to next round.
             // We do NOT run checkEliminations here to avoid aggressive elimination in overtime.
             this.state.recentEvents?.push({ type: 'tiebreak' });
             return;
         } else {
             // Normal End
             this.state.isGameOver = true;
             this.state.isRoundInProgress = false; 
             this.determineWinner();
             if (this.state.winner) {
                 this.state.recentEvents?.push({ type: 'winner', playerId: this.state.winner.id, playerName: this.state.winner.name });
             }
             return;
         }
     }

     this.checkEliminations();
     
     const activePlayers = this.state.players.filter(p => p.status === 'active');
     if (activePlayers.length <= 1) {
         this.state.isGameOver = true;
         this.state.isRoundInProgress = false;
         this.determineWinner();
         if (this.state.winner) {
             this.state.recentEvents?.push({ type: 'winner', playerId: this.state.winner.id, playerName: this.state.winner.name });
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
