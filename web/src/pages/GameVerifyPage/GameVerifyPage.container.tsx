import { useLocation, useNavigate, useParams } from 'react-router';
import { useVerifyBingo } from '../../hooks/bingo';
import {
  gamePath,
  type GameState,
  type GameVerifyState,
} from '../../router/paths';
import { GameVerifyPage } from './GameVerifyPage';

export function GameVerifyPageContainer() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  // Quién cantó bingo llega desde el juego. Se conserva al recargar, pero no
  // está si se entra escribiendo la dirección.
  const { state: locationState } = useLocation();
  const player = (locationState as GameVerifyState | null)?.player ?? null;
  const { state, retry } = useVerifyBingo(
    id,
    player?.cardType === 'digital' ? player.id : null,
  );
  const goToGame = () => {
    const state: GameState = { shouldResume: true };
    void navigate(gamePath(id), { replace: true, state });
  };

  if (!player) {
    return (
      <GameVerifyPage
        status="message"
        text="No hay ningún bingo para verificar."
        onBack={goToGame}
      />
    );
  }

  // Provisorio: falta la verificación del cartón físico.
  if (player.cardType === 'physical') {
    return (
      <GameVerifyPage
        status="message"
        text={`¡${player.name} cantó bingo con cartón físico! Por ahora hay que revisarlo a mano.`}
        onBack={goToGame}
      />
    );
  }

  if (state.status === 'loading') {
    return (
      <GameVerifyPage
        status="message"
        text={`¡${player.name} cantó bingo! Verificando su cartón…`}
      />
    );
  }

  if (state.status === 'rejected') {
    return (
      <GameVerifyPage status="message" text={state.message} onBack={goToGame} />
    );
  }

  if (state.status === 'ready') {
    return (
      <GameVerifyPage
        status="ready"
        verification={state.verification}
        onBack={goToGame}
      />
    );
  }

  return (
    <GameVerifyPage
      status="message"
      text="No pudimos verificar el cartón."
      onRetry={retry}
      onBack={goToGame}
    />
  );
}
