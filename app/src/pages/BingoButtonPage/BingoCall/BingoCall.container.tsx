import type { BingoCallError } from '../../../hooks/bingo/useBingoCall';
import { BingoCall } from './BingoCall';

interface BingoCallContainerProps {
  isPending: boolean;
  minSongs: number;
  error: BingoCallError | null;
  onCall: () => void;
}

function getErrorMessage(
  error: BingoCallError | null,
  minSongs: number,
): string | null {
  switch (error) {
    case 'too-early':
      return `Todavía no puede haber bingo: tienen que sonar al menos ${minSongs} canciones.`;
    case 'call':
      return 'No pudimos avisar. Revisá tu conexión y probá de nuevo.';
    default:
      return null;
  }
}

export function BingoCallContainer({
  isPending,
  minSongs,
  error,
  onCall,
}: BingoCallContainerProps) {
  return (
    <BingoCall
      isPending={isPending}
      errorMessage={getErrorMessage(error, minSongs)}
      onCall={onCall}
    />
  );
}
