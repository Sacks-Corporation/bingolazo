import type { GameSettings } from '../../types/bingo';
import type { Playlist, PlaylistsStatus } from '../../types/youtube';
import { PlaylistPicker } from './PlaylistPicker';
import { SettingsPanel } from './SettingsPanel';
import { SetupHeader } from './SetupHeader';

interface GameSetupPageProps {
  status: PlaylistsStatus;
  playlists: Playlist[];
  playlistId: string | null;
  settings: GameSettings;
  canCreate: boolean;
  isCreating: boolean;
  hint: string | null;
  hasError: boolean;
  onPlaylistChange: (playlistId: string) => void;
  onReload: () => void;
  onReconnect: () => void;
  onSettingsChange: (changes: Partial<GameSettings>) => void;
  onCreate: () => void;
}

export function GameSetupPage({
  status,
  playlists,
  playlistId,
  settings,
  canCreate,
  isCreating,
  hint,
  hasError,
  onPlaylistChange,
  onReload,
  onReconnect,
  onSettingsChange,
  onCreate,
}: GameSetupPageProps) {
  return (
    <div className="flex min-h-dvh flex-col bg-stage text-cream scheme-dark lg:h-dvh">
      <SetupHeader youtubeStatus={status} />

      <main className="flex min-h-0 flex-1 flex-col gap-10 px-6 py-10 sm:px-12 lg:flex-row lg:gap-12 lg:short:py-6 desktop:px-20 2xl:px-28">
        <section className="flex min-h-0 min-w-0 flex-1 flex-col gap-7">
          <div className="flex flex-col gap-2">
            <h1 className="font-display text-4xl leading-[1.1] font-extrabold desktop:text-5xl">
              Elegí la playlist
            </h1>
            <p className="text-lg text-mist-dark desktop:text-[19px]">
              Estas son las playlists de tu cuenta de YouTube. Las privadas y
              las vacías no aparecen porque no se pueden usar.
            </p>
          </div>

          <PlaylistPicker
            status={status}
            playlists={playlists}
            value={playlistId}
            onChange={onPlaylistChange}
            onReload={onReload}
            onReconnect={onReconnect}
          />
        </section>

        <SettingsPanel
          settings={settings}
          canCreate={canCreate}
          isCreating={isCreating}
          hint={hint}
          hasError={hasError}
          onChange={onSettingsChange}
          onCreate={onCreate}
        />
      </main>
    </div>
  );
}
