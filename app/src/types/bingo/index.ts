/** Filas y columnas del cartón: 4 es un cartón de 4 × 4. */
export type GameSize = 3 | 4 | 5;

/** Una canción del cartón. */
export interface CardSong {
  /** Id del video de YouTube. */
  id: string;
  title: string;
}

/** El cartón del jugador: `size` × `size` canciones, fila por fila. */
export interface PlayerCard {
  number: number;
  size: GameSize;
  songs: CardSong[];
}

export type PlaybackPhase = 'playing' | 'interval' | 'finished';

/** Por dónde va la partida. No dice qué canción suena. */
export interface PlaybackChangedEvent {
  /** Número de la canción actual, desde 1. */
  song: number;
  total: number;
  phase: PlaybackPhase;
  isPaused: boolean;
}

/** Lo que manda la API por el WebSocket a los jugadores. */
export interface ServerToClientEvents {
  /** La partida empezó: llega al iniciarla y al conectarse si ya empezó. */
  'game-started': () => void;
  /** Cambió la canción, la fase o la pausa. Llega también al conectarse. */
  'playback-changed': (event: PlaybackChangedEvent) => void;
}

/** La respuesta (ack) de la API a un mensaje del jugador. */
export interface AckResponse {
  ok: boolean;
}

/** La respuesta (ack) de la API al cantar bingo. */
export interface BingoAckResponse extends AckResponse {
  /** `too-early`: todavía no sonaron canciones para completar un cartón. */
  reason?: 'too-early';
}

/** Lo que manda el jugador a la API por el WebSocket. */
export interface ClientToServerEvents {
  /** Canta bingo: la API se lo avisa al anfitrión. */
  bingo: (ack: (response: BingoAckResponse) => void) => void;
  /** Se equivocó: la API le avisa al anfitrión que no hay bingo. */
  'cancel-bingo': (ack: (response: AckResponse) => void) => void;
}
