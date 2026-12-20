import type { Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '../bingo';

export type BingoSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export interface SocketContextValue {
  socket: BingoSocket;
  /** true mientras hay conexión con la API. */
  isConnected: boolean;
  /** true desde que la API avisa que empezó la partida de la sala. */
  isGameStarted: boolean;
}
