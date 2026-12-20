import axios from 'axios';
import { useRef, useState } from 'react';
import { startGame as postStart } from '../../api/bingo';

const ERROR_MESSAGE = 'No pudimos iniciar la partida. Probá de nuevo.';

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError<{ message?: unknown }>(error)) {
    const status = error.response?.status;
    const message = error.response?.data.message;

    // La API explica el motivo: la sala venció, no hay jugadores, ya terminó o
    // la playlist ya no alcanza para los cartones.
    if (
      (status === 404 || status === 409 || status === 422) &&
      typeof message === 'string'
    ) {
      return message;
    }
  }

  return ERROR_MESSAGE;
}

/**
 * Inicia la partida de la sala. Devuelve si se pudo; si no, el motivo queda en
 * `error`.
 */
export function useStartGame(roomId: string) {
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Dos clics seguidos pueden llegar antes de que el botón se deshabilite.
  const isPending = useRef(false);

  const startGame = async (): Promise<boolean> => {
    if (isPending.current) {
      return false;
    }

    isPending.current = true;
    setIsStarting(true);
    setError(null);

    try {
      await postStart(roomId);

      return true;
    } catch (caught) {
      setError(getErrorMessage(caught));

      return false;
    } finally {
      isPending.current = false;
      setIsStarting(false);
    }
  };

  return { isStarting, error, startGame };
}
