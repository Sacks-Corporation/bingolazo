interface CardInfoProps {
  name: string;
  cardNumber: number;
  markedCount: number;
  total: number;
  /** Ancho de la barra, por ejemplo `50%`. */
  progress: string;
}

export function CardInfo({
  name,
  cardNumber,
  markedCount,
  total,
  progress,
}: CardInfoProps) {
  return (
    <aside className="flex w-46 flex-none flex-col gap-1.5 rounded-[18px] bg-danger px-4 py-4.5 text-paper">
      <span className="font-display text-[26px] font-extrabold tracking-[3px]">
        BINGO
      </span>
      <span className="truncate text-lg font-bold">{name}</span>
      <span className="text-sm opacity-90">Cartón #{cardNumber}</span>

      <div className="mt-auto flex flex-col gap-2">
        <p className="font-display text-[34px] leading-none font-extrabold">
          {markedCount}
          <span className="text-lg font-semibold"> / {total}</span>
        </p>
        <div
          role="progressbar"
          aria-label="Canciones marcadas"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={markedCount}
          className="h-1.5 overflow-hidden rounded-full bg-black/25"
        >
          <div className="h-full bg-gold" style={{ width: progress }} />
        </div>
        <p className="text-[13px] leading-[1.35]">
          Tocá el tema cuando suene. Si lo completás, ganás.
        </p>
      </div>
    </aside>
  );
}
