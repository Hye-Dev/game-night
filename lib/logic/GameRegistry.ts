import { GameEngine } from './GameEngine';
import { MarioKart8DxVsRace } from './modes/MarioKart8DxVsRace';
import { SmashUltimateStock1v1 } from './modes/SmashUltimateStock1v1';
import { GameModeId, GameConfig } from './types';

const MODES: Record<GameModeId, any> = {
    'mk8dx-vs-race': MarioKart8DxVsRace,
    'ssbu-stock-1v1': SmashUltimateStock1v1
};

export class GameRegistry {
    static getAvailableModes(): GameModeId[] {
        return Object.keys(MODES) as GameModeId[];
    }

    static getMetadata(modeId: GameModeId) {
        const DummyClass = MODES[modeId];
        const dummy = new DummyClass({ modeId, maxRounds: 0, customConfig: {} });
        return dummy.getMetadata();
    }

    static createGame(modeId: GameModeId, config: GameConfig): GameEngine {
        const GameClass = MODES[modeId];
        if (!GameClass) throw new Error(`Unknown mode: ${modeId}`);
        return new GameClass(config);
    }
}
