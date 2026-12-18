interface BingoCardProps {
  cardNumber: string;
  tiles: { name: string; marked: boolean }[];
}

export function BingoCard({ cardNumber, tiles }: BingoCardProps) {
  return (
    <div className="-rotate-3 rounded-3xl bg-cream p-6 text-ink shadow-[0_30px_60px_rgba(0,0,0,0.35)]">
      <div className="flex items-baseline justify-between">
        <span className="font-display text-3xl font-extrabold tracking-[4px] text-danger">
          BINGO
        </span>
        <span className="text-sm font-semibold text-ink-muted">
          Cartón #{cardNumber}
        </span>
      </div>
      <div className="mt-4 grid w-[400px] grid-cols-4 gap-2.5 desktop:w-[478px] 2xl:w-[580px]">
        {tiles.map(({ name, marked }) => (
          <div
            key={name}
            className={`box-border flex h-20 items-center justify-center rounded-xl p-2.5 text-center text-xs leading-tight font-semibold desktop:h-[92px] desktop:text-sm desktop:leading-tight 2xl:h-28 2xl:text-base ${
              marked
                ? 'bg-danger text-paper'
                : 'border-[1.5px] border-line bg-white'
            }`}
          >
            {name}
          </div>
        ))}
      </div>
    </div>
  );
}
