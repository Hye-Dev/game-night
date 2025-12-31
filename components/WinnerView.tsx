"use client";

import { motion } from "framer-motion";
import { Player } from "@/lib/logic/types";
import { Button } from "./ui/button";
import { Trophy } from "lucide-react";
import { useEffect, useState } from "react";

interface WinnerViewProps {
    winner: Player | null | undefined;
    onReset: () => void;
    onPlayAgain: () => void;
}

const ConfettiParticle = ({ delay }: { delay: number }) => {
    const randomX = Math.random() * 100 - 50;
    const randomY = Math.random() * -100 - 50;
    const randomRotate = Math.random() * 360;
    const colors = ['#FFD700', '#FF0000', '#00FF00', '#0000FF', '#FF00FF', '#00FFFF'];
    const color = colors[Math.floor(Math.random() * colors.length)];

    return (
        <motion.div
            className="absolute top-1/2 left-1/2 w-3 h-3 rounded-full"
            style={{ backgroundColor: color }}
            initial={{ opacity: 1, x: 0, y: 0, scale: 0 }}
            animate={{ 
                opacity: 0, 
                x: [0, randomX * 2, randomX * 4], 
                y: [0, randomY * 2, randomY * 4 + 200], // Arc down
                rotate: randomRotate,
                scale: [0, 1, 0]
            }}
            transition={{ duration: 2, delay: delay, ease: "easeOut" }}
        />
    );
};

export function WinnerView({ winner, onReset, onPlayAgain }: WinnerViewProps) {
    const [particles, setParticles] = useState<number[]>([]);

    useEffect(() => {
        // Generate particles
        const count = 50;
        const newParticles = Array.from({ length: count }, (_, i) => i);
        setParticles(newParticles);
    }, []);

    return (
        <div className="relative overflow-hidden bg-gradient-to-br from-primary/5 to-primary/10 border border-primary p-8 rounded-xl text-center space-y-8 min-h-[400px] flex flex-col justify-center">
            {/* Background Flair */}
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-primary to-transparent opacity-50" />
            
            {/* Confetti Container */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
                {particles.map((i) => (
                    <ConfettiParticle key={i} delay={Math.random() * 0.5} />
                ))}
            </div>

            <motion.div 
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", bounce: 0.5 }}
                className="flex flex-col items-center relative z-10"
            >
                <div className="p-4 bg-primary/20 rounded-full mb-4 ring-4 ring-primary/10">
                    <Trophy className="h-16 w-16 text-primary" />
                </div>
                
                <h2 className="text-4xl font-extrabold tracking-tight mb-2">Game Over!</h2>
                
                {winner ? (
                    <div className="space-y-2">
                        <p className="text-muted-foreground text-lg">The winner is</p>
                        <motion.p 
                            className="text-6xl font-black bg-clip-text text-transparent bg-gradient-to-r from-primary to-purple-600 drop-shadow-sm"
                            initial={{ y: 20, scale: 0.5 }}
                            animate={{ y: 0, scale: 1.1 }}
                            transition={{ delay: 0.2, type: "spring" }}
                        >
                            {winner.name}
                        </motion.p>
                    </div>
                ) : (
                    <p className="text-3xl font-bold">It's a Tie!</p>
                )}
            </motion.div>

            <motion.div 
                className="flex justify-center gap-4 relative z-10"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
            >
                <Button variant="outline" onClick={onReset}>Return to Menu</Button>
                <Button size="lg" onClick={onPlayAgain}>Play Again</Button>
            </motion.div>
        </div>
    );
}
