import axios from 'axios';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getPendingBingos } from '../../api/bingo';
import type {
  BingoCalledEvent,
  BingoCancelledEvent,
  PendingBingos,
  PendingBingosState,
} from '../../types/bingo';
import { useSocket } from '../socket';
import { isRetryable } from './usePlayers';

const RETRY_DELAY_MS = 3000;
const ACK_TIMEOUT_MS = 5000;
const LOADING: PendingBingosState = { status: 'loading' };

function getErrorState(error: unknown): PendingBingosState {
  if (axios.isAxiosError<{ message?: unknown }>(error)) {
    const message = error.response?.data.message;

    if (!isRetryable(error) && typeof message === 'string') {
      return { status: 'rejected', message };
    }
  }

  return { status: 'error' };
}

/**
 * Los bingos que falta resolver en una sala. La API es la fuente de verdad: se
 * piden al montar, en cada (re)conexión y cada vez que un jugador canta o
 * cancela, así que no se pierden al recargar. `refresh` los vuelve a pedir y
 * falla si no se pudo.
 */
export function usePendingBingos(roomId: string) {
  const { socket, isConnected } = useSocket();
  const [result, setResult] = useState({ roomId, state: LOADING });
  // Solo vale la respuesta del último pedido: una anterior puede no incluir al
  // que acaba de cantar.
  const lastRequest = useRef(0);

  const refresh = useCallback(async (): Promise<PendingBingos> => {
    const request = ++lastRequest.current;
    const pending = await getPendingBingos(roomId);

    if (request === lastRequest.current) {
      setResult({ roomId, state: { status: 'ready', pending } });
    }

    return pending;
  }, [roomId]);

  useEffect(() => {
    let cancelled = false;
    let hasJoined = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    const load = async () => {
      clearTimeout(retryTimer);

      try {
        // Primero se entra al grupo de la sala: así no se pierde el aviso de
        // quien cante en el medio. Sin conexión igual se muestra lo guardado.
        if (isConnected && !hasJoined) {
          await socket.timeout(ACK_TIMEOUT_MS).emitWithAck('join-room', roomId);
          hasJoined = true;
        }

        if (!cancelled) {
          await refresh();
        }
      } catch (error) {
        if (cancelled) {
          return;
        }

        const failure = getErrorState(error);

        // Una falla pasajera no borra lo que ya se sabía.
        setResult((current) =>
          failure.status === 'error' &&
          current.roomId === roomId &&
          current.state.status === 'ready'
            ? current
            : { roomId, state: failure },
        );

        if (failure.status === 'error') {
          clearTimeout(retryTimer);
          retryTimer = setTimeout(() => void load(), RETRY_DELAY_MS);
        }
      }
    };

    const handleChange = (event: BingoCalledEvent | BingoCancelledEvent) => {
      if (event.roomId === roomId) {
        void load();
      }
    };

    socket.on('bingo-called', handleChange);
    socket.on('bingo-cancelled', handleChange);
    void load();

    return () => {
      cancelled = true;
      clearTimeout(retryTimer);
      socket.off('bingo-called', handleChange);
      socket.off('bingo-cancelled', handleChange);
    };
  }, [socket, isConnected, roomId, refresh]);

  return { state: result.roomId === roomId ? result.state : LOADING, refresh };
}
