import { useAuth } from '../../hooks/auth';
import { useCreateRoom, useGameSetup } from '../../hooks/bingo';
import { usePlaylists } from '../../hooks/youtube';
import type { GameSettings, GameSetup } from '../../types/bingo';
import { GameSetupPage } from './GameSetupPage';

const CHOOSE_MESSAGE = 'Elegí una playlist para crear la sala.';

export function GameSetupPageContainer() {
  const { logout } = useAuth();
  const { status, playlists, reload } = usePlaylists();
  const { playlistId, settings, setPlaylistId, updateSettings } =
    useGameSetup();
  const { room, isCreating, error, createRoom, reset } = useCreateRoom(reload);

  // Al recargar, la playlist elegida puede haber dejado de estar disponible.
  const selected = playlists.find(({ id }) => id === playlistId);
  const setup: GameSetup | null = selected
    ? { playlistId: selected.id, ...settings }
    : null;

  let hint: string | null = null;
  if (error) {
    hint = error;
  } else if (room) {
    hint = `¡Sala creada! El código es ${room.code}.`;
  } else if (!setup && playlists.length > 0) {
    hint = CHOOSE_MESSAGE;
  }

  // Un cambio en los ajustes habilita crear otra sala. Mientras se crea una no
  // se aplican cambios, para que la sala coincida con lo que se ve.
  const changePlaylist = (id: string) => {
    if (!isCreating) {
      reset();
      setPlaylistId(id);
    }
  };

  const changeSettings = (changes: Partial<GameSettings>) => {
    if (!isCreating) {
      reset();
      updateSettings(changes);
    }
  };

  return (
    <GameSetupPage
      status={status}
      playlists={playlists}
      playlistId={selected?.id ?? null}
      settings={settings}
      canCreate={setup !== null && room === null && !isCreating}
      isCreating={isCreating}
      hint={hint}
      hasError={error !== null}
      onPlaylistChange={changePlaylist}
      onReload={reload}
      onReconnect={logout}
      onSettingsChange={changeSettings}
      onCreate={() => {
        if (setup) {
          void createRoom(setup);
        }
      }}
    />
  );
}
