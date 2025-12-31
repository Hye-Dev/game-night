import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { GameModeId } from "@/lib/logic/types";
import { GameRegistry } from "@/lib/logic/GameRegistry";

interface GameSelectorProps {
  onSelect: (modeId: GameModeId) => void;
}

export function GameSelector({ onSelect }: GameSelectorProps) {
    // We could fetch metadata dynamically, but for a nice UI with custom descriptions/icons,
    // we might want to keep some static presentational data, or trust the metadata strings.
    // Let's us metadata for title/desc to be consistent.
    
    const modes = GameRegistry.getAvailableModes();

  return (
    <div className="grid gap-6 md:grid-cols-2 max-w-4xl mx-auto pt-10 px-4">
      {modes.map(modeId => {
          const meta = GameRegistry.getMetadata(modeId);
          return (
            <Card key={modeId} className="hover:border-primary/50 transition-colors cursor-pointer" onClick={() => onSelect(modeId)}>
                <CardHeader>
                <CardTitle>{meta.name}</CardTitle>
                <CardDescription>{meta.description}</CardDescription>
                </CardHeader>
                <CardContent>
                    <Button className="mt-4 w-full" onClick={(e) => { e.stopPropagation(); onSelect(modeId); }}>Select</Button>
                </CardContent>
            </Card>
          );
      })}
    </div>
  );
}
