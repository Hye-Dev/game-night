import { useState } from "react";
import { Player, GameModeMetadata } from "@/lib/logic/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Undo2 } from "lucide-react";

interface ScoreInputProps {
  players: Player[];
  currentRound: number;
  metadata: GameModeMetadata;
  onSubmit: (scores: { playerId: string; score: number }[]) => void;
  onUndo: () => void;
  canUndo: boolean;
}

export function ScoreInput({
  players,
  currentRound,
  metadata,
  onSubmit,
  onUndo,
  canUndo,
}: ScoreInputProps) {
  const activePlayers = players.filter((p) => p.status === "active");
  const [scores, setScores] = useState<Record<string, string>>({});

  // 1v1 Specific State
  const [playerA, setPlayerA] = useState<string>("");
  const [playerB, setPlayerB] = useState<string>("");

  const handleScoreChange = (id: string, val: string) => {
    setScores((prev) => ({ ...prev, [id]: val }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    let submission: { playerId: string; score: number }[] = [];
    const scoreCap = metadata.scorePerRoundMax;

    if (metadata.inputType === "koth-1v1") {
      if (!playerA || !playerB || playerA === playerB) {
        alert("Please select two different players.");
        return;
      }
      submission = [
        { playerId: playerA, score: parseInt(scores[playerA] || "0", 10) },
        { playerId: playerB, score: parseInt(scores[playerB] || "0", 10) },
      ];
    } else {
      submission = activePlayers.map((p) => ({
        playerId: p.id,
        score: parseInt(scores[p.id] || "0", 10),
      }));
    }

    if (scoreCap !== undefined) {
      const violator = submission.find((entry) => entry.score > scoreCap);
      if (violator) {
        const violatorName =
          players.find((p) => p.id === violator.playerId)?.name ||
          "This player";
        alert(
          `${violatorName} cannot score more than ${scoreCap} points in a round.`
        );
        return;
      }
    }

    onSubmit(submission);
    setScores({});
    // Keep player selection for convenience? Or clear?
    // Maybe keep winner as Player A? Logic is getting fancy. Let's keep selection.
  };

  const inputLabel =
    metadata.scoreLabel ||
    (metadata.winCondition === "lowest-score"
      ? "Place (1 = 1st)"
      : "Points/Stocks");

  return (
    <Card className="max-w-md mx-auto">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle>Round {currentRound + 1} Results</CardTitle>
        {canUndo && (
          <Button
            variant="outline"
            size="sm"
            onClick={onUndo}
            title="Undo last round"
          >
            <Undo2 className="mr-2 h-4 w-4" /> Undo
          </Button>
        )}
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4">
          {metadata.inputType === "all-players" &&
            activePlayers.map((p) => (
              <div key={p.id} className="grid grid-cols-3 gap-4 items-center">
                <Label
                  htmlFor={`score-${p.id}`}
                  className="col-span-2 truncate font-medium text-base"
                >
                  {p.name}
                </Label>
                <Input
                  id={`score-${p.id}`}
                  type="number"
                  placeholder={inputLabel}
                  value={scores[p.id] || ""}
                  onChange={(e) => handleScoreChange(p.id, e.target.value)}
                  className="text-center font-mono text-lg"
                  required
                  min={0}
                  max={metadata.scorePerRoundMax}
                />
              </div>
            ))}

          {metadata.inputType === "koth-1v1" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4">
                <Label>Select Matchup</Label>
                <div className="flex gap-2 items-center">
                  <Select value={playerA} onValueChange={setPlayerA}>
                    <SelectTrigger>
                      <SelectValue placeholder="Player A" />
                    </SelectTrigger>
                    <SelectContent>
                      {activePlayers.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <span className="font-bold">VS</span>
                  <Select value={playerB} onValueChange={setPlayerB}>
                    <SelectTrigger>
                      <SelectValue placeholder="Player B" />
                    </SelectTrigger>
                    <SelectContent>
                      {activePlayers.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {playerA && playerB && (
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="truncate">
                      {activePlayers.find((p) => p.id === playerA)?.name}
                    </Label>
                    <Input
                      type="number"
                      placeholder={inputLabel}
                      value={scores[playerA] || ""}
                      onChange={(e) =>
                        handleScoreChange(playerA, e.target.value)
                      }
                      className="text-center font-bold"
                      required
                      min={0}
                      max={metadata.scorePerRoundMax}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="truncate">
                      {activePlayers.find((p) => p.id === playerB)?.name}
                    </Label>
                    <Input
                      type="number"
                      placeholder={inputLabel}
                      value={scores[playerB] || ""}
                      onChange={(e) =>
                        handleScoreChange(playerB, e.target.value)
                      }
                      className="text-center font-bold"
                      required
                      min={0}
                      max={metadata.scorePerRoundMax}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <p className="text-xs text-muted-foreground text-center pt-2">
            Enter results for the round.
          </p>
        </CardContent>
        <CardFooter>
          <Button type="submit" className="w-full">
            Submit Results
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
