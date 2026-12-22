import { Navigate } from 'react-router';
import { useAuth } from '../../hooks/auth';
import { useBingoCall, useCard } from '../../hooks/bingo';
import { useSocket } from '../../hooks/socket';
import { PATHS } from '../../router/paths';
import { BingoButtonPage } from './BingoButtonPage';

export function BingoButtonPageContainer() {
  const { player, isLoading } = useAuth();
  const isPhysical = player?.cardType === 'physical';
  // El cartón dice si la partida empezó y trae el número del cartón.
  const { state, retry } = useCard(isPhysical ? player.id : null);
  const { isCalled, isPending, error, call, cancel } = useBingoCall();
  const { playback } = useSocket();

  if (isLoading) {
    return <BingoButtonPage status="loading" />;
  }

  // Sin jugador, con cartón digital o sin partida empezada, el lugar es el
  // registro: ahí se ve el formulario, el error de sesión o la espera.
  if (!player || !isPhysical || state.status === 'notStarted') {
    return <Navigate to={PATHS.register} replace />;
  }

  if (state.status !== 'ready') {
    return <BingoButtonPage status={state.status} onRetry={retry} />;
  }

  return (
    <BingoButtonPage
      status="ready"
      name={player.name}
      roomCode={player.roomCode}
      cardNumber={state.card.number}
      songNumber={playback?.song}
      minSongs={state.card.size ** 2}
      isCalled={isCalled}
      isPending={isPending}
      error={error}
      onCall={call}
      onCancel={cancel}
    />
  );
}
