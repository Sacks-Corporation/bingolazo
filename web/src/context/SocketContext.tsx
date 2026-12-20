import {
  createContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { socket } from '../api/socket';
import { useAuth } from '../hooks/auth';
import type { SocketContextValue } from '../types/socket';

export const SocketContext = createContext<SocketContextValue | null>(null);

// Socket.IO reconecta solo ante cortes de red, pero no si el servidor rechazó
// la conexión o la cerró él: ahí se reintenta a mano.
const RETRY_DELAY_MS = 5000;
const UNAUTHORIZED = 'unauthorized';

export function SocketProvider({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const userId = user?.id ?? null;
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (userId === null) {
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
        // Igual que un 401 HTTP: la sesión ya no sirve.
        logout();
      } else {
        retryLater();
      }
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.connect();

    return () => {
      socket.disconnect();
      clearTimeout(retryTimer);
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
      setIsConnected(false);
    };
  }, [userId, logout]);

  const value = useMemo(() => ({ socket, isConnected }), [isConnected]);

  return <SocketContext value={value}>{children}</SocketContext>;
}
