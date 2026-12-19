import type { GameDuration, GameSettings, GameSize } from '../../types/bingo';

// Valores permitidos de los ajustes: la API va a tener que validar los mismos.
export const MIN_INTERVAL = 3;
export const MAX_INTERVAL = 15;
export const DURATIONS: GameDuration[] = [30, 45, 60];
export const SIZES: GameSize[] = [3, 4, 5];

export const DEFAULT_SETTINGS: GameSettings = {
  interval: 5,
  duration: 45,
  size: 4,
};
