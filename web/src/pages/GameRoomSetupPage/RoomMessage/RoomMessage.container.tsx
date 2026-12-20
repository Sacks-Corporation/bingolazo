import { useNavigate } from 'react-router';
import { PATHS } from '../../../router/paths';
import { RoomMessage } from './RoomMessage';

interface RoomMessageContainerProps {
  status: 'loading' | 'notFound' | 'error';
  onReload: () => void;
}

export function RoomMessageContainer({
  status,
  onReload,
}: RoomMessageContainerProps) {
  const navigate = useNavigate();

  if (status === 'loading') {
    return <RoomMessage text="Cargando la sala…" />;
  }

  if (status === 'notFound') {
    return (
      <RoomMessage
        text="Esta sala no existe o ya venció."
        action={{
          label: 'Crear otra sala',
          onClick: () => void navigate(PATHS.gameSetup, { replace: true }),
        }}
      />
    );
  }

  return (
    <RoomMessage
      text="No pudimos cargar la sala."
      action={{ label: 'Reintentar', onClick: onReload }}
    />
  );
}
