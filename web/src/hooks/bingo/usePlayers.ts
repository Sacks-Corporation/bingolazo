import axios from 'axios';
import { useEffect, useState } from 'react';
import { getPlayers } from '../../api/bingo';
import type { Player, PlayerJoinedEvent } from '../../types/bingo';
import { useSocket } from '../socket';

const RETRY_DELAY_MS = 3000;
const ACK_TIMEOUT_MS = 5000;
const NO_PLAYERS: Player[] = [];

interface PlayersState {
  roomId: string;
  players: Player[];
  isLoaded: boolean;
}

/** Une las listas sin repetir jugadores, en el orden en que se reciben. */
function mergePlayers(...lists: Player[][]): Player[] {
  const byId = new Map<string, Player>();

  for (const player of lists.flat()) {
    if (!byId.has(player.id)) {
      byId.set(player.id, player);
    }
  }

  return [...byId.values()];
}

// Los reintentos solo sirven si la falla puede pasar sola: red caída o API con
// problemas. Un 404 (la sala ya no está) o un 401 (se cierra la sesión) no.
export function isRetryable(error: unknown): boolean {
  if (!axios.isAxiosError(error)) {
    return false;
  }

  const status = error.response?.status;

  return status === undefined || status >= 500;
}

/**
 * Jugadores de una sala: la lista que da la API, más los que entran en vivo.
 * La base es la fuente de verdad, por eso la lista se pide al montar, al
 * recargar y en cada (re)conexión, y no se guarda nada en el navegador.
 */
export function usePlayers(roomId: string) {
  const { socket, isConnected } = useSocket();
  const [state, setState] = useState<PlayersState>({
    roomId,
    players: NO_PLAYERS,
    isLoaded: false,
  });

  useEffect(() => {
    const handlePlayerJoined = (event: PlayerJoinedEvent) => {
      if (event.roomId !== roomId) {
        return;
      }

      setState((current) => {
        const base =
          current.roomId === roomId
            ? current
            : { roomId, players: NO_PLAYERS, isLoaded: false };

        return {
          ...base,
          players: mergePlayers(base.players, [event.player]),
        };
      });
    };

    socket.on('player-joined', handlePlayerJoined);

    return () => {
      socket.off('player-joined', handlePlayerJoined);
    };
  }, [socket, roomId]);

  useEffect(() => {
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    const retryLater = () => {
      retryTimer = setTimeout(() => void load(), RETRY_DELAY_MS);
    };

    const fetchPlayers = async () => {
      try {
        const list = await getPlayers(roomId);

        if (cancelled) {
          return;
        }

        // Los que entraron en vivo mientras se pedía la lista no se pierden.
        setState((current) => {
          const known = current.roomId === roomId ? current.players : [];

          return {
            roomId,
            players: mergePlayers(list, known),
            isLoaded: true,
          };
        });
      } catch (error) {
        if (!cancelled && isRetryable(error)) {
          retryLater();
        }
      }
    };

    const load = async () => {
      if (!isConnected) {
        // Sin socket igual se muestra lo que hay en la base.
        await fetchPlayers();
        return;
      }

      // Primero se entra al grupo de la sala y después se pide la lista: así
      // no se pierde a quien entre en el medio.
      try {
        const { ok } = await socket
          .timeout(ACK_TIMEOUT_MS)
          .emitWithAck('join-room', roomId);

        if (cancelled || !ok) {
          return;
        }
      } catch {
        if (!cancelled) {
          retryLater();
        }
        return;
      }

      await fetchPlayers();
    };

    void load();

    return () => {
      cancelled = true;
      clearTimeout(retryTimer);
    };
  }, [socket, isConnected, roomId]);

  const isCurrent = state.roomId === roomId;

  return {
    players: isCurrent ? state.players : NO_PLAYERS,
    isLoading: !isCurrent || !state.isLoaded,
  };
}
