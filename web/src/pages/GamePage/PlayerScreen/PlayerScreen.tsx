import type { Ref } from 'react';
import type { FragmentPhase } from '../../../types/bingo';

// Alto, color y desfase de cada barra del ecualizador.
const BARS = [
  'h-[40%] bg-danger-light [animation-delay:-0.2s]',
  'h-[75%] bg-danger-light [animation-delay:-0.7s]',
  'h-[55%] bg-gold [animation-delay:-0.4s]',
  'h-full bg-gold [animation-delay:-0.9s]',
  'h-[65%] bg-success [animation-delay:-0.1s]',
  'h-[85%] bg-success [animation-delay:-0.6s]',
  'h-[45%] bg-gold [animation-delay:-0.3s]',
  'h-[70%] bg-danger-light [animation-delay:-0.8s]',
  'h-[35%] bg-danger-light [animation-delay:-0.5s]',
];

// Radio y largo del anillo de la cuenta regresiva.
const RADIUS = 108;
const LENGTH = 2 * Math.PI * RADIUS;

interface PlayerScreenProps {
  phase: FragmentPhase;
  status: string;
  /** El ecualizador no se mueve. */
  isStill: boolean;
  remainingLabel: string;
  elapsedPercent: number;
  countdownTitle: string;
  countdownSeconds: number;
  /** De 1 a 0: cuánto queda del intervalo. */
  countdownFraction: number;
  countdownDetail: string;
  playerRef: Ref<HTMLDivElement>;
  onRetry: () => void;
}

export function PlayerScreen({
  phase,
  status,
  isStill,
  remainingLabel,
  elapsedPercent,
  countdownTitle,
  countdownSeconds,
  countdownFraction,
  countdownDetail,
  playerRef,
  onRetry,
}: PlayerScreenProps) {
  return (
    <div className="@container relative aspect-video w-(--stage) flex-none overflow-hidden rounded-[20px] border-2 border-felt-light bg-stage-deep">
      {/* El video queda siempre tapado: se vería de qué canción es. */}
      <div
        ref={playerRef}
        inert
        aria-hidden="true"
        className="absolute inset-0"
      />

      {(phase === 'loading' || phase === 'playing') && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 bg-stage-deep">
          <div
            aria-hidden="true"
            className="flex h-[min(7.5rem,20cqw)] items-end gap-2.5"
          >
            {BARS.map((bar) => (
              <div
                key={bar}
                className={`w-3.5 origin-bottom rounded-full motion-safe:animate-equalizer ${bar} ${
                  isStill ? '[animation-play-state:paused]' : ''
                }`}
              />
            ))}
          </div>
          <p role="status" className="px-6 text-center text-mist-faint">
            {status}
          </p>
          <div className="absolute top-5 right-5 flex flex-col items-end rounded-2xl bg-stage/90 px-4.5 py-1.5">
            <span className="text-[13px] font-semibold tracking-[1px] text-mist-dark uppercase">
              Quedan
            </span>
            <span className="font-display text-[clamp(2rem,7cqw,3.5rem)] leading-none font-extrabold text-gold tabular-nums">
              {remainingLabel}
            </span>
          </div>
          <div
            aria-hidden="true"
            className="absolute inset-x-6 bottom-5 h-1.5 overflow-hidden rounded-full bg-felt-mid"
          >
            <div
              className="h-full bg-gold"
              style={{ width: `${elapsedPercent}%` }}
            />
          </div>
        </div>
      )}

      {phase === 'interval' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-[2cqw] bg-felt-deep">
          <span className="text-lg font-semibold tracking-[2px] text-mist-dark uppercase">
            {countdownTitle}
          </span>
          <div className="relative flex aspect-square w-[min(15rem,30cqw)] items-center justify-center">
            <svg
              viewBox="0 0 240 240"
              aria-hidden="true"
              className="absolute inset-0 size-full -rotate-90"
              fill="none"
              strokeWidth="14"
            >
              <circle
                cx="120"
                cy="120"
                r={RADIUS}
                className="stroke-felt-mid"
              />
              <circle
                cx="120"
                cy="120"
                r={RADIUS}
                strokeLinecap="round"
                strokeDasharray={`${countdownFraction * LENGTH} ${LENGTH}`}
                className="stroke-gold"
              />
            </svg>
            <span className="font-display text-[clamp(3rem,17cqw,8.75rem)] leading-none font-extrabold tabular-nums">
              {countdownSeconds}
            </span>
          </div>
          <span className="text-lg text-mist-dark">{countdownDetail}</span>
        </div>
      )}

      {phase === 'finished' && (
        <div className="absolute inset-0 flex items-center justify-center bg-felt-deep p-6 text-center">
          <p
            role="status"
            className="font-display text-[clamp(1.75rem,5cqw,3rem)] font-extrabold"
          >
            Ya sonaron todas las canciones
          </p>
        </div>
      )}

      {phase === 'error' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 bg-felt-deep p-6 text-center">
          <p role="alert" className="text-lg text-mist">
            No pudimos reproducir las canciones. Revisá la conexión y probá de
            nuevo.
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="h-[52px] cursor-pointer rounded-full bg-cream px-6 text-[17px] font-semibold text-felt-night transition-colors hover:bg-paper focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-gold"
          >
            Reintentar
          </button>
        </div>
      )}
    </div>
  );
}
