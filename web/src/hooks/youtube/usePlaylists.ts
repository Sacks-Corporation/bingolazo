import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { getPlaylists } from '../../api/youtube';
import type { Playlist, PlaylistsStatus } from '../../types/youtube';

interface PlaylistsState {
  status: PlaylistsStatus;
  playlists: Playlist[];
}

const LOADING: PlaylistsState = { status: 'loading', playlists: [] };

// El reproductor de YouTube no puede usar las playlists privadas.
function isPlayable({ privacy, videoCount }: Playlist): boolean {
  return privacy !== 'private' && videoCount > 0;
}

/** Playlists del usuario que se pueden usar en una partida. */
export function usePlaylists() {
  const [state, setState] = useState(LOADING);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    getPlaylists()
      .then((playlists) => {
        if (!cancelled) {
          setState({
            status: 'ready',
            playlists: playlists.filter(isPlayable),
          });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          const isDisconnected =
            axios.isAxiosError(error) && error.response?.status === 403;

          setState({
            status: isDisconnected ? 'disconnected' : 'error',
            playlists: [],
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const reload = useCallback(() => {
    setState(LOADING);
    setAttempt((current) => current + 1);
  }, []);

  return { ...state, reload };
}
