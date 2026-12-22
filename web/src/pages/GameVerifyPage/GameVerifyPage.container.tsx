import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import {
  usePendingBingos,
  useResolveBingo,
  useVerifyBingo,
} from '../../hooks/bingo';
import { gamePath, PATHS, type GameState } from '../../router/paths';
import type { PendingBingos, Player } from '../../types/bingo';
import { GameVerifyPage } from './GameVerifyPage';

/** Al cambiar los botones de lugar, cuánto se ignoran. */
const LOCK_MS = 700;

export function GameVerifyPageContainer() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { state: pendingState, refresh } = usePendingBingos(id);
  // El bingo que se está verificando. No cambia solo: los que llegan esperan a
  // que el anfitrión lo resuelva.
  const [player, setPlayer] = useState<Player | null>(null);
  // Canceló mientras se lo verificaba: se avisa antes de pasar al siguiente.
  const [cancelled, setCancelled] = useState<Player | null>(null);
  const { state, retry } = useVerifyBingo(id, player?.id ?? null);
  // El anfitrión dio por válido un cartón físico. No se guarda en la API.
  const [isAccepted, setIsAccepted] = useState(false);
  // Los botones nuevos aparecen donde estaban los anteriores: sin esto, un
  // doble clic resolvería un bingo sin querer.
  const [isLocked, setIsLocked] = useState(false);
  // Ya se está volviendo al juego: lo que se ve no cambia hasta salir.
  const [isLeaving, setIsLeaving] = useState(false);

  useEffect(() => {
    if (!isLocked) {
      return;
    }

    const timer = setTimeout(() => setIsLocked(false), LOCK_MS);

    return () => clearTimeout(timer);
  }, [isLocked]);

  const goToGame = () => {
    const state: GameState = { shouldResume: true };
    void navigate(gamePath(id), { replace: true, state });
  };
  const goToNewGame = () => void navigate(PATHS.gameSetup, { replace: true });

  // La música vuelve recién cuando no queda ningún bingo por verificar.
  const showNext = ({ players, canResume }: PendingBingos) => {
    if (players.length === 0 && canResume) {
      setIsLeaving(true);
      goToGame();
      return;
    }

    setCancelled(null);
    setIsAccepted(false);
    setPlayer(players.at(0) ?? null);
    setIsLocked(true);
  };

  const {
    isResolving: isPending,
    error,
    resolve,
  } = useResolveBingo(id, refresh, showNext);
  const isResolving = isPending || isLeaving;
  const isValid =
    state.status === 'ready' &&
    (state.verification.cardType === 'digital'
      ? state.verification.isValid
      : isAccepted);

  if (pendingState.status === 'ready' && !isResolving) {
    const { players } = pendingState.pending;

    if (!player && !cancelled && players.length > 0) {
      setPlayer(players[0]);
    } else if (
      player &&
      // Con el cartón ya validado, cancelar no cambia que lo completó.
      !isValid &&
      !players.some((pending) => pending.id === player.id)
    ) {
      setCancelled(player);
      setPlayer(null);
      setIsAccepted(false);
    }
  }

  if (pendingState.status === 'rejected') {
    return (
      <GameVerifyPage
        status="message"
        text={pendingState.message}
        actions={[{ label: 'Volver al juego', onClick: goToGame }]}
      />
    );
  }

  if (pendingState.status !== 'ready') {
    return pendingState.status === 'loading' ? (
      <GameVerifyPage
        status="message"
        text="Buscando quién cantó bingo…"
        actions={[]}
      />
    ) : (
      <GameVerifyPage
        status="message"
        text="No pudimos consultar quién cantó bingo. Reintentando…"
        actions={[{ label: 'Volver al juego', onClick: goToGame }]}
      />
    );
  }

  const { players, winner, canResume } = pendingState.pending;
  const others = players.filter((pending) => pending.id !== player?.id);
  const exitLabel =
    others.length > 0 ? `Verificar a ${others[0].name}` : 'Volver al juego';

  if (!player) {
    const reason = cancelled ? `${cancelled.name} canceló su bingo.` : null;

    if (others.length === 0 && !canResume) {
      const ending = winner
        ? `¡Ganó ${winner.name}! No quedan jugadores suficientes para seguir jugando.`
        : 'No quedan jugadores suficientes para seguir jugando.';

      return (
        <GameVerifyPage
          status="message"
          text={reason ? `${reason} ${ending}` : ending}
          actions={[{ label: 'Nueva partida', onClick: goToNewGame }]}
        />
      );
    }

    return (
      <GameVerifyPage
        status="message"
        text={error ?? reason ?? 'No hay ningún bingo para verificar.'}
        actions={[
          {
            label: exitLabel,
            isDisabled: isResolving,
            onClick: () => void resolve('next'),
          },
        ]}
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
        actions={[]}
      />
    );
  }

  const dismiss = () => void resolve('dismiss', player.id);

  if (state.status === 'ready') {
    return (
      <GameVerifyPage
        status="ready"
        verification={state.verification}
        // El primero en completar es el ganador: los demás no lo reemplazan.
        winner={winner && winner.id !== player.id ? winner : null}
        others={others}
        canResume={canResume}
        isAccepted={isAccepted}
        isLocked={isLocked}
        isResolving={isResolving}
        error={error}
        onAccept={() => {
          setIsAccepted(true);
          setIsLocked(true);
        }}
        onDismiss={dismiss}
        onSave={() => void resolve('save', player.id)}
        onNewGame={goToNewGame}
      />
    );
  }

  return (
    <GameVerifyPage
      status="message"
      text={
        error ??
        (state.status === 'rejected'
          ? state.message
          : `No pudimos verificar el cartón de ${player.name}.`)
      }
      actions={[
        ...(state.status === 'error'
          ? [
              {
                label: 'Reintentar',
                isPrimary: true,
                isDisabled: isResolving,
                onClick: retry,
              },
            ]
          : []),
        {
          label:
            others.length === 0 && !canResume ? 'Descartar bingo' : exitLabel,
          isDisabled: isResolving,
          // Si la API lo rechazó y tampoco se pudo descartar (la sala venció),
          // el juego muestra qué pasó.
          onClick: state.status === 'rejected' && error ? goToGame : dismiss,
        },
      ]}
    />
  );
}
