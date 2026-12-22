import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { verifyBingo } from '../../api/bingo';
import type { VerificationState } from '../../types/bingo';

const LOADING: VerificationState = { status: 'loading' };

function getErrorState(error: unknown): VerificationState {
  if (axios.isAxiosError<{ message?: unknown }>(error)) {
    const status = error.response?.status;
    const message = error.response?.data.message;

    // La API explica el motivo, y reintentar no lo cambia: la sala venció, el
    // jugador ya no está o la partida no está en juego.
    if ((status === 404 || status === 409) && typeof message === 'string') {
      return { status: 'rejected', message };
    }
  }

  return { status: 'error' };
}

/**
 * Le pide a la API que verifique el bingo de un jugador: con cartón digital lo
 * compara con las canciones que ya sonaron y con cartón físico devuelve esas
 * canciones. `playerId` en `null` no pide nada.
 */
export function useVerifyBingo(roomId: string, playerId: string | null) {
  const [attempt, setAttempt] = useState(0);
  const key = `${roomId}:${playerId}:${attempt}`;
  const [result, setResult] = useState({ key, state: LOADING });

  useEffect(() => {
    if (playerId === null) {
      return;
    }

    let cancelled = false;

    verifyBingo(roomId, playerId)
      .then((verification) => {
        if (!cancelled) {
          setResult({ key, state: { status: 'ready', verification } });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setResult({ key, state: getErrorState(error) });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [roomId, playerId, key]);

  const retry = useCallback(() => setAttempt((current) => current + 1), []);

  return { state: result.key === key ? result.state : LOADING, retry };
}
