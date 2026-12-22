interface VerifyResultProps {
  /** `review`: el anfitrión todavía tiene que decidir si es válido. */
  outcome: 'valid' | 'invalid' | 'review';
  /** Número de la canción en la que se detuvo la partida. */
  song: number;
  heading: string;
  /** El título lleva un nombre: va más chico para que entre. */
  isLongHeading?: boolean;
  title?: string;
  detail: string;
  actions: {
    label: string;
    isPrimary: boolean;
    isDisabled?: boolean;
    onClick: () => void;
  }[];
  /** Quién más cantó bingo, o por qué no se puede seguir. */
  note?: string;
  error?: string | null;
}

const HEADING = {
  valid: 'text-[clamp(4rem,9.7vw,8.75rem)] text-gold',
  winner: 'text-[clamp(3rem,6vw,5.5rem)] text-gold',
  invalid: 'text-[clamp(3rem,6.7vw,6rem)]',
  review: 'text-[clamp(3rem,5vw,4.5rem)]',
} as const;

const BUTTON =
  'min-h-17 max-w-full cursor-pointer rounded-full px-9 py-2 text-[19px] wrap-anywhere transition-colors focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-gold disabled:cursor-not-allowed disabled:opacity-50';

export function VerifyResult({
  outcome,
  song,
  heading,
  isLongHeading = false,
  title,
  detail,
  actions,
  note,
  error,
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
        className={`max-w-full font-display leading-[0.95] font-extrabold tracking-[-2px] wrap-anywhere ${HEADING[isLongHeading ? 'winner' : outcome]}`}
      >
        {heading}
      </h1>

      {title && (
        <p className="font-display text-[clamp(1.75rem,3vw,2.75rem)] leading-[1.15] font-bold wrap-anywhere">
          {title}
        </p>
      )}

      <div className="flex items-center gap-3 text-xl text-mist">
        {outcome !== 'review' && (
          <span
            className={`flex size-8 flex-none items-center justify-center rounded-full text-stage ${
              outcome === 'valid' ? 'bg-success' : 'bg-danger-soft'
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
              <path
                d={
                  outcome === 'valid'
                    ? 'M5 12l5 5 9-10'
                    : 'M6 6l12 12M18 6L6 18'
                }
              />
            </svg>
          </span>
        )}
        <span className="min-w-0 wrap-anywhere">{detail}</span>
      </div>

      <div className="mt-6 flex flex-wrap gap-4 lg:short:mt-2">
        {actions.map(({ label, isPrimary, isDisabled, onClick }) => (
          <button
            // Al cambiar el resultado son otros botones: no heredan el foco.
            key={`${outcome}-${isPrimary}`}
            type="button"
            onClick={onClick}
            disabled={isDisabled}
            className={`${BUTTON} ${
              isPrimary
                ? 'bg-danger-light font-bold text-white enabled:hover:bg-danger'
                : 'border-2 border-felt-border font-semibold enabled:hover:bg-felt-deep'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {note && <p className="text-base text-mist-dark">{note}</p>}

      {error && (
        <p role="alert" className="text-base font-semibold text-danger-soft">
          {error}
        </p>
      )}
    </section>
  );
}
