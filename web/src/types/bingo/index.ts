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

/** Lo que se le manda a la API para crear la sala. */
export interface GameSetup extends GameSettings {
  playlistId: string;
}

export type GameStatus = 'waiting' | 'playing' | 'finished';

export interface Game extends GameSetup {
  status: GameStatus;
}

export interface Room {
  id: string;
  /** Lo que escriben los jugadores para entrar. */
  code: string;
  game: Game;
}

/** Lo que muestra la sala de espera. */
export interface RoomSummary {
  code: string;
  playlistTitle: string;
  videoCount: number;
  duration: GameDuration;
}

/** `notFound`: la sala no existe, venció o es de otra persona. */
export type RoomState =
  | { status: 'loading' | 'notFound' | 'error' }
  | { status: 'ready'; room: RoomSummary };

export type CardType = 'digital' | 'physical';

export interface Player {
  id: string;
  name: string;
  cardType: CardType;
}

/** Lo que avisa la API cuando entra un jugador a una sala. */
export interface PlayerJoinedEvent {
  /** La sala a la que entró: sirve para ignorar avisos de otra sala. */
  roomId: string;
  player: Player;
}

export interface JoinRoomResponse {
  ok: boolean;
}

export interface ServerToClientEvents {
  'player-joined': (event: PlayerJoinedEvent) => void;
}

export interface ClientToServerEvents {
  'join-room': (
    roomId: string,
    ack: (response: JoinRoomResponse) => void,
  ) => void;
}
