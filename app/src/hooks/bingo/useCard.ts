import axios from 'axios';
import { useEffect, useState } from 'react';
import { getCard } from '../../api/bingo';
import type { PlayerCard } from '../../types/bingo';
import { useAuth } from '../auth';

/** `notStarted`: la partida todavía no empezó o ya terminó sin cartón. */
export type CardState =
  | { status: 'loading' | 'notStarted' | 'error' }
  | { status: 'ready'; card: PlayerCard };

interface CardRequest {
  key: string;
  state: CardState;
}

const LOADING: CardState = { status: 'loading' };

/**
 * El cartón del jugador. Es siempre el mismo, así que se pide al abrir la
 * pantalla y no se guarda en el navegador. `playerId` en `null` no pide nada.
 */
export function useCard(playerId: string | null) {
  const { logout } = useAuth();
  const [attempt, setAttempt] = useState(0);
  const key = `${playerId}:${attempt}`;
  const [request, setRequest] = useState<CardRequest>({
    key,
    state: LOADING,
  });

  useEffect(() => {
    if (playerId === null) {
      return;
    }

    let cancelled = false;

    getCard()
      .then((card) => {
        if (!cancelled) {
          setRequest({ key, state: { status: 'ready', card } });
        }
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }

        const status = axios.isAxiosError(error)
          ? error.response?.status
          : null;

        if (status === 401) {
          // La sala venció o el jugador ya no está: hay que registrarse.
          logout();
          return;
        }

        setRequest({
          key,
          state: { status: status === 409 ? 'notStarted' : 'error' },
        });
      });

    return () => {
      cancelled = true;
    };
  }, [playerId, key, logout]);

  return {
    // Mientras llega la respuesta del pedido actual, se muestra cargando.
    state: request.key === key ? request.state : LOADING,
    retry: () => setAttempt((current) => current + 1),
  };
}
