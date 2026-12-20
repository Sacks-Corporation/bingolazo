import { useNavigate } from 'react-router';
import { useAuth } from '../../hooks/auth';
import { useCreateRoom, useGameSetup } from '../../hooks/bingo';
import { usePlaylistLink, usePlaylists } from '../../hooks/youtube';
import { gameRoomSetupPath } from '../../router/paths';
import type { GameSettings, GameSetup } from '../../types/bingo';
import { GameSetupPage } from './GameSetupPage';

const CHOOSE_MESSAGE = 'Elegí una playlist para crear la sala.';

export function GameSetupPageContainer() {
  const { logout } = useAuth();
  const { status, playlists, addPlaylist, reload } = usePlaylists();
  const playlistLink = usePlaylistLink(reload);
  const { playlistId, settings, setPlaylistId, updateSettings } =
    useGameSetup();
  const navigate = useNavigate();
  const { isCreating, error, createRoom, reset } = useCreateRoom(reload);

  // Al recargar, la playlist elegida puede haber dejado de estar disponible.
  const selected = playlists.find(({ id }) => id === playlistId);
  const setup: GameSetup | null = selected
    ? { playlistId: selected.id, ...settings }
    : null;

  let hint: string | null = null;
  if (error) {
    hint = error;
  } else if (!setup && playlists.length > 0) {
    hint = CHOOSE_MESSAGE;
  }

  // Un cambio en los ajustes limpia el error. Mientras se crea la sala no se
  // aplican cambios, para que la sala coincida con lo que se ve.
  const changePlaylist = (id: string) => {
    if (!isCreating) {
      // La última elección manda: un link que se estaba buscando se descarta.
      playlistLink.cancel();
      reset();
      setPlaylistId(id);
    }
  };

  const addFromLink = async (link: string) => {
    const playlist = await playlistLink.search(link);

    if (playlist) {
      addPlaylist(playlist);
      reset();
      setPlaylistId(playlist.id);
    }

    return playlist;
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
      canCreate={setup !== null && !isCreating && !playlistLink.isSearching}
      isCreating={isCreating}
      hint={hint}
      hasError={error !== null}
      isSearchingLink={playlistLink.isSearching}
      linkError={playlistLink.error}
      onPlaylistChange={changePlaylist}
      onLinkSearch={addFromLink}
      onLinkClear={playlistLink.cancel}
      onReload={reload}
      onReconnect={logout}
      onSettingsChange={changeSettings}
      onCreate={() => {
        if (setup) {
          void createRoom(setup).then((room) => {
            if (room) {
              void navigate(gameRoomSetupPath(room.id));
            }
          });
        }
      }}
    />
  );
}
