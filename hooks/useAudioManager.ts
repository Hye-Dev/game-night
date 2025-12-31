import { useEffect, useRef } from 'react';
import { Howl } from 'howler';

interface AudioManagerProps {
  isRoundInProgress: boolean;
  isGameOver: boolean;
  isTiebreak: boolean;
}

export function useAudioManager({ isRoundInProgress, isGameOver, isTiebreak }: AudioManagerProps) {
  const musicRef = useRef<Howl | null>(null);
  const tiebreakRef = useRef<Howl | null>(null);
  const winnerRef = useRef<Howl | null>(null);
  const hasWonRef = useRef(false);

  // Initialize Audio
  useEffect(() => {
    // Tournament Loop
    musicRef.current = new Howl({
      src: ['/audio/music/tournament.mp3'], // Path based on user info
      loop: true,
      volume: 0.4, 
      autoplay: false
    });

    // Winner Fanfare
    winnerRef.current = new Howl({
      src: ['/audio/music/winner.mp3'],
      volume: 0.6,
      loop: false
    });

    // Tiebreak Music
    tiebreakRef.current = new Howl({
      src: ['/audio/music/tiebreak.mp3'],
      loop: true,
      volume: 0.4,
      autoplay: false
    });


    return () => {
      musicRef.current?.unload();
      winnerRef.current?.unload();
      tiebreakRef.current?.unload();
    };
  }, []);

  // Manage State
  useEffect(() => {
    if (!musicRef.current) return;

    if (isGameOver) {
        // Game Over Logic
        musicRef.current.stop();
        tiebreakRef.current?.stop();
        if (winnerRef.current && !hasWonRef.current) {
            winnerRef.current.play();
            hasWonRef.current = true;
        }
    } else if (isRoundInProgress) {
        // Round In Progress -> Silence
        musicRef.current.pause();
        tiebreakRef.current?.pause();
    } else {
        // Menu / Score Input -> Play Music
        if (isTiebreak) {
            musicRef.current.stop();
            if (tiebreakRef.current && !tiebreakRef.current.playing()) {
                tiebreakRef.current.play();
            }
        } else {
            tiebreakRef.current?.stop();
            if (!musicRef.current.playing()) {
                musicRef.current.play();
            }
        }
    }
  }, [isRoundInProgress, isGameOver, isTiebreak]);

  // Reset winner flag if game restarts
  useEffect(() => {
      if (!isGameOver) {
          hasWonRef.current = false;
      }
  }, [isGameOver]);
}
