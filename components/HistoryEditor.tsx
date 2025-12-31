import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Player } from "@/lib/logic/types";

interface HistoryEditorProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    players: Player[];
    currentRound: number; // Current round index (so 0 to currentRound - 1 are editable)
    onUpdateRound: (roundIndex: number, scores: { playerId: string; score: number }[]) => void;
}

export function HistoryEditor({ open, onOpenChange, players, currentRound, onUpdateRound }: HistoryEditorProps) {
    const [selectedRound, setSelectedRound] = useState("0");
    const [edits, setEdits] = useState<Record<string, number>>({});

    const activePlayers = players.filter(p => p.status !== 'dropped'); 
    // Note: Dropped players might have history! We should probably show all players who played that round.
    // For simplicity, showing all players provided.

    const handleScoreChange = (playerId: string, val: string) => {
        setEdits(prev => ({
            ...prev,
            [playerId]: parseInt(val) || 0
        }));
    };

    const handleSave = () => {
        const roundIdx = parseInt(selectedRound);
        const updates = Object.entries(edits).map(([pid, score]) => ({ playerId: pid, score }));
        onUpdateRound(roundIdx, updates);
        setEdits({});
        onOpenChange(false);
    };
    
    // Initialize edits when switching rounds
    const onTabChange = (val: string) => {
        setSelectedRound(val);
        const roundIdx = parseInt(val);
        const currentScores: Record<string, number> = {};
        players.forEach(p => {
            const val = p.roundScores[roundIdx];
            if (val !== undefined && val !== null) {
                currentScores[p.id] = val;
            }
        });
        setEdits(currentScores);
    };

    // Generate tabs for past rounds
    const rounds = Array.from({ length: currentRound }, (_, i) => i);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-2xl">
                <DialogHeader>
                    <DialogTitle>Edit Round History</DialogTitle>
                </DialogHeader>

                {rounds.length === 0 ? (
                    <p className="text-muted-foreground">No rounds completed yet.</p>
                ) : (
                    <Tabs value={selectedRound} onValueChange={onTabChange} className="w-full">
                        <div className="w-full overflow-x-auto">
                            <TabsList className="w-auto h-auto justify-start inline-flex">
                                {rounds.map(r => (
                                    <TabsTrigger key={r} value={r.toString()}>
                                        Round {r + 1}
                                    </TabsTrigger>
                                ))}
                            </TabsList>
                        </div>

                        {rounds.map(r => (
                            <TabsContent key={r} value={r.toString()} className="space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                    {players.map(p => {
                                        // Only show if they have a score for this round? 
                                        // Showing all allows retroactive entry if missed.
                                        const score = edits[p.id] !== undefined 
                                            ? edits[p.id] 
                                            : (p.roundScores[r] || 0);
                                        
                                        return (
                                            <div key={p.id} className="space-y-2">
                                                <Label>{p.name}</Label>
                                                <Input 
                                                    type="number" 
                                                    value={score} 
                                                    onChange={(e) => handleScoreChange(p.id, e.target.value)}
                                                />
                                            </div>
                                        );
                                    })}
                                </div>
                            </TabsContent>
                        ))}
                    </Tabs>
                )}

                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button onClick={handleSave}>Save Changes</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
