import {
  getSongTitle,
  useFragmentPlayer,
  useSavePlayback,
} from '../../../hooks/bingo';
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
  const save = useSavePlayback(roomId);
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
    next,
    previous,
    retry,
  } = useFragmentPlayer(game, save);
  const { songs, duration, interval } = game;
  const isInterval = phase === 'interval';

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
