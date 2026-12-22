/** Segundos que suena cada canción. */
export type GameDuration = 30 | 45 | 60;

/** Filas y columnas del cartón: 4 es un cartón de 4 × 4. */
export type GameSize = 2 | 3 | 4 | 5;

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

/** Lo que avisa la API cuando un jugador canta bingo. */
export interface BingoCalledEvent {
  roomId: string;
  player: Player;
}

/** Lo que avisa la API cuando un jugador cancela su bingo. */
export interface BingoCancelledEvent {
  roomId: string;
  playerId: string;
}

/** Los bingos que falta resolver, tal como los guarda la API. */
export interface PendingBingos {
  /** En orden de llegada. */
  players: Player[];
  /** El primero con un cartón válido desde que se detuvo la música. */
  winner: Player | null;
  /** Si quedan jugadores para seguir la partida. */
  canResume: boolean;
}

/** `rejected`: la API no puede informarlos y reintentar no lo cambia. */
export type PendingBingosState =
  | { status: 'loading' | 'error' }
  | { status: 'rejected'; message: string }
  | { status: 'ready'; pending: PendingBingos };

export interface JoinRoomResponse {
  ok: boolean;
}

export interface ServerToClientEvents {
  'player-joined': (event: PlayerJoinedEvent) => void;
  'bingo-called': (event: BingoCalledEvent) => void;
  'bingo-cancelled': (event: BingoCancelledEvent) => void;
}

export interface ClientToServerEvents {
  'join-room': (
    roomId: string,
    ack: (response: JoinRoomResponse) => void,
  ) => void;
}

export interface GameSong {
  /** Id del video de YouTube. */
  id: string;
  title: string;
  /** Segundo del video en el que arranca el fragmento. */
  start: number;
}

export type PlaybackPhase = 'playing' | 'interval' | 'finished';

/** Por dónde va la partida, tal como se guarda en la API. */
export interface Playback {
  /** Posición en `songs` de la canción actual. */
  current: number;
  phase: PlaybackPhase;
  isPaused: boolean;
  /** Segundos que van del fragmento o del intervalo, según `phase`. */
  elapsed: number;
  /** Posiciones de las canciones ya reveladas, en el orden en que salieron. */
  played: number[];
}

export interface GameSongs {
  duration: GameDuration;
  /** Segundos de pausa entre canciones. */
  interval: number;
  /** En el orden en que suenan. */
  songs: GameSong[];
  playback: Playback;
}

/** `notStarted`: la partida no está en juego. */
export type GameSongsState =
  | { status: 'loading' | 'notFound' | 'notStarted' | 'error' }
  | { status: 'ready'; game: GameSongs };

/** Una canción del cartón que se está verificando. */
export interface VerifiedSong {
  /** Id del video de YouTube. */
  id: string;
  title: string;
  isPlayed: boolean;
}

interface VerificationBase {
  /** Número de la canción en la que está la partida, desde 1. */
  song: number;
  player: Player;
  /** Si al ganar este jugador queda con quién seguir jugando. */
  canContinue: boolean;
}

/** El cartón digital de quien cantó bingo comparado con lo que ya sonó. */
export interface DigitalVerification extends VerificationBase {
  cardType: 'digital';
  isValid: boolean;
  /** `size` × `size` canciones, fila por fila. */
  card: { number: number; size: GameSize; songs: VerifiedSong[] };
}

/** Una canción que ya sonó. */
export interface SoundedSong {
  /** Id del video de YouTube. */
  id: string;
  /** Número de la canción en la partida, desde 1. */
  number: number;
  title: string;
}

/** Con cartón físico el anfitrión compara el papel con lo que ya sonó. */
export interface PhysicalVerification extends VerificationBase {
  cardType: 'physical';
  songs: SoundedSong[];
}

export type BingoVerification = DigitalVerification | PhysicalVerification;

/** `rejected`: la API no puede verificarlo y reintentar no lo cambia. */
export type VerificationState =
  | { status: 'loading' | 'error' }
  | { status: 'rejected'; message: string }
  | { status: 'ready'; verification: BingoVerification };

/** `loading`: se pidió la canción y todavía no empezó a sonar. */
export type FragmentPhase = 'loading' | PlaybackPhase | 'error';

/** Por dónde va el reproductor de la TV. */
export interface FragmentState {
  current: number;
  phase: FragmentPhase;
  isPaused: boolean;
  /** El navegador no dejó arrancar el audio: hace falta un clic. */
  isAutoplayBlocked: boolean;
  /** El reproductor de YouTube ya puede recibir canciones. */
  isPlayerReady: boolean;
  played: number[];
  /** Segundos que le quedan al fragmento. */
  remaining: number;
  /** Milisegundos que le quedan al intervalo. */
  intervalLeft: number;
}
