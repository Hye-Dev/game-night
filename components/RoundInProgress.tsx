import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";

interface RoundInProgressProps {
    onFinish: () => void;
}

export function RoundInProgress({ onFinish }: RoundInProgressProps) {
    return (
        <div className="flex flex-col items-center justify-center p-12 border rounded-xl bg-card border-dashed space-y-6 text-center animate-in fade-in zoom-in duration-500">
            <div className="relative">
                <div className="absolute inset-0 bg-primary/20 blur-xl rounded-full animate-pulse" />
                <Loader2 className="h-16 w-16 text-primary animate-spin relative z-10" />
            </div>
            
            <div className="space-y-2">
                <h2 className="text-3xl font-bold tracking-tight">Round in Progress</h2>
                <p className="text-muted-foreground text-lg">Focus on the game! Music is paused.</p>
            </div>

            <Button size="lg" className="w-full max-w-xs text-lg h-12" onClick={onFinish}>
                Finish Round & Enter Scores
            </Button>
        </div>
    );
}
