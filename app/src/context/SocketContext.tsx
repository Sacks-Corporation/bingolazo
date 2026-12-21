import {
  createContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { socket } from '../api/socket';
import { useAuth } from '../hooks/auth';
import type { PlaybackChangedEvent } from '../types/bingo';
import type { SocketContextValue } from '../types/socket';

export const SocketContext = createContext<SocketContextValue | null>(null);

// Socket.IO reconecta solo ante cortes de red, pero no si el servidor rechazó
// la conexión o la cerró él: ahí se reintenta a mano.
const RETRY_DELAY_MS = 5000;
const UNAUTHORIZED = 'unauthorized';

/**
 * Mantiene la conexión con la sala mientras hay un jugador. Si el jugador
 * cambia (entra a otra sala con otro QR) se reconecta y se olvida lo anterior.
 */
export function SocketProvider({ children }: { children: ReactNode }) {
  const { player, logout } = useAuth();
  const playerId = player?.id ?? null;
  const [isConnected, setIsConnected] = useState(false);
  const [isGameStarted, setIsGameStarted] = useState(false);
  const [playback, setPlayback] = useState<PlaybackChangedEvent | null>(null);

  useEffect(() => {
    if (playerId === null) {
      return;
    }

    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    const retryLater = () => {
      clearTimeout(retryTimer);
      retryTimer = setTimeout(() => socket.connect(), RETRY_DELAY_MS);
    };

    const handleConnect = () => setIsConnected(true);

    const handleDisconnect = (reason: string) => {
      setIsConnected(false);

      // Cerrarlo desde acá (cleanup) no es un corte: no hay que reintentar.
      if (!socket.active && reason !== 'io client disconnect') {
        retryLater();
      }
    };

    const handleConnectError = (error: Error) => {
      if (socket.active) {
        return;
      }

      if (error.message === UNAUTHORIZED) {
        // Igual que un 401 HTTP: la sala venció o el jugador ya no está.
        logout();
      } else {
        retryLater();
      }
    };

    const handleGameStarted = () => setIsGameStarted(true);

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.on('game-started', handleGameStarted);
    socket.on('playback-changed', setPlayback);
    socket.connect();

    return () => {
      socket.disconnect();
      clearTimeout(retryTimer);
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
      socket.off('game-started', handleGameStarted);
      socket.off('playback-changed', setPlayback);
      setIsConnected(false);
      setIsGameStarted(false);
      setPlayback(null);
    };
  }, [playerId, logout]);

  const value = useMemo(
    () => ({ socket, isConnected, isGameStarted, playback }),
    [isConnected, isGameStarted, playback],
  );

  return <SocketContext value={value}>{children}</SocketContext>;
}
