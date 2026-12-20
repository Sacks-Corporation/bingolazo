interface BingoOverlayProps {
  name: string;
  onDismiss: () => void;
}

export function BingoOverlay({ name, onDismiss }: BingoOverlayProps) {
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
      <span className="text-base text-mist">
        Paramos la música y avisamos a todos en la pantalla.
      </span>
      <button
        type="button"
        onClick={onDismiss}
        className="mt-2.5 h-12 rounded-full border-2 border-paper px-6 text-base font-semibold active:bg-paper/10"
      >
        Ver mi cartón
      </button>
    </div>
  );
}
