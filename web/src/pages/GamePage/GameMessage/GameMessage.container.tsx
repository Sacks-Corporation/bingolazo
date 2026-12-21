import { GameMessage } from './GameMessage';

interface GameMessageContainerProps {
  status: 'loading' | 'notFound' | 'notStarted' | 'error';
  onReload: () => void;
  onGoToRoom: () => void;
  onNewRoom: () => void;
}

export function GameMessageContainer({
  status,
  onReload,
  onGoToRoom,
  onNewRoom,
}: GameMessageContainerProps) {
  if (status === 'loading') {
    return <GameMessage text="Cargando la partida…" />;
  }

  if (status === 'notFound') {
    return (
      <GameMessage
        text="Esta sala no existe o ya venció."
        action={{ label: 'Crear otra sala', onClick: onNewRoom }}
      />
    );
  }

  if (status === 'notStarted') {
    return (
      <GameMessage
        text="La partida de esta sala no está en juego."
        action={{ label: 'Ir a la sala', onClick: onGoToRoom }}
      />
    );
  }

  return (
    <GameMessage
      text="No pudimos cargar la partida."
      action={{ label: 'Reintentar', onClick: onReload }}
    />
  );
}
