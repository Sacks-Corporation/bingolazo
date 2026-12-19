import { useState } from 'react';
import { useAuth } from '../../hooks/auth';
import { useGameSetup } from '../../hooks/bingo';
import { usePlaylists } from '../../hooks/youtube';
import type { GameSetup } from '../../types/bingo';
import { GameSetupPage } from './GameSetupPage';

const PENDING_MESSAGE = 'La creación de la sala todavía no está disponible.';
const CHOOSE_MESSAGE = 'Elegí una playlist para crear la sala.';

export function GameSetupPageContainer() {
  const { logout } = useAuth();
  const { status, playlists, reload } = usePlaylists();
  const { playlistId, settings, setPlaylistId, updateSettings } =
    useGameSetup();
  const [notice, setNotice] = useState<string | null>(null);

  // Al recargar, la playlist elegida puede haber dejado de estar disponible.
  const selected = playlists.find(({ id }) => id === playlistId);
  const setup: GameSetup | null = selected
    ? { playlistId: selected.id, ...settings }
    : null;

  let hint: string | null = null;
  if (setup) {
    hint = notice;
  } else if (playlists.length > 0) {
    hint = CHOOSE_MESSAGE;
  }

  const createRoom = () => {
    if (!setup) {
      return;
    }

    // TODO: mandar `setup` a la API cuando exista el endpoint de la partida.
    setNotice(PENDING_MESSAGE);
  };

  return (
    <GameSetupPage
      status={status}
      playlists={playlists}
      playlistId={selected?.id ?? null}
      settings={settings}
      canCreate={setup !== null}
      hint={hint}
      onPlaylistChange={setPlaylistId}
      onReload={reload}
      onReconnect={logout}
      onSettingsChange={updateSettings}
      onCreate={createRoom}
    />
  );
}
