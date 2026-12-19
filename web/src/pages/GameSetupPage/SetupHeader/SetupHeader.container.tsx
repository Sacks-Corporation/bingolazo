import { useState } from 'react';
import { useAuth } from '../../../hooks/auth';
import type { PlaylistsStatus } from '../../../types/youtube';
import { SetupHeader } from './SetupHeader';

const STATUS = {
  loading: { label: 'Conectando con YouTube…', dotClassName: 'bg-mist-faint' },
  ready: { label: 'YouTube conectado', dotClassName: 'bg-success' },
  disconnected: {
    label: 'YouTube sin conectar',
    dotClassName: 'bg-danger-soft',
  },
  error: { label: 'YouTube no disponible', dotClassName: 'bg-danger-soft' },
} as const satisfies Record<
  PlaylistsStatus,
  { label: string; dotClassName: string }
>;

interface SetupHeaderContainerProps {
  youtubeStatus: PlaylistsStatus;
}

export function SetupHeaderContainer({
  youtubeStatus,
}: SetupHeaderContainerProps) {
  const { user } = useAuth();
  const [pictureFailed, setPictureFailed] = useState(false);
  const { label, dotClassName } = STATUS[youtubeStatus];

  return (
    <SetupHeader
      userName={user?.name ?? 'Tu cuenta de Google'}
      picture={pictureFailed ? undefined : user?.picture}
      statusLabel={label}
      statusDotClassName={dotClassName}
      onPictureError={() => setPictureFailed(true)}
    />
  );
}
