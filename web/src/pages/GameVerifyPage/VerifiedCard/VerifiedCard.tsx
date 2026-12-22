import type { GameSize } from '../../../types/bingo';

interface VerifiedCardProps {
  name: string;
  label: string;
  size: GameSize;
  isValid: boolean;
  tiles: { id: string; name: string; isPlayed: boolean }[];
}

// Con 5 columnas los casilleros son angostos: la letra va más chica.
const GRID: Record<GameSize, string> = {
  2: 'grid-cols-2 text-base',
  3: 'grid-cols-3 text-sm',
  4: 'grid-cols-4 text-sm',
  5: 'grid-cols-5 text-xs',
};

const TILE =
  'flex h-23 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-center leading-tight font-semibold lg:short:h-20';

export function VerifiedCard({
  name,
  label,
  size,
  isValid,
  tiles,
}: VerifiedCardProps) {
  return (
    <section
      aria-label={`Cartón de ${name}`}
      className="flex w-full max-w-[526px] flex-none flex-col gap-4 rounded-3xl bg-cream p-6 text-ink shadow-[0_30px_60px_rgba(0,0,0,0.35)] lg:w-[526px]"
    >
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="min-w-0 truncate font-display text-[28px] font-extrabold text-danger">
          {name}
        </h2>
        <span className="flex-none text-sm font-semibold text-ink-muted">
          {label}
        </span>
      </div>
      <ul className={`grid gap-2.5 ${GRID[size]}`}>
        {tiles.map((tile) =>
          tile.isPlayed ? (
            <li
              key={tile.id}
              className={`${TILE} text-paper ${isValid ? 'bg-danger' : 'bg-felt'}`}
            >
              <span className="line-clamp-4 max-w-full flex-none lg:short:line-clamp-3 wrap-anywhere">
                {tile.name}
              </span>
            </li>
          ) : (
            <li
              key={tile.id}
              className={`${TILE} border-2 border-dashed border-danger bg-white`}
            >
              <span className="line-clamp-3 max-w-full flex-none lg:short:line-clamp-2 wrap-anywhere">
                {tile.name}
              </span>
              <span className="flex-none text-xs font-bold text-danger">
                No sonó
              </span>
            </li>
          ),
        )}
      </ul>
    </section>
  );
}
