import axios from 'axios';
import { useCallback, useRef, useState } from 'react';
import { getPlaylist } from '../../api/youtube';
import type { Playlist } from '../../types/youtube';
import { getPlaylistId } from './getPlaylistId';

const MESSAGES = {
  invalidLink:
    'Ese link no es de una playlist de YouTube. Tiene que incluir “list=”.',
  notFound: 'No encontramos esa playlist. Revisá el link y que no sea privada.',
  private: 'Esa playlist es privada. Cambiala a pública o no listada.',
  empty: 'Esa playlist no tiene videos.',
  unavailable: 'No pudimos buscar la playlist. Probá de nuevo en unos minutos.',
} as const;

/**
 * Busca una playlist por su link. `onDisconnected` avisa que se perdió el
 * permiso de YouTube.
 */
export function usePlaylistLink(onDisconnected: () => void) {
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Solo vale la última búsqueda: las anteriores se descartan al responder.
  const lastSearch = useRef(0);

  /** Devuelve la playlist si se puede usar; si no, deja el motivo en `error`. */
  const search = async (link: string): Promise<Playlist | null> => {
    const current = ++lastSearch.current;
    const id = getPlaylistId(link);

    if (!id) {
      setIsSearching(false);
      setError(MESSAGES.invalidLink);
      return null;
    }

    setIsSearching(true);
    setError(null);

    let playlist: Playlist | null = null;
    let problem: string | null = null;
    let isDisconnected = false;

    try {
      playlist = await getPlaylist(id);

      if (playlist.privacy === 'private') {
        problem = MESSAGES.private;
      } else if (playlist.videoCount === 0) {
        problem = MESSAGES.empty;
      }
    } catch (caught) {
      const status = axios.isAxiosError(caught)
        ? caught.response?.status
        : undefined;

      isDisconnected = status === 403;
      // 400: el id del link no tiene un formato válido.
      problem =
        status === 404 || status === 400
          ? MESSAGES.notFound
          : MESSAGES.unavailable;
    }

    if (current !== lastSearch.current) {
      return null;
    }

    setIsSearching(false);

    if (isDisconnected) {
      onDisconnected();
      return null;
    }

    setError(problem);
    return problem ? null : playlist;
  };

  /** Descarta la búsqueda en curso y el último error. */
  const cancel = useCallback(() => {
    lastSearch.current++;
    setIsSearching(false);
    setError(null);
  }, []);

  return { isSearching, error, search, cancel };
}
