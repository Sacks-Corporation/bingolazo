interface VerifyResultProps {
  isValid: boolean;
  /** Número de la canción en la que se detuvo la partida. */
  song: number;
  title: string;
  detail: string;
  /** Si está, se muestra el botón para volver al juego. */
  onBack?: () => void;
}

export function VerifyResult({
  isValid,
  song,
  title,
  detail,
  onBack,
}: VerifyResultProps) {
  return (
    <section
      role="status"
      className="flex w-full min-w-0 flex-col items-start gap-6 lg:flex-1"
    >
      <span className="flex items-center gap-2.5 rounded-full bg-felt-deep px-4.5 py-2.5 text-base font-semibold text-mist">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
        >
          <rect x="6" y="6" width="12" height="12" rx="2" />
        </svg>
        Música detenida en la canción {song}
      </span>

      <h1
        className={`font-display leading-[0.95] font-extrabold tracking-[-2px] ${
          isValid
            ? 'text-[clamp(4rem,9.7vw,8.75rem)] text-gold'
            : 'text-[clamp(3rem,6.7vw,6rem)]'
        }`}
      >
        {isValid ? '¡BINGO!' : 'Todavía no'}
      </h1>

      <p className="font-display text-[clamp(1.75rem,3vw,2.75rem)] leading-[1.15] font-bold wrap-anywhere">
        {title}
      </p>

      <div className="flex items-center gap-3 text-xl text-mist">
        <span
          className={`flex size-8 flex-none items-center justify-center rounded-full text-stage ${
            isValid ? 'bg-success' : 'bg-danger-soft'
          }`}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d={isValid ? 'M5 12l5 5 9-10' : 'M6 6l12 12M18 6L6 18'} />
          </svg>
        </span>
        <span className="min-w-0 wrap-anywhere">{detail}</span>
      </div>

      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="mt-6 h-17 cursor-pointer rounded-full bg-danger-light px-9 text-[19px] font-bold text-white transition-colors hover:bg-danger focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-gold lg:short:mt-2"
        >
          Volver al juego
        </button>
      )}
    </section>
  );
}
