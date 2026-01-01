"use client";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";
import { Player } from "@/lib/logic/types";

interface ScoreHistoryGraphProps {
  players: Player[];
  currentRound: number;
  winCondition: "lowest-score" | "highest-score";
}

export function ScoreHistoryGraph({
  players,
  currentRound,
  winCondition,
}: ScoreHistoryGraphProps) {
  if (players.length === 0 || currentRound === 0) {
    return (
      <div className="w-full h-56 bg-muted/20 p-4 rounded-lg border flex items-center justify-center text-sm text-muted-foreground">
        Score history will appear once at least one round is completed.
      </div>
    );
  }

  const colors = [
    "#e11d48",
    "#2563eb",
    "#16a34a",
    "#d97706",
    "#9333ea",
    "#0891b2",
    "#f59e0b",
    "#10b981",
  ];

  const nameOccurrences = new Map<string, number>();
  const namePosition = new Map<string, number>();
  players.forEach((player, idx) => {
    const baseName = player.name || `Player ${idx + 1}`;
    const current = nameOccurrences.get(baseName) ?? 0;
    nameOccurrences.set(baseName, current + 1);
  });

  const displayNames = new Map<string, string>();
  players.forEach((player, idx) => {
    const baseName = player.name || `Player ${idx + 1}`;
    const total = nameOccurrences.get(baseName) ?? 0;
    if (total <= 1) {
      displayNames.set(player.id, baseName);
    } else {
      const order = (namePosition.get(baseName) ?? 0) + 1;
      namePosition.set(baseName, order);
      displayNames.set(player.id, `${baseName} (${order})`);
    }
  });

  const maxRounds = Math.max(
    ...players.map((player) => player.roundScores.length),
    currentRound
  );
  const chartData: Record<string, number | string | null>[] = [];

  for (let roundIndex = 1; roundIndex <= maxRounds; roundIndex++) {
    const entry: Record<string, number | string | null> = {
      label: `R${roundIndex}`,
      round: roundIndex,
    };

    players.forEach((player) => {
      if (roundIndex > player.roundScores.length) {
        entry[player.id] = null;
        return;
      }

      const cumulative = player.roundScores
        .slice(0, roundIndex)
        .reduce<number>(
          (sum, value) => (typeof value === "number" ? sum + value : sum),
          0
        );
      entry[player.id] = cumulative;
    });

    chartData.push(entry);
  }

  const lineConfigs = players.map((player, idx) => ({
    id: player.id,
    color: colors[idx % colors.length],
    label: displayNames.get(player.id) ?? player.name,
  }));

  return (
    <div className="w-full h-56 bg-muted/20 p-4 rounded-lg border">
      <h3 className="text-sm font-semibold mb-2 text-muted-foreground">
        Score History
      </h3>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
          <XAxis dataKey="label" stroke="#888888" fontSize={12} />
          <YAxis
            stroke="#888888"
            fontSize={12}
            reversed={winCondition === "lowest-score"}
            label={{
              value:
                winCondition === "lowest-score"
                  ? "Points (Lower is Better)"
                  : "Score",
              angle: -90,
              position: "insideLeft",
              style: { textAnchor: "middle", fill: "#888888", fontSize: 10 },
            }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "hsl(var(--card))",
              borderRadius: "8px",
              border: "1px solid hsl(var(--border))",
            }}
            labelStyle={{ color: "hsl(var(--foreground))" }}
            formatter={(value, _label, payload) => {
              const numberValue = typeof value === "number" ? value : 0;
              const dataKey = (payload?.dataKey as string) ?? "";
              return [numberValue, displayNames.get(dataKey) ?? dataKey];
            }}
          />
          <Legend verticalAlign="top" height={36} />
          {lineConfigs.map((config) => (
            <Line
              key={config.id}
              type="monotone"
              dataKey={config.id}
              name={config.label}
              stroke={config.color}
              strokeWidth={2}
              dot={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
