import { io } from 'socket.io-client';
import type { BingoSocket } from '../types/socket';
import { getToken } from './token';

// Socket.IO toma el path de la URL como namespace: se usa solo el origin. Sin
// VITE_API_URL es el de la página, y Vite reenvía /socket.io a la API.
const url = new URL(import.meta.env.VITE_API_URL || '/', window.location.origin)
  .origin;

/**
 * Única conexión con la API. No se conecta sola: lo hace el SocketContext
 * mientras hay un jugador. El token va en el handshake (nunca en la URL) y se
 * lee en cada conexión, para que una reconexión use el vigente.
 */
export const socket: BingoSocket = io(url, {
  autoConnect: false,
  auth: (callback) => callback({ token: getToken() }),
});
