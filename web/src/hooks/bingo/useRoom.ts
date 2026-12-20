import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { getRoom } from '../../api/bingo';
import type { RoomState } from '../../types/bingo';

const LOADING: RoomState = { status: 'loading' };

/** Datos de la sala con ese `id`, para la sala de espera. */
export function useRoom(id: string) {
  const [state, setState] = useState(LOADING);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    getRoom(id)
      .then((room) => {
        if (!cancelled) {
          setState({ status: 'ready', room });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          const isNotFound =
            axios.isAxiosError(error) && error.response?.status === 404;

          setState({ status: isNotFound ? 'notFound' : 'error' });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [id, attempt]);

  const reload = useCallback(() => {
    setState(LOADING);
    setAttempt((current) => current + 1);
  }, []);

  return { state, reload };
}
