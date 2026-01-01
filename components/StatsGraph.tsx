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
import { buildMomentumSeries } from "@/lib/logic/analytics";

interface StatsGraphProps {
  players: Player[];
  currentRound: number;
  totalRounds: number;
  winCondition: "lowest-score" | "highest-score";
}

export function StatsGraph({
  players,
  currentRound,
  totalRounds,
  winCondition,
}: StatsGraphProps) {
  const activePlayers = players.filter((player) => player.status === "active");
  const allActiveHaveScores =
    activePlayers.length > 0 &&
    activePlayers.every((player) =>
      player.roundScores.some((score) => typeof score === "number")
    );

  const eligibilityMet =
    players.length > 0 && currentRound > 0 && allActiveHaveScores;

  if (!eligibilityMet) {
    return (
      <div className="w-full h-64 mt-4 bg-muted/20 p-4 rounded-lg border flex items-center justify-center text-sm text-muted-foreground">
        Momentum insights unlock once every active player has recorded at least
        one scored round.
      </div>
    );
  }

  const momentumSeries = buildMomentumSeries(
    players,
    winCondition,
    totalRounds
  );

  if (momentumSeries.length === 0) {
    return (
      <div className="w-full h-64 mt-4 bg-muted/20 p-4 rounded-lg border flex items-center justify-center text-sm text-muted-foreground">
        Momentum insights will appear as soon as sufficient round data is
        available.
      </div>
    );
  }

  const nameOccurrences = new Map<string, number>();
  const namePosition = new Map<string, number>();
  players.forEach((player) => {
    const baseName = player.name || "Player";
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

  const chartData = momentumSeries.map((point) => {
    const entry: Record<string, number | string> = {
      round: point.round,
      label: point.label,
    };
    players.forEach((player) => {
      entry[player.id] = point.values[player.id] ?? null;
    });
    return entry;
  });

  const maxAbsMomentum = Math.max(
    1,
    ...momentumSeries.map((point) =>
      Math.max(
        0,
        ...Object.values(point.values).map((value) => Math.abs(value))
      )
    )
  );
  const yRange = Math.ceil((maxAbsMomentum + 0.5) * 10) / 10;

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

  return (
    <div className="w-full h-64 mt-4 bg-muted/20 p-4 rounded-lg border">
      <h3 className="text-sm font-semibold mb-2 text-muted-foreground">
        Momentum Graph
      </h3>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
          <XAxis dataKey="label" stroke="#888888" fontSize={12} />
          <YAxis
            stroke="#888888"
            fontSize={12}
            domain={[-yRange, yRange]}
            label={{
              value: "Momentum (σ vs field)",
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
                `${numberValue.toFixed(2)} σ`,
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
