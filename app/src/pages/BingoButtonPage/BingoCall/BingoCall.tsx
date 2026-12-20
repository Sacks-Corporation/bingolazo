interface BingoCallProps {
  isPending: boolean;
  hasError: boolean;
  onCall: () => void;
}

export function BingoCall({ isPending, hasError, onCall }: BingoCallProps) {
  return (
    <>
      <p className="flex items-start gap-3.5 self-stretch rounded-2xl border-[1.5px] border-line bg-white p-4.5 text-[17px] leading-[1.45]">
        <svg
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="flex-none text-danger"
        >
          <path d="M12 9v4M12 17h.01" />
          <path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
        </svg>
        <span>
          <strong>Tocalo solo cuando hagas bingo.</strong> Pausamos la música
          para verificar tu cartón.
        </span>
      </p>

      <div className="flex flex-1 flex-col items-center justify-center gap-4">
        <button
          type="button"
          onClick={onCall}
          disabled={isPending}
          aria-busy={isPending}
          className="size-70 rounded-full border-10 border-danger-ring bg-danger font-display text-[64px] font-extrabold tracking-[3px] text-paper shadow-[0_18px_40px_rgba(179,38,30,0.35)] active:bg-danger-dark disabled:opacity-60"
        >
          BINGO
        </button>
        {hasError && (
          <p role="alert" className="text-center font-semibold text-danger">
            No pudimos avisar. Revisá tu conexión y probá de nuevo.
          </p>
        )}
      </div>

      <p className="text-center text-[15px] text-ink-muted">
        {isPending ? 'Avisando…' : 'Marcá las canciones en tu cartón impreso.'}
      </p>
    </>
  );
}
