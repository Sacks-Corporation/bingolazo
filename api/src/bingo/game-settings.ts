// Valores permitidos de los ajustes. Son los mismos que ofrece `web/` en
// src/hooks/bingo/gameSettings.ts: si cambian, hay que cambiarlos en los dos.

/** Segundos de pausa entre canciones. */
export const MIN_INTERVAL = 3;
export const MAX_INTERVAL = 15;

/** Segundos que suena cada canción. */
export const DURATIONS = [30, 45, 60] as const;
export type GameDuration = (typeof DURATIONS)[number];

/** Filas y columnas del cartón: 4 es un cartón de 4 × 4. */
export const SIZES = [2, 3, 4, 5] as const;
export type GameSize = (typeof SIZES)[number];
