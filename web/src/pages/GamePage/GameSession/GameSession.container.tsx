import { useCallback, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import {
  getSongTitle,
  useBingoCalled,
  useFragmentPlayer,
  useSavePlayback,
} from '../../../hooks/bingo';
import {
  gamePath,
  gameVerifyPath,
  type GameState,
  type GameVerifyState,
} from '../../../router/paths';
import type { GameSongs, Player } from '../../../types/bingo';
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
  // Si dos jugadores cantan casi a la vez, se verifica al primero.
  const isLeaving = useRef(false);

  const handleBingo = useCallback(
    async (player: Player) => {
      if (isLeaving.current) {
        return;
      }

      isLeaving.current = true;
      pause();
      // La API verifica contra el avance guardado: primero tiene que llegar.
      await settle();

      const state: GameVerifyState = { player };
      void navigate(gameVerifyPath(roomId), { state });
    },
    [navigate, pause, roomId, settle],
  );

  useBingoCalled(roomId, handleBingo);

  useEffect(() => {
    if (shouldResume) {
      resume();
      // Se borra para que recargar la página no saque una pausa posterior.
      void navigate(gamePath(roomId), { replace: true, state: null });
    }
  }, [navigate, resume, roomId, shouldResume]);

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
