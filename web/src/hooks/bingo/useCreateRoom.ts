import axios from 'axios';
import { useCallback, useRef, useState } from 'react';
import { createRoom as postRoom } from '../../api/bingo';
import type { GameSetup, Room } from '../../types/bingo';

const MESSAGES = {
  disconnected: 'Hay que volver a conectar YouTube para crear la sala.',
  playlistNotFound: 'Esa playlist ya no está disponible. Elegí otra.',
  unavailable: 'No pudimos crear la sala. Probá de nuevo en unos minutos.',
  unknown: 'No pudimos crear la sala. Probá de nuevo.',
} as const;

function getErrorMessage(error: unknown): string {
  if (!axios.isAxiosError<{ message?: unknown }>(error)) {
    return MESSAGES.unknown;
  }

  const status = error.response?.status;

  if (status === 403) {
    return MESSAGES.disconnected;
  }

  if (status === 404) {
    return MESSAGES.playlistNotFound;
  }

  // La API explica por qué no sirve la playlist: privada o con pocos videos.
  const message = error.response?.data.message;
  if (status === 422 && typeof message === 'string') {
    return message;
  }

  // Sin respuesta (red caída) o 5xx, entre ellos el 503 de YouTube caído.
  return status === undefined || status >= 500
    ? MESSAGES.unavailable
    : MESSAGES.unknown;
}

/**
 * Crea la sala y devuelve la que respondió la API, o `null` si falló (el
 * motivo queda en `error`). `onStalePlaylists` avisa que la lista de playlists
 * quedó vieja: se perdió el permiso de YouTube o la elegida ya no existe.
 */
export function useCreateRoom(onStalePlaylists: () => void) {
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Dos clics seguidos pueden llegar antes de que el botón se deshabilite.
  const isPending = useRef(false);

  const createRoom = async (setup: GameSetup): Promise<Room | null> => {
    if (isPending.current) {
      return null;
    }

    isPending.current = true;
    setIsCreating(true);
    setError(null);

    try {
      return await postRoom(setup);
    } catch (caught) {
      setError(getErrorMessage(caught));

      const status = axios.isAxiosError(caught)
        ? caught.response?.status
        : undefined;
      if (status === 403 || status === 404) {
        onStalePlaylists();
      }

      return null;
    } finally {
      isPending.current = false;
      setIsCreating(false);
    }
  };

  const reset = useCallback(() => {
    setError(null);
  }, []);

  return { isCreating, error, createRoom, reset };
}
