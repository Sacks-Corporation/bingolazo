import type { GameDuration, GameSettings, GameSize } from '../../types/bingo';

// Valores permitidos de los ajustes. La API valida los mismos en
// api/src/bingo/game-settings.ts: si cambian, hay que cambiarlos en los dos.
export const MIN_INTERVAL = 3;
export const MAX_INTERVAL = 15;
export const DURATIONS: GameDuration[] = [30, 45, 60];
export const SIZES: GameSize[] = [2, 3, 4, 5];

export const DEFAULT_SETTINGS: GameSettings = {
  interval: 5,
  duration: 30,
  size: 2,
};
