interface BingoSentProps {
  cardNumber: number;
  isPending: boolean;
  hasError: boolean;
  onCancel: () => void;
}

export function BingoSent({
  cardNumber,
  isPending,
  hasError,
  onCancel,
}: BingoSentProps) {
  return (
    <>
      <div
        role="status"
        className="flex flex-1 flex-col items-center justify-center gap-5 self-stretch text-center"
      >
        <span className="flex size-30 items-center justify-center rounded-full bg-felt">
          <svg
            width="56"
            height="56"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="text-paper"
          >
            <path d="M5 12l5 5 9-10" />
          </svg>
        </span>
        <span className="font-display text-[34px] leading-[1.1] font-extrabold">
          ¡Avisamos!
        </span>
        <span className="text-[17px] leading-normal text-ink-muted">
          La música está en pausa. Tené a mano tu cartón #{cardNumber} para que
          lo verifiquen.
        </span>
      </div>

      {hasError && (
        <p role="alert" className="text-center font-semibold text-danger">
          No pudimos cancelar el aviso. Probá de nuevo.
        </p>
      )}
      <button
        type="button"
        onClick={onCancel}
        disabled={isPending}
        className="h-13 rounded-full border-[1.5px] border-sand-dark px-6 text-base font-semibold active:bg-sand disabled:opacity-60"
      >
        {isPending ? 'Cancelando…' : 'Me equivoqué, cancelar aviso'}
      </button>
    </>
  );
}
