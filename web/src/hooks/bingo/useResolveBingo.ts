import axios from 'axios';
import { useEffect, useRef, useState } from 'react';
import { dismissBingo, saveWinner } from '../../api/bingo';
import type { PendingBingos } from '../../types/bingo';

/** `next`: no cambia nada en la API, solo consulta qué falta resolver. */
export type BingoResolution = 'save' | 'dismiss' | 'next';

const ERROR_MESSAGE: Record<BingoResolution, string> = {
  save: 'No pudimos guardar al ganador. Probá de nuevo.',
  dismiss: 'No pudimos descartar el bingo. Probá de nuevo.',
  next: 'No pudimos consultar los bingos pendientes. Probá de nuevo.',
};

function getErrorMessage(error: unknown, resolution: BingoResolution): string {
  if (axios.isAxiosError<{ message?: unknown }>(error)) {
    const status = error.response?.status;
    const message = error.response?.data.message;

    // La API explica el motivo: la sala venció, el jugador ya no está, la
    // partida no está en juego o no quedan jugadores para seguir.
    if ((status === 404 || status === 409) && typeof message === 'string') {
      return message;
    }
  }

  return ERROR_MESSAGE[resolution];
}

/**
 * Resuelve el bingo de un jugador y consulta con `refresh` los que quedan, que
 * le pasa a `onResolved` si la pantalla sigue abierta. Si algo falla, el motivo
 * queda en `error`.
 */
export function useResolveBingo(
  roomId: string,
  refresh: () => Promise<PendingBingos>,
  onResolved: (pending: PendingBingos) => void,
) {
  const [isResolving, setIsResolving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Dos clics seguidos pueden llegar antes de que el botón se deshabilite.
  const isPending = useRef(false);
  // Si se salió de la pantalla mientras se guardaba, no hay que navegar.
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;

    return () => {
      isMounted.current = false;
    };
  }, []);

  const resolve = async (resolution: BingoResolution, playerId?: string) => {
    if (isPending.current) {
      return;
    }

    isPending.current = true;
    setIsResolving(true);
    setError(null);

    try {
      if (playerId !== undefined && resolution === 'save') {
        await saveWinner(roomId, playerId);
      } else if (playerId !== undefined && resolution === 'dismiss') {
        await dismissBingo(roomId, playerId);
      }

      const pending = await refresh();

      if (isMounted.current) {
        onResolved(pending);
      }
    } catch (caught) {
      setError(getErrorMessage(caught, resolution));
    } finally {
      isPending.current = false;
      setIsResolving(false);
    }
  };

  return { isResolving, error, resolve };
}
