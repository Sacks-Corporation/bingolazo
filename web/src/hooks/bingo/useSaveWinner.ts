import axios from 'axios';
import { useEffect, useRef, useState } from 'react';
import { saveWinner as postWinner } from '../../api/bingo';

const ERROR_MESSAGE = 'No pudimos guardar al ganador. Probá de nuevo.';

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError<{ message?: unknown }>(error)) {
    const status = error.response?.status;
    const message = error.response?.data.message;

    // La API explica el motivo: la sala venció, el jugador ya no está, la
    // partida no está en juego o no quedan jugadores para seguir.
    if ((status === 404 || status === 409) && typeof message === 'string') {
      return message;
    }
  }

  return ERROR_MESSAGE;
}

/**
 * Guarda al ganador para seguir la partida. Devuelve si se pudo y la pantalla
 * sigue abierta; si falló, el motivo queda en `error`.
 */
export function useSaveWinner(roomId: string) {
  const [isSaving, setIsSaving] = useState(false);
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

  const saveWinner = async (playerId: string): Promise<boolean> => {
    if (isPending.current) {
      return false;
    }

    isPending.current = true;
    setIsSaving(true);
    setError(null);

    try {
      await postWinner(roomId, playerId);

      return isMounted.current;
    } catch (caught) {
      setError(getErrorMessage(caught));

      return false;
    } finally {
      isPending.current = false;
      setIsSaving(false);
    }
  };

  return { isSaving, error, saveWinner };
}
