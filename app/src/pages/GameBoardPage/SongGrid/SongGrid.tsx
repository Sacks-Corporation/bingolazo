export interface Tile {
  /** Id del video de YouTube. */
  id: string;
  title: string;
  isMarked: boolean;
}

interface SongGridProps {
  tiles: Tile[];
  gridClassName: string;
  textClassName: string;
  onToggle: (songId: string) => void;
}

const MARKED = 'border-2 border-danger bg-danger text-paper';
const UNMARKED = 'border-[1.5px] border-line bg-white text-ink';

export function SongGrid({
  tiles,
  gridClassName,
  textClassName,
  onToggle,
}: SongGridProps) {
  return (
    <div className={`grid min-w-0 flex-1 gap-2 ${gridClassName}`}>
      {tiles.map(({ id, title, isMarked }) => (
        <button
          key={id}
          type="button"
          aria-pressed={isMarked}
          onClick={() => onToggle(id)}
          className={`flex min-h-0 items-center justify-center overflow-hidden rounded-xl px-2 py-1.5 text-center leading-[1.2] font-semibold ${textClassName} ${isMarked ? MARKED : UNMARKED}`}
        >
          {/* Los títulos de YouTube suelen ser largos: se cortan a 3 líneas. */}
          <span className="line-clamp-3 wrap-anywhere">{title}</span>
        </button>
      ))}
    </div>
  );
}
