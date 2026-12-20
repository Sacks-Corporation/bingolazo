import { useState } from 'react';
import type {
  Playlist,
  PlaylistPrivacy,
  PlaylistsStatus,
} from '../../../types/youtube';
import { PlaylistPicker, type PickerMessage } from './PlaylistPicker';

const PRIVACY_LABELS: Record<PlaylistPrivacy, string> = {
  public: 'pública',
  unlisted: 'no listada',
  private: 'privada',
};

function describePlaylist({ videoCount, privacy }: Playlist): string {
  const videos = videoCount === 1 ? '1 video' : `${videoCount} videos`;

  return `${videos} · ${PRIVACY_LABELS[privacy]}`;
}

interface PlaylistPickerContainerProps {
  status: PlaylistsStatus;
  playlists: Playlist[];
  value: string | null;
  onChange: (playlistId: string) => void;
  onReload: () => void;
  onReconnect: () => void;
}

export function PlaylistPickerContainer({
  status,
  playlists,
  value,
  onChange,
  onReload,
  onReconnect,
}: PlaylistPickerContainerProps) {
  const [failedThumbnails, setFailedThumbnails] = useState<string[]>([]);
  let message: PickerMessage | null = null;

  if (status === 'disconnected') {
    message = {
      text: 'No tenemos permiso para leer tus playlists. Ingresá de nuevo con Google y aceptá el permiso de YouTube.',
      // Google puede no mandar un permiso nuevo si ya lo habían aceptado.
      help: {
        text: 'Si ya lo hiciste y sigue igual, quitale el acceso a Bingolazo y volvé a ingresar:',
        linkLabel: 'conexiones de tu cuenta de Google',
        href: 'https://myaccount.google.com/connections',
      },
      isError: true,
      action: 'Volver a ingresar',
      onAction: onReconnect,
    };
  } else if (status === 'error') {
    message = {
      text: 'No pudimos traer tus playlists. Probá de nuevo en unos minutos.',
      isError: true,
      action: 'Reintentar',
      onAction: onReload,
    };
  } else if (status === 'ready' && playlists.length === 0) {
    message = {
      text: 'No encontramos playlists tuyas para usar. Creá una en YouTube que sea pública o no listada y tenga videos, o pegá un link acá abajo.',
      isError: false,
      action: 'Actualizar',
      onAction: onReload,
    };
  }

  return (
    <PlaylistPicker
      isLoading={status === 'loading'}
      message={message}
      options={playlists.map((playlist) => ({
        id: playlist.id,
        title: playlist.title,
        thumbnail: failedThumbnails.includes(playlist.id)
          ? undefined
          : playlist.thumbnail,
        description: describePlaylist(playlist),
        isSelected: playlist.id === value,
      }))}
      onChange={onChange}
      onThumbnailError={(id) =>
        setFailedThumbnails((current) => [...current, id])
      }
    />
  );
}
