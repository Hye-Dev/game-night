"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Trash2, Edit2, Play, Crown } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Player,
  WinCondition,
  WinProbabilityHistoryEntry,
} from "@/lib/logic/types";
import { cn } from "@/lib/utils";
import { StatsGraph } from "./StatsGraph";
import { ScoreHistoryGraph } from "./ScoreHistoryGraph";
import { HistoryEditor } from "./HistoryEditor";
import { WinProbabilityGraph } from "./WinProbabilityGraph";

interface LeaderboardProps {
  players: Player[];
  currentRound: number;
  totalRounds: number;
  winCondition: WinCondition;
  getMagicNumber: (playerId: string) => number | string | null;
  onDropPlayer: (playerId: string) => void;
  onStartRound: () => void;
  onUpdateRound: (
    roundIdx: number,
    scores: { playerId: string; score: number }[]
  ) => void;
  isRoundInProgress: boolean;
  badges: Record<string, string[]>;
  getWinProbability: (playerId: string) => string;
  winProbabilityHistory: WinProbabilityHistoryEntry[];
  scoreLabel?: string;
  scorePerRoundMax?: number;
}

export function Leaderboard({
  players,
  currentRound,
  totalRounds,
  getMagicNumber,
  onDropPlayer,
  winCondition,
  onStartRound,
  onUpdateRound,
  isRoundInProgress,
  badges,
  getWinProbability,
  winProbabilityHistory,
  scoreLabel,
  scorePerRoundMax,
}: LeaderboardProps) {
  const [playerToDrop, setPlayerToDrop] = useState<string | null>(null);
  const [showHistoryEditor, setShowHistoryEditor] = useState(false);

  // Sort players for display (handle Win Condition)
  const sortedPlayers = [...players].sort((a, b) => {
    if (a.status === "dropped" && b.status !== "dropped") return 1;
    if (a.status !== "dropped" && b.status === "dropped") return -1;

    if (winCondition === "lowest-score") {
      return a.score - b.score;
    } else {
      return b.score - a.score;
    }
  });

  const getRankStyle = (index: number) => {
    if (index === 0) return "bg-yellow-500/10 border-yellow-500/50";
    if (index === 1) return "bg-slate-300/10 border-slate-300/50";
    if (index === 2) return "bg-amber-700/10 border-amber-700/50";
    return "";
  };

  return (
    <Card className="h-full flex flex-col">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle>
          Leaderboard
          {currentRound >= totalRounds && (
            <Badge
              variant="destructive"
              className="ml-2 animate-pulse bg-red-600 text-white border-red-400"
            >
              Tiebreaker Round
            </Badge>
          )}
        </CardTitle>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowHistoryEditor(true)}
          >
            <Edit2 className="h-3 w-3 mr-1" /> Edit History
          </Button>
          {!isRoundInProgress && (
            <Button size="sm" onClick={onStartRound}>
              <Play className="h-3 w-3 mr-1" /> Start Round {currentRound + 1}
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col gap-6">
        {/* Standings Table */}
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[60px]">#</TableHead>
                <TableHead>Player</TableHead>
                <TableHead className="text-right">Score</TableHead>
                <TableHead className="text-right">M# / Gap</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <AnimatePresence initial={false}>
                {sortedPlayers.map((player, index) => {
                  const magicNum = getMagicNumber(player.id);
                  const isPositive =
                    typeof magicNum === "string"
                      ? magicNum.startsWith("+")
                      : typeof magicNum === "number" && magicNum > 0;
                  const displayValue = magicNum === null ? "-" : magicNum;

                  // Proper Tie Handling
                  const firstTieIdx = sortedPlayers.findIndex(
                    (p) =>
                      p.score === player.score && p.status === player.status
                  );
                  const rank = firstTieIdx + 1;

                  const playerBadges = badges[player.id] || [];
                  const winProb = getWinProbability(player.id);

                  return (
                    <motion.tr
                      key={player.id}
                      layout
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className={cn(
                        "border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted block md:table-row",
                        getRankStyle(firstTieIdx),
                        player.status === "dropped" && "opacity-50 grayscale",
                        player.status === "eliminated" && "bg-destructive/10"
                      )}
                      style={{ display: "table-row" }}
                    >
                      <TableCell className="font-medium text-lg w-[60px]">
                        {firstTieIdx === 0 && (
                          <Crown className="h-4 w-4 text-yellow-500 inline mr-1" />
                        )}
                        {rank}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col justify-center">
                          <span className="font-bold text-base">
                            {player.name}
                          </span>
                          {/* Badges */}
                          {playerBadges.length > 0 && (
                            <div className="flex gap-1 mt-1 flex-wrap">
                              {playerBadges.includes("Hot Streak") && (
                                <Badge
                                  variant="default"
                                  className="bg-orange-500 hover:bg-orange-600 text-[10px] h-5 px-1 py-0 gap-1 border-0"
                                >
                                  <span role="img" aria-label="fire">
                                    🔥
                                  </span>{" "}
                                  Hot
                                </Badge>
                              )}
                              {playerBadges.includes("Comeback") && (
                                <Badge
                                  variant="default"
                                  className="bg-blue-500 hover:bg-blue-600 text-[10px] h-5 px-1 py-0 gap-1 border-0"
                                >
                                  <span role="img" aria-label="up">
                                    🆙
                                  </span>{" "}
                                  Comeback
                                </Badge>
                              )}
                              {playerBadges.includes("Consistent") && (
                                <Badge
                                  variant="default"
                                  className="bg-purple-500 hover:bg-purple-600 text-[10px] h-5 px-1 py-0 gap-1 border-0"
                                >
                                  <span role="img" aria-label="scale">
                                    ⚖️
                                  </span>{" "}
                                  Consistent
                                </Badge>
                              )}
                              {playerBadges.includes("Heating Up") && (
                                <Badge
                                  variant="default"
                                  className="bg-green-500 hover:bg-green-600 text-[10px] h-5 px-1 py-0 gap-1 border-0"
                                >
                                  <span role="img" aria-label="chart">
                                    📈
                                  </span>{" "}
                                  Heating Up
                                </Badge>
                              )}
                              {playerBadges.includes("Giant Slayer") && (
                                <Badge
                                  variant="default"
                                  className="bg-rose-700 hover:bg-rose-800 text-[10px] h-5 px-1 py-0 gap-1 border-0 text-white"
                                >
                                  <span role="img" aria-label="sword">
                                    🗡️
                                  </span>{" "}
                                  Giant Slayer
                                </Badge>
                              )}
                            </div>
                          )}
                          {player.status === "eliminated" && (
                            <Badge
                              variant="destructive"
                              className="w-fit text-[10px] h-5 mt-1"
                            >
                              Eliminated
                            </Badge>
                          )}
                          {player.status === "dropped" && (
                            <Badge
                              variant="secondary"
                              className="w-fit text-[10px] h-5 mt-1"
                            >
                              Dropped
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="font-bold text-xl">{player.score}</div>
                        <div
                          className="text-xs text-muted-foreground font-mono"
                          title="Estimated Win Probability"
                        >
                          Win: {winProb}
                        </div>
                      </TableCell>
                      <TableCell
                        className={cn(
                          "text-right font-mono font-bold text-lg",
                          isPositive
                            ? "text-blue-600 dark:text-blue-400"
                            : "text-red-500 dark:text-red-400"
                        )}
                      >
                        {displayValue}
                      </TableCell>
                      <TableCell>
                        {player.status === "active" && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() => setPlayerToDrop(player.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </TableCell>
                    </motion.tr>
                  );
                })}
              </AnimatePresence>
            </TableBody>
          </Table>
        </div>

        <div className="flex flex-col gap-4">
          <WinProbabilityGraph
            players={players}
            history={winProbabilityHistory}
          />

          <StatsGraph
            players={players}
            currentRound={currentRound}
            totalRounds={totalRounds}
            winCondition={winCondition}
          />

          <ScoreHistoryGraph
            players={players}
            currentRound={currentRound}
            winCondition={winCondition}
          />
        </div>
      </CardContent>

      {/* Drop Player Dialog */}
      <Dialog
        open={!!playerToDrop}
        onOpenChange={(open) => !open && setPlayerToDrop(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Drop Player?</DialogTitle>
            <DialogDescription>
              Are you sure you want to drop this player? They will remain on the
              leaderboard but won't participate in future rounds.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPlayerToDrop(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (playerToDrop) onDropPlayer(playerToDrop);
                setPlayerToDrop(null);
              }}
            >
              Drop Player
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <HistoryEditor
        open={showHistoryEditor}
        onOpenChange={setShowHistoryEditor}
        players={players}
        currentRound={currentRound}
        onUpdateRound={onUpdateRound}
        scoreLabel={scoreLabel}
        scoreCap={scorePerRoundMax}
      />
    </Card>
  );
}
