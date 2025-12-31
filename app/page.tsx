"use client";

import { useState } from "react";
import { GameSelector } from "@/components/GameSelector";
import { PlayerSetup } from "@/components/PlayerSetup";
import { ScoreInput } from "@/components/ScoreInput";
import { Leaderboard } from "@/components/Leaderboard";
import { GameEngine } from "@/lib/logic/GameEngine";
import { GameRegistry } from "@/lib/logic/GameRegistry";
import { GameModeId } from "@/lib/logic/types";
import { Button } from "@/components/ui/button";
import { RefreshCcw } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

// New Views
import { RoundInProgress } from "@/components/RoundInProgress";
import { WinnerView } from "@/components/WinnerView";
import { BadgeOverlay } from "@/components/BadgeOverlay";
import { GameEffectsOverlay } from "@/components/GameEffectsOverlay";
import { useAudioManager } from "@/hooks/useAudioManager";

export default function Home() {
  const [modeId, setModeId] = useState<GameModeId | null>(null);
  const [engine, setEngine] = useState<GameEngine | null>(null);
  const [, setUpdateTrigger] = useState(0); 
  const [showResetDialog, setShowResetDialog] = useState(false);

  // Force re-render helper
  const refresh = () => setUpdateTrigger(prev => prev + 1);

  // --- Engine Actions ---

  const handleSelectGame = (id: GameModeId) => {
    setModeId(id);
  };

  const handleStartGame = (players: string[], config: { maxRounds: number; customConfig: Record<string, any> }) => {
    if (!modeId) return;
    const newEngine = GameRegistry.createGame(modeId, {
        modeId,
        maxRounds: config.maxRounds,
        customConfig: config.customConfig,
        players: [] 
    });
    players.forEach(p => newEngine.addPlayer(p));
    setEngine(newEngine);
    refresh();
  };

  const handleStartRound = () => {
      engine?.startRound();
      refresh();
  };

  const handleSubmitScore = (scores: { playerId: string; score: number }[]) => {
    if (!engine) return;
    engine.submitRound(scores);
    refresh();
  };
  
  const handleUpdateRound = (roundIdx: number, scores: { playerId: string; score: number }[]) => {
      if (!engine) return;
      engine.updateRound(roundIdx, scores);
      refresh();
  };

  const handleUndo = () => {
    engine?.undo();
    refresh();
  };

  const handleDropPlayer = (playerId: string) => {
    engine?.dropPlayer(playerId);
    refresh();
  };

  const confirmReset = () => {
    setEngine(null);
    setModeId(null);
    setShowResetDialog(false);
  };

  const handlePlayAgain = () => {
      setEngine(null);
      setModeId(null);
  };

  // Extract Game State
  const gameState = engine?.getState();
  const metadata = engine?.getMetadata();

  // --- Audio Integraton ---
  useAudioManager({
      isRoundInProgress: gameState?.isRoundInProgress || false,
      isGameOver: gameState?.isGameOver || false,
      isTiebreak: (engine && gameState) ? gameState.currentRound >= engine.getConfig().maxRounds : false
  });

  // --- View Rendering ---

  if (!modeId) {
    return (
        <main className="min-h-screen bg-background p-8">
            <h1 className="text-4xl font-extrabold text-center mb-8 tracking-tight">Game Night Score Tracker</h1>
            <GameSelector onSelect={handleSelectGame} />
        </main>
    );
  }

  if (!engine || !gameState || !metadata) {
      return (
        <main className="min-h-screen bg-background p-8">
             <div className="max-w-4xl mx-auto mb-4">
                <Button variant="ghost" onClick={() => setModeId(null)}>← Change Game</Button>
             </div>
             <PlayerSetup modeId={modeId} onStart={handleStartGame} onBack={() => setModeId(null)} />
        </main>
      );
  }

  // Active Game View
  return (
    <main className="min-h-screen bg-background p-4 md:p-8">
        <div className="max-w-5xl mx-auto space-y-8">
            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                     <h2 className="text-2xl font-bold">{metadata.name}</h2>
                     <p className="text-muted-foreground">Round {gameState.currentRound + 1} of {engine.getConfig().maxRounds}</p>
                </div>
                <Button variant="outline" size="icon" onClick={() => setShowResetDialog(true)} title="Reset Game">
                    <RefreshCcw className="h-4 w-4" />
                </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Main Action Area (Left Column) */}
                <div className="lg:col-span-1 order-2 lg:order-1">
                     
                     {/* 1. Game Over View */}
                     {gameState.isGameOver ? (
                         <WinnerView 
                            winner={gameState.winner} 
                            onReset={confirmReset} 
                            onPlayAgain={handlePlayAgain} 
                         />
                     ) 
                     
                     /* 2. Round In Progress View */
                     : gameState.isRoundInProgress ? (
                         <RoundInProgress onFinish={() => {
                             engine.endRoundPhase();
                             refresh();
                         }} />
                     )

                     /* 3. Score Input View (Default when not playing) */
                     : (
                         <ScoreInput 
                            players={gameState.players} 
                            currentRound={gameState.currentRound}
                            metadata={metadata}
                            onSubmit={handleSubmitScore}
                            onUndo={handleUndo}
                            canUndo={gameState.history.length > 0}
                         />
                     )}
                </div>

                {/* Leaderboard Area (Right Column) */}
                <div className="lg:col-span-2 order-1 lg:order-2">
                    <Leaderboard 
                        players={gameState.players}
                        currentRound={gameState.currentRound}
                        totalRounds={engine.getConfig().maxRounds}
                        getMagicNumber={(pid) => engine.getMagicNumber(pid)}
                        onDropPlayer={handleDropPlayer}
                        winCondition={metadata.winCondition}
                        
                        onStartRound={handleStartRound}
                        onUpdateRound={handleUpdateRound}
                        isRoundInProgress={gameState.isRoundInProgress}
                        badges={gameState.badges}
                        getWinProbability={(pid) => engine.getWinProbability(pid)}
                    />
                </div>
            </div>

            {/* Overlays */}
            <BadgeOverlay gameState={gameState} />
            <GameEffectsOverlay gameState={gameState} />

            {/* Reset Dialog */}
            <Dialog open={showResetDialog} onOpenChange={setShowResetDialog}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Reset Game?</DialogTitle>
                        <DialogDescription>
                            Are you sure you want to quit the current game?
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setShowResetDialog(false)}>Cancel</Button>
                        <Button variant="destructive" onClick={confirmReset}>Quit Game</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

        </div>
    </main>
  );
}
