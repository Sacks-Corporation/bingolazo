import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { getGameSongs } from '../../api/bingo';
import type { GameSongsState } from '../../types/bingo';

const LOADING: GameSongsState = { status: 'loading' };

function getErrorStatus(error: unknown): 'notFound' | 'notStarted' | 'error' {
  const status = axios.isAxiosError(error) ? error.response?.status : undefined;

  if (status === 404) {
    return 'notFound';
  }

  return status === 409 ? 'notStarted' : 'error';
}

/** Las canciones de la partida de la sala con ese `id` y por dónde va. */
export function useGameSongs(id: string) {
  const [result, setResult] = useState({ id, state: LOADING });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    getGameSongs(id)
      .then((game) => {
        if (!cancelled) {
          setResult({ id, state: { status: 'ready', game } });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setResult({ id, state: { status: getErrorStatus(error) } });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [id, attempt]);

  const reload = useCallback(() => {
    setResult({ id, state: LOADING });
    setAttempt((current) => current + 1);
  }, [id]);

  return { state: result.id === id ? result.state : LOADING, reload };
}
