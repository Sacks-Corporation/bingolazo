import type { Ref } from 'react';
import type { FragmentPhase } from '../../../types/bingo';
import { GameHeader } from '../GameHeader';
import { PlaybackControls } from '../PlaybackControls';
import { PlayedList } from '../PlayedList';
import { PlayerScreen } from '../PlayerScreen';
import { SongBanner } from '../SongBanner';

interface GameSessionProps {
  roomId: string;
  number: number;
  total: number;
  phase: FragmentPhase;
  isPaused: boolean;
  isAutoplayBlocked: boolean;
  duration: number;
  remaining: number;
  intervalLeft: number;
  interval: number;
  revealed: { name: string; artist?: string } | null;
  playedSongs: { number: number; name: string; isNew: boolean }[];
  canGoBack: boolean;
  canGoNext: boolean;
  playerRef: Ref<HTMLDivElement>;
  onTogglePause: () => void;
  onNext: () => void;
  onPrevious: () => void;
  onRetry: () => void;
}

export function GameSession({
  roomId,
  number,
  total,
  phase,
  isPaused,
  isAutoplayBlocked,
  duration,
  remaining,
  intervalLeft,
  interval,
  revealed,
  playedSongs,
  canGoBack,
  canGoNext,
  playerRef,
  onTogglePause,
  onNext,
  onPrevious,
  onRetry,
}: GameSessionProps) {
  const isOver = phase === 'finished' || phase === 'error';

  return (
    <div className="flex min-h-dvh flex-col bg-stage text-cream scheme-dark lg:h-dvh">
      <GameHeader
        roomId={roomId}
        number={number}
        total={total}
        isPaused={isPaused}
      />

      <main className="flex min-h-0 flex-1 flex-col gap-8 px-6 py-8 sm:px-12 lg:flex-row lg:gap-10 lg:short:py-4 desktop:px-20">
        {/* El ancho del reproductor (16:9) sale del alto que deja el resto. */}
        <div className="flex min-w-0 flex-1 flex-col items-center gap-4 [--stage:100%] lg:overflow-y-auto lg:[--stage:min(100%,calc((100dvh-27rem)*16/9))] lg:short:gap-3 lg:short:[--stage:min(100%,calc((100dvh-19rem)*16/9))]">
          <PlayerScreen
            phase={phase}
            isPaused={isPaused}
            isAutoplayBlocked={isAutoplayBlocked}
            duration={duration}
            remaining={remaining}
            intervalLeft={intervalLeft}
            interval={interval}
            number={number}
            total={total}
            playerRef={playerRef}
            onRetry={onRetry}
          />
          {!isOver && <SongBanner revealed={revealed} />}
          {!isOver && (
            <PlaybackControls
              isPaused={isPaused}
              isInterval={phase === 'interval'}
              canGoBack={canGoBack}
              canGoNext={canGoNext}
              onTogglePause={onTogglePause}
              onNext={onNext}
              onPrevious={onPrevious}
            />
          )}
        </div>

        <PlayedList songs={playedSongs} />
      </main>
    </div>
  );
}
