interface PlaybackControlsProps {
  isPaused: boolean;
  /** Nombres accesibles de los botones que cambian según el momento. */
  toggleName: string;
  nextName: string;
  canGoBack: boolean;
  canGoNext: boolean;
  onTogglePause: () => void;
  onNext: () => void;
  onPrevious: () => void;
}

const BUTTON =
  'flex size-18 cursor-pointer items-center justify-center rounded-full bg-felt-mid transition-colors hover:bg-felt-light focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-gold disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-felt-mid';

export function PlaybackControls({
  isPaused,
  toggleName,
  nextName,
  canGoBack,
  canGoNext,
  onTogglePause,
  onNext,
  onPrevious,
}: PlaybackControlsProps) {
  return (
    <div className="mt-1 flex flex-none items-start gap-10">
      <div className="flex flex-col items-center gap-2 lg:short:mt-1">
        <button
          type="button"
          aria-label="Canción anterior"
          disabled={!canGoBack}
          onClick={onPrevious}
          className={BUTTON}
        >
          <svg
            width="30"
            height="30"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M18 5v14L8 12z" />
            <rect x="5" y="5" width="2.5" height="14" rx="1" />
          </svg>
        </button>
        <span className="text-[15px] text-mist-dark">Anterior</span>
      </div>

      <div className="flex flex-col items-center gap-2">
        <button
          type="button"
          aria-label={toggleName}
          onClick={onTogglePause}
          className="flex size-24 cursor-pointer items-center justify-center rounded-full bg-danger-light text-white transition-colors hover:bg-danger focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-gold lg:short:size-20"
        >
          <svg
            width="38"
            height="38"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            {isPaused ? (
              <path d="M7 4.5v15l12-7.5z" />
            ) : (
              <>
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </>
            )}
          </svg>
        </button>
        <span className="text-[15px] font-semibold">
          {isPaused ? 'Reanudar' : 'Pausar'}
        </span>
      </div>

      <div className="flex flex-col items-center gap-2 lg:short:mt-1">
        <button
          type="button"
          aria-label={nextName}
          disabled={!canGoNext}
          onClick={onNext}
          className={BUTTON}
        >
          <svg
            width="30"
            height="30"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M6 5v14l10-7z" />
            <rect x="16.5" y="5" width="2.5" height="14" rx="1" />
          </svg>
        </button>
        <span className="text-[15px] text-mist-dark">Siguiente</span>
      </div>
    </div>
  );
}
