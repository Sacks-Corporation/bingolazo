import type { GameSize } from '../../../types/bingo';
import { SongGrid, type Tile } from './SongGrid';

// Clases completas para que Tailwind las encuentre al compilar.
const GRID_CLASSES: Record<GameSize, string> = {
  2: 'grid-cols-2 grid-rows-2',
  3: 'grid-cols-3 grid-rows-3',
  4: 'grid-cols-4 grid-rows-4',
  5: 'grid-cols-5 grid-rows-5',
};

// En el cartón de 5 × 5 los casilleros son más chicos.
const TEXT_CLASSES: Record<GameSize, string> = {
  2: 'text-[18px]',
  3: 'text-[15px]',
  4: 'text-[15px]',
  5: 'text-[13px]',
};

interface SongGridContainerProps {
  size: GameSize;
  tiles: Tile[];
  onToggle: (songId: string) => void;
}

export function SongGridContainer({ size, ...props }: SongGridContainerProps) {
  return (
    <SongGrid
      {...props}
      gridClassName={GRID_CLASSES[size]}
      textClassName={TEXT_CLASSES[size]}
    />
  );
}
