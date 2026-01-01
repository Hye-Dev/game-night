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
import { Player, WinProbabilityHistoryEntry } from "@/lib/logic/types";

interface WinProbabilityGraphProps {
  players: Player[];
  history: WinProbabilityHistoryEntry[];
}

export function WinProbabilityGraph({
  players,
  history,
}: WinProbabilityGraphProps) {
  if (players.length === 0) {
    return null;
  }

  if (!history || history.length === 0) {
    return (
      <div className="w-full h-56 bg-muted/20 p-4 rounded-lg border flex items-center justify-center text-sm text-muted-foreground">
        Win odds unlock once every active player has recorded at least one
        round.
      </div>
    );
  }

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
  const lineConfigs = players.map((player, idx) => ({
    id: player.id,
    color: colors[idx % colors.length],
    label: displayNames.get(player.id) ?? player.name,
  }));

  const chartData = history.map((entry) => {
    const point: Record<string, number | string> = {
      label: entry.label,
      round: entry.round,
    };
    players.forEach((player) => {
      point[player.id] = (entry.values[player.id] ?? 0) * 100;
    });
    return point;
  });

  return (
    <div className="w-full h-56 bg-muted/20 p-4 rounded-lg border">
      <h3 className="text-sm font-semibold mb-2 text-muted-foreground">
        Win Odds Trend
      </h3>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
          <XAxis dataKey="label" stroke="#888888" fontSize={12} />
          <YAxis
            stroke="#888888"
            fontSize={12}
            domain={[0, 100]}
            tickFormatter={(value) => `${value}%`}
            label={{
              value: "Win Probability",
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
              return [
                `${numberValue.toFixed(1)}%`,
                displayNames.get(dataKey) ?? dataKey,
              ];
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
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
