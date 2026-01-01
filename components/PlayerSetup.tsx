import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GameModeId } from "@/lib/logic/types";
import { GameRegistry } from "@/lib/logic/GameRegistry";
import { Plus, X } from "lucide-react";

type ConfigValue = string | number;

interface PlayerSetupProps {
  modeId: GameModeId;
  onStart: (
    players: string[],
    config: { maxRounds: number; customConfig: Record<string, ConfigValue> }
  ) => void;
  onBack: () => void;
}

export function PlayerSetup({ modeId, onStart, onBack }: PlayerSetupProps) {
  const [players, setPlayers] = useState<string[]>(["Player 1", "Player 2"]);
  const [customConfig, setCustomConfig] = useState<Record<string, ConfigValue>>(
    {}
  );

  const metadata = useMemo(() => GameRegistry.getMetadata(modeId), [modeId]);

  // Initialize defaults
  useEffect(() => {
    const defaults: Record<string, ConfigValue> = {};
    metadata.configFields.forEach((field) => {
      defaults[field.key] = field.defaultValue as ConfigValue;
    });
    setCustomConfig(defaults);
  }, [metadata]);

  const addPlayer = () => {
    setPlayers([...players, `Player ${players.length + 1}`]);
  };

  const removePlayer = (index: number) => {
    setPlayers(players.filter((_, i) => i !== index));
  };

  const updatePlayerName = (index: number, name: string) => {
    const newPlayers = [...players];
    newPlayers[index] = name;
    setPlayers(newPlayers);
  };

  const updateConfig = (key: string, value: ConfigValue) => {
    setCustomConfig((prev) => ({ ...prev, [key]: value }));
  };

  const handleStartGame = () => {
    const validPlayers = players.filter((p) => p.trim() !== "");
    if (validPlayers.length < 2) return;
    onStart(validPlayers, {
      maxRounds: metadata.defaultMaxRounds,
      customConfig,
    });
  };

  return (
    <Card className="max-w-2xl mx-auto mt-10">
      <CardHeader>
        <CardTitle>Game Setup: {metadata.name}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Dynamic Config Section */}
        <div className="grid grid-cols-2 gap-4">
          {metadata.configFields.map((field) => (
            <div key={field.key} className="space-y-2">
              <Label htmlFor={field.key}>{field.label}</Label>
              <Input
                id={field.key}
                type={field.type === "number" ? "number" : "text"}
                value={customConfig[field.key] ?? ""}
                onChange={(e) => {
                  const rawValue = e.target.value;
                  const val =
                    field.type === "number"
                      ? rawValue === ""
                        ? ""
                        : Number(rawValue)
                      : rawValue;
                  updateConfig(field.key, val);
                }}
                min={field.min}
                max={field.max}
              />
            </div>
          ))}

          <div className="flex items-center space-x-2 pt-8">
            <span className="text-sm text-muted-foreground italic">
              Game length fixed to {metadata.defaultMaxRounds} Rounds
            </span>
          </div>
        </div>

        {/* Players Section */}
        <div className="space-y-4">
          <Label>Players ({players.length})</Label>
          {players.map((player, index) => (
            <div key={index} className="flex gap-2">
              <Input
                value={player}
                onChange={(e) => updatePlayerName(index, e.target.value)}
                placeholder={`Player ${index + 1}`}
              />
              <Button
                variant="ghost"
                size="icon"
                onClick={() => removePlayer(index)}
                disabled={players.length <= 2}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          ))}
          <Button variant="outline" onClick={addPlayer} className="w-full">
            <Plus className="mr-2 h-4 w-4" /> Add Player
          </Button>
        </div>

        <div className="flex justify-between pt-4">
          <Button variant="ghost" onClick={onBack}>
            Back
          </Button>
          <Button
            onClick={handleStartGame}
            disabled={players.some((p) => !p.trim())}
          >
            Start Game
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
