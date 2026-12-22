import { useCallback, useEffect, useRef } from 'react';
import { savePlayback } from '../../api/bingo';
import type { Playback } from '../../types/bingo';
import { isRetryable } from './usePlayers';

const RETRY_DELAY_MS = 3000;

interface SaveQueue {
  roomId: string;
  /** Lo último que falta mandar. */
  pending: Playback | null;
  /** El envío en curso; `null` si no hay. No falla nunca. */
  sending: Promise<void> | null;
  /** false al salir de la pantalla: ya no se reintenta. */
  isActive: boolean;
  retryTimer?: ReturnType<typeof setTimeout>;
}

async function send(queue: SaveQueue): Promise<void> {
  while (queue.pending) {
    const playback = queue.pending;
    queue.pending = null;

    try {
      await savePlayback(queue.roomId, playback);
    } catch (error) {
      if (queue.isActive && isRetryable(error)) {
        // Si mientras tanto llegó uno más nuevo, se reintenta con ese.
        queue.pending ??= playback;
        queue.retryTimer = setTimeout(() => flush(queue), RETRY_DELAY_MS);
        break;
      }
    }
  }

  queue.sending = null;
}

function flush(queue: SaveQueue): void {
  if (queue.sending || !queue.pending) {
    return;
  }

  clearTimeout(queue.retryTimer);
  queue.sending = send(queue);
}

/**
 * Guarda en la API por dónde va la partida, de a un pedido por vez: si hay
 * cambios mientras uno está en curso, después se manda solo el último. Las
 * fallas no se informan: la música sigue y el próximo pedido lo corrige.
 * `settle` espera a que termine el envío en curso, haya salido bien o no.
 */
export function useSavePlayback(roomId: string) {
  const queueRef = useRef<SaveQueue>({
    roomId,
    pending: null,
    sending: null,
    isActive: true,
  });

  useEffect(() => {
    const queue = queueRef.current;
    queue.isActive = true;
    flush(queue);

    return () => {
      queue.isActive = false;
      clearTimeout(queue.retryTimer);
    };
  }, []);

  const save = useCallback((playback: Playback) => {
    queueRef.current.pending = playback;
    flush(queueRef.current);
  }, []);

  const settle = useCallback(
    () => queueRef.current.sending ?? Promise.resolve(),
    [],
  );

  return { save, settle };
}
