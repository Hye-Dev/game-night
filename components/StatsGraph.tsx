import { } from 'react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';
import { Player } from '@/lib/logic/types';

interface StatsGraphProps {
    players: Player[];
    currentRound: number;
    winCondition: 'lowest-score' | 'highest-score';
}

export function StatsGraph({ players, currentRound, winCondition }: StatsGraphProps) {
    const data = (() => {
        const rounds = [];
        // Generate data points for Round 0 to Current
        for (let i = 0; i <= currentRound; i++) {
            const point: any = { round: i };
            players.forEach(p => {
                // Sum up to round i
                // If value is null, treat as +0
                const scoreAtRound = p.roundScores.slice(0, i).reduce((a, b) => (typeof b === 'number' ? a + b : a), 0);
                point[p.name] = scoreAtRound;
            });
            rounds.push(point);
        }
        return rounds;
    })();

    // Generate colors (basic palette)
    const colors = ['#e11d48', '#2563eb', '#16a34a', '#d97706', '#9333ea', '#0891b2', '#f59e0b', '#10b981'];

    return (
        <div className="w-full h-64 mt-4 bg-muted/20 p-4 rounded-lg border">
            <h3 className="text-sm font-semibold mb-2 text-muted-foreground">Momentum Graph</h3>
            <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="round" stroke="#888888" fontSize={12} />
                    <YAxis 
                        stroke="#888888" 
                        fontSize={12} 
                        reversed={winCondition === 'lowest-score'}
                        label={{ 
                            value: winCondition === 'lowest-score' ? 'Points (Lower is Better)' : 'Score', 
                            angle: -90, 
                            position: 'insideLeft',
                            style: { textAnchor: 'middle', fill: '#888888', fontSize: 10 }
                        }}
                    />
                    <Tooltip 
                        contentStyle={{ backgroundColor: 'hsl(var(--card))', borderRadius: '8px', border: '1px solid hsl(var(--border))' }}
                        labelStyle={{ color: 'hsl(var(--foreground))' }}
                        formatter={(value: number) => [value, 'Score']}
                        itemSorter={(item) => (winCondition === 'lowest-score' ? item.value as number : -(item.value as number))}
                    />
                    <Legend verticalAlign="top" height={36}/>
                    {players.map((p, idx) => (
                        <Line 
                            key={p.id}
                            type="monotone" 
                            dataKey={p.name} 
                            stroke={colors[idx % colors.length]} 
                            strokeWidth={2}
                            dot={false}
                        />
                    ))}
                </LineChart>
            </ResponsiveContainer>
        </div>
    );
}
