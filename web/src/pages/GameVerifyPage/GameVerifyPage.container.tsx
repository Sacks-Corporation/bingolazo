import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { useSaveWinner, useVerifyBingo } from '../../hooks/bingo';
import {
  gamePath,
  PATHS,
  type GameState,
  type GameVerifyState,
} from '../../router/paths';
import { GameVerifyPage } from './GameVerifyPage';

/** Tras dar por válido, cuánto se ignoran los botones del resultado. */
const ACCEPT_LOCK_MS = 700;

export function GameVerifyPageContainer() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  // Quién cantó bingo llega desde el juego. Se conserva al recargar, pero no
  // está si se entra escribiendo la dirección.
  const { state: locationState } = useLocation();
  const player = (locationState as GameVerifyState | null)?.player ?? null;
  const { state, retry } = useVerifyBingo(id, player?.id ?? null);
  const { isSaving, error, saveWinner } = useSaveWinner(id);
  // El anfitrión dio por válido un cartón físico. No se guarda en la API.
  const [isAccepted, setIsAccepted] = useState(false);
  // «Seguir jugando» aparece donde estaba «Dar por válido»: sin esto, un doble
  // clic guardaría al ganador sin querer.
  const [isLocked, setIsLocked] = useState(false);

  useEffect(() => {
    if (!isLocked) {
      return;
    }

    const timer = setTimeout(() => setIsLocked(false), ACCEPT_LOCK_MS);

    return () => clearTimeout(timer);
  }, [isLocked]);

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

  if (state.status === 'loading') {
    return (
      <GameVerifyPage
        status="message"
        text={`¡${player.name} cantó bingo! ${
          player.cardType === 'digital'
            ? 'Verificando su cartón…'
            : 'Buscando las canciones que sonaron…'
        }`}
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
        isAccepted={isAccepted}
        isLocked={isLocked}
        isSaving={isSaving}
        saveError={error}
        onAccept={() => {
          setIsAccepted(true);
          setIsLocked(true);
        }}
        onBack={goToGame}
        onContinue={() => {
          void saveWinner(player.id).then((isSaved) => {
            if (isSaved) {
              goToGame();
            }
          });
        }}
        onNewGame={() => void navigate(PATHS.gameSetup, { replace: true })}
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
