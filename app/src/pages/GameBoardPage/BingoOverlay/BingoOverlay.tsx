/** En qué quedó el aviso a la pantalla del anfitrión. */
export type BingoCallStatus = 'pending' | 'sent' | 'error';

interface BingoOverlayProps {
  name: string;
  message: string;
  /** Si está, el aviso falló y se muestra el botón para reintentar. */
  onRetry?: () => void;
  onDismiss: () => void;
}

export function BingoOverlay({
  name,
  message,
  onRetry,
  onDismiss,
}: BingoOverlayProps) {
  return (
    <div
      role="alert"
      className="pad-safe absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-felt text-center text-paper"
    >
      <span className="font-display text-[96px] leading-none font-extrabold text-gold">
        ¡BINGO!
      </span>
      <span className="font-display text-[28px] font-bold wrap-anywhere">
        Ganaste, {name}
      </span>
      <span className="text-base text-mist">{message}</span>
      <div className="mt-2.5 flex gap-3">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="h-12 rounded-full bg-paper px-6 text-base font-semibold text-felt active:bg-mist"
          >
            Reintentar
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          className="h-12 rounded-full border-2 border-paper px-6 text-base font-semibold active:bg-paper/10"
        >
          Ver mi cartón
        </button>
      </div>
    </div>
  );
}
