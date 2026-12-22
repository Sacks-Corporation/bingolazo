import { useCallback, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import {
  getSongTitle,
  useFragmentPlayer,
  usePendingBingos,
  useSavePlayback,
} from '../../../hooks/bingo';
import {
  gamePath,
  gameVerifyPath,
  type GameState,
} from '../../../router/paths';
import type { GameSongs } from '../../../types/bingo';
import { GameSession } from './GameSession';

interface GameSessionContainerProps {
  roomId: string;
  game: GameSongs;
}

export function GameSessionContainer({
  roomId,
  game,
}: GameSessionContainerProps) {
  const navigate = useNavigate();
  const { state: locationState } = useLocation();
  const shouldResume =
    (locationState as GameState | null)?.shouldResume === true;
  const { save, settle } = useSavePlayback(roomId);
  const {
    playerRef,
    current,
    phase,
    isPaused,
    isAutoplayBlocked,
    played,
    remaining,
    intervalLeft,
    canGoBack,
    canGoNext,
    togglePause,
    pause,
    resume,
    next,
    previous,
    retry,
  } = useFragmentPlayer(game, save);
  const { songs, duration, interval } = game;
  const isInterval = phase === 'interval';
  const { state: pendingState } = usePendingBingos(roomId);
  // También los que llegaron mientras se recargaba o sin conexión.
  const hasBingo =
    pendingState.status === 'ready' && pendingState.pending.players.length > 0;
  // Con el primero alcanza para salir: la verificación los pide todos.
  const isLeaving = useRef(false);

  const goToVerify = useCallback(async () => {
    if (isLeaving.current) {
      return;
    }

    isLeaving.current = true;
    pause();
    // La API verifica contra el avance guardado: primero tiene que llegar.
    await settle();
    void navigate(gameVerifyPath(roomId));
  }, [navigate, pause, roomId, settle]);

  useEffect(() => {
    if (shouldResume) {
      resume();
      // Se borra para que recargar la página no saque una pausa posterior.
      void navigate(gamePath(roomId), { replace: true, state: null });
    }
  }, [navigate, resume, roomId, shouldResume]);

  useEffect(() => {
    if (hasBingo) {
      void goToVerify();
    }
  }, [hasBingo, goToVerify]);

  // La más nueva arriba. La que está sonando solo aparece si ya había sonado.
  const playedSongs = [...played].reverse().map((position) => ({
    number: position + 1,
    name: getSongTitle(songs[position].title).name,
    isNew: isInterval && position === current,
  }));

  return (
    <GameSession
      roomId={roomId}
      // Al terminar, la API puede haber quedado en una canción anterior: las
      // que no sonaron no se guardan como actuales.
      number={phase === 'finished' ? songs.length : current + 1}
      total={songs.length}
      phase={phase}
      isPaused={isPaused}
      isAutoplayBlocked={isAutoplayBlocked}
      duration={duration}
      remaining={remaining}
      intervalLeft={intervalLeft}
      interval={interval * 1000}
      // El título sale de acá recién cuando termina el fragmento.
      revealed={isInterval ? getSongTitle(songs[current].title) : null}
      playedSongs={playedSongs}
      canGoBack={canGoBack}
      canGoNext={canGoNext}
      playerRef={playerRef}
      onTogglePause={togglePause}
      onNext={next}
      onPrevious={previous}
      onRetry={retry}
    />
  );
}
