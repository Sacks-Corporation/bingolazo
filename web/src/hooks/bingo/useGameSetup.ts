import { useCallback, useState } from 'react';
import type { GameSettings } from '../../types/bingo';
import { DEFAULT_SETTINGS } from './gameSettings';

/** Ajustes de la partida, con los nombres y valores que va a recibir la API. */
export function useGameSetup() {
  const [playlistId, setPlaylistId] = useState<string | null>(null);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);

  const updateSettings = useCallback((changes: Partial<GameSettings>) => {
    setSettings((current) => ({ ...current, ...changes }));
  }, []);

  return { playlistId, settings, setPlaylistId, updateSettings };
}
