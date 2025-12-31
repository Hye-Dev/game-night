"use client";

import { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Skull, Swords } from 'lucide-react';
import { GameState, GameEvent } from '@/lib/logic/types';

interface GameEffectsOverlayProps {
    gameState: GameState;
}

export function GameEffectsOverlay({ gameState }: GameEffectsOverlayProps) {
    const [queue, setQueue] = useState<GameEvent[]>([]);
    const [current, setCurrent] = useState<GameEvent | null>(null);
    
    // Track processed events to prevent looping
    // We use a combination of round + type + playerId to be unique?
    // GameEngine clears recentEvents on new actions, but React might re-render.
    // However, recentEvents is a new array ref every time checking status updates it? 
    // No, I modify the array in place in GameEngine. But submitRound creates a new snapshot.
    // Actually, in React, we receive the 'state' object.
    // Let's rely on a Ref to track processed events by some ID if possible, or just index?
    // Since GameEngine resets recentEvents at start of submitRound, we just need to queue what we see.
    // But we might see the same 'recentEvents' array multiple times if other state changes.
    // Let's use a Ref with a Set of stringified events for the CURRENT ROUND.
    
    const processedRef = useRef<Set<string>>(new Set());
    const lastRoundRef = useRef<number>(-1);

    useEffect(() => {
        if (gameState.currentRound !== lastRoundRef.current) {
            processedRef.current.clear();
            lastRoundRef.current = gameState.currentRound;
        }

        if (gameState.recentEvents && gameState.recentEvents.length > 0) {
            const newItems: GameEvent[] = [];
            
            gameState.recentEvents.forEach(event => {
                 let key = `${event.type}`;
                 if ('playerId' in event) key += `-${event.playerId}`;
                 
                 if (!processedRef.current.has(key)) {
                     processedRef.current.add(key);
                     newItems.push(event);
                 }
            });

            if (newItems.length > 0) {
                setQueue(prev => [...prev, ...newItems]);
            }
        }
    }, [gameState.recentEvents, gameState.currentRound]);

    // Process Queue
    useEffect(() => {
        if (!current && queue.length > 0) {
            const next = queue[0];
            setCurrent(next);
            setQueue(prev => prev.slice(1));
        }
    }, [queue, current]);

    // Dismiss Timer
    useEffect(() => {
        if (current) {
            const duration = current.type === 'tiebreak' ? 4000 : 3000;
            const timer = setTimeout(() => {
                setCurrent(null);
            }, duration);
            return () => clearTimeout(timer);
        }
    }, [current]);

    return (
        <AnimatePresence>
            {current && (
                <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 z-[60] flex items-center justify-center pointer-events-none bg-black/40 backdrop-blur-[2px]"
                >
                    {current.type === 'elimination' && 'playerId' in current && (
                        <motion.div 
                            initial={{ scale: 0.2, rotate: -20 }}
                            animate={{ scale: 1, rotate: 0 }}
                            exit={{ scale: 0, rotate: 20 }}
                            className="bg-red-950/90 border-4 border-red-600 p-8 rounded-3xl shadow-2xl flex flex-col items-center text-center max-w-md"
                        >
                            <motion.div 
                                animate={{ scale: [1, 1.2, 1] }} 
                                transition={{ repeat: Infinity, duration: 1 }}
                            >
                                <Skull className="w-32 h-32 text-red-500 mb-4" />
                            </motion.div>
                            <h2 className="text-5xl font-black text-red-500 uppercase tracking-widest mb-2 drop-shadow-md">
                                Eliminated
                            </h2>
                            <p className="text-2xl text-white font-bold">{current.playerName}</p>
                            <p className="text-red-300 mt-2">Better luck next time!</p>
                        </motion.div>
                    )}

                    {current.type === 'tiebreak' && (
                         <motion.div 
                            initial={{ y: -500 }}
                            animate={{ y: 0 }}
                            exit={{ y: 500 }}
                            className="w-full bg-yellow-500/90 py-12 flex flex-col items-center justify-center border-y-8 border-white mb-20 shadow-2xl skew-y-[-3deg]"
                         >
                             <div className="skew-y-[3deg] flex flex-col items-center gap-4">
                                <motion.div
                                    animate={{ rotate: [0, 15, -15, 0] }}
                                    transition={{ duration: 0.5, repeat: Infinity, repeatDelay: 2 }}
                                >
                                    <Swords className="w-24 h-24 text-black" />
                                </motion.div>
                                <h2 className="text-7xl font-black text-black uppercase tracking-tighter drop-shadow-white">
                                    Sudden Death
                                </h2>
                                <p className="text-3xl font-bold text-black/80 uppercase tracking-widest">
                                    Tiebreaker Round
                                </p>
                             </div>
                         </motion.div>
                    )}
                </motion.div>
            )}
        </AnimatePresence>
    );
}
