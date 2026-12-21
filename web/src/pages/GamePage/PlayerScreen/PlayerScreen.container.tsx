import type { Ref } from 'react';
import { useCountdownBeep } from '../../../hooks/bingo';
import type { FragmentPhase } from '../../../types/bingo';
import { PlayerScreen } from './PlayerScreen';

interface PlayerScreenContainerProps {
  phase: FragmentPhase;
  isPaused: boolean;
  isAutoplayBlocked: boolean;
  /** Segundos que suena cada canción. */
  duration: number;
  remaining: number;
  intervalLeft: number;
  /** Milisegundos que dura el intervalo. */
  interval: number;
  number: number;
  total: number;
  playerRef: Ref<HTMLDivElement>;
  onRetry: () => void;
}

export function PlayerScreenContainer({
  phase,
  isPaused,
  isAutoplayBlocked,
  duration,
  remaining,
  intervalLeft,
  interval,
  number,
  total,
  playerRef,
  onRetry,
}: PlayerScreenContainerProps) {
  const isLast = number === total;
  const minutes = Math.floor(remaining / 60);
  const seconds = String(remaining % 60).padStart(2, '0');

  const countdownSeconds = Math.ceil(intervalLeft / 1000);

  useCountdownBeep(phase === 'interval' ? countdownSeconds : null, isPaused);

  let status = 'Reproductor de YouTube';

  if (isAutoplayBlocked) {
    status = 'El navegador no dejó arrancar el audio. Tocá Reanudar.';
  } else if (isPaused) {
    status = 'En pausa';
  } else if (phase === 'loading') {
    status = 'Cargando la canción…';
  }

  return (
    <PlayerScreen
      phase={phase}
      status={status}
      isStill={isPaused || phase !== 'playing'}
      remainingLabel={`${minutes}:${seconds}`}
      elapsedPercent={((duration - remaining) / duration) * 100}
      countdownTitle={isLast ? 'La partida termina en' : 'Próxima canción en'}
      countdownSeconds={countdownSeconds}
      countdownFraction={intervalLeft / interval}
      countdownDetail={
        isLast ? 'Era la última canción' : `Canción ${number + 1} de ${total}`
      }
      playerRef={playerRef}
      onRetry={onRetry}
    />
  );
}
