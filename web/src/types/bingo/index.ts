/** Segundos que suena cada canción. */
export type GameDuration = 30 | 45 | 60;

/** Filas y columnas del cartón: 4 es un cartón de 4 × 4. */
export type GameSize = 3 | 4 | 5;

export interface GameSettings {
  /** Segundos de pausa entre canciones. */
  interval: number;
  duration: GameDuration;
  size: GameSize;
}

/** Lo que se le va a mandar a la API para crear la partida. */
export interface GameSetup extends GameSettings {
  playlistId: string;
}
