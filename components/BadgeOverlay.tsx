"use client";

import { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Flame, TrendingUp, Scale, Zap, Sword } from 'lucide-react';
import { GameState } from '@/lib/logic/types';

interface BadgeOverlayProps {
    gameState: GameState;
}

export function BadgeOverlay({ gameState }: BadgeOverlayProps) {
    const [queue, setQueue] = useState<{playerId: string, badge: string, playerName: string}[]>([]);
    const [current, setCurrent] = useState<{playerId: string, badge: string, playerName: string} | null>(null);
    
    // Track processed badges to prevent looping on re-renders
    const processedRef = useRef<Set<string>>(new Set());

    // 1. Queue New Badges
    useEffect(() => {
        if (gameState.newBadges) {
            const newItems: {playerId: string, badge: string, playerName: string}[] = [];
            
            Object.entries(gameState.newBadges).forEach(([pid, badges]) => {
                const player = gameState.players.find(p => p.id === pid);
                if (!player) return;
                
                badges.forEach(b => {
                     const key = `${gameState.currentRound}-${pid}-${b}`;
                     if (!processedRef.current.has(key)) {
                         processedRef.current.add(key);
                         newItems.push({ playerId: pid, badge: b, playerName: player.name });
                     }
                });
            });

            if (newItems.length > 0) {
                setQueue(prev => [...prev, ...newItems]);
            }
        }
    }, [gameState.newBadges, gameState.currentRound]);

    // 2. Process Queue -> Set Current
    useEffect(() => {
        if (!current && queue.length > 0) {
            const next = queue[0];
            setCurrent(next);
            setQueue(prev => prev.slice(1));
        }
    }, [queue, current]);

    // 3. Timer to Dismiss Current
    useEffect(() => {
        if (current) {
            const timer = setTimeout(() => {
                setCurrent(null);
            }, 3000);
            return () => clearTimeout(timer);
        }
    }, [current]);

    return (
        <AnimatePresence>
            {current && (
                <motion.div 
                    initial={{ opacity: 0, scale: 0.5, y: 100 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 1.5, y: -50 }}
                    className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none"
                >
                    <div className="bg-background/90 backdrop-blur-sm border-4 border-yellow-500 p-8 rounded-2xl shadow-2xl flex flex-col items-center gap-4 text-center">
                        <motion.div
                             animate={{ rotate: [0, 10, -10, 0] }}
                             transition={{ repeat: Infinity, duration: 2 }}
                        >
                            {current.badge === 'Hot Streak' && <Flame className="w-24 h-24 text-orange-500 fill-orange-500" />}
                            {current.badge === 'Comeback' && <TrendingUp className="w-24 h-24 text-blue-500" />}
                            {current.badge === 'Consistent' && <Scale className="w-24 h-24 text-purple-500" />}
                            {current.badge === 'Heating Up' && <Zap className="w-24 h-24 text-green-500 fill-green-500" />}
                            {current.badge === 'Giant Slayer' && <Sword className="w-24 h-24 text-rose-600 fill-rose-600" />}
                        </motion.div>
                        <div>
                            <h2 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 to-orange-600 uppercase tracking-tighter">
                                Badge Unlocked!
                            </h2>
                            <p className="text-2xl font-bold mt-2">{current.badge}</p>
                            <p className="text-muted-foreground mt-1">Earned by {current.playerName}</p>
                        </div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
