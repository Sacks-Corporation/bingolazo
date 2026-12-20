import type { GameSize } from '../../types/bingo';
import { BingoOverlay, type BingoCallStatus } from './BingoOverlay';
import { BoardMessage } from './BoardMessage';
import { CardInfo } from './CardInfo';
import { RotateHint } from './RotateHint';
import { SongGrid, type Tile } from './SongGrid';

type GameBoardPageProps =
  | { status: 'loading' }
  | { status: 'error'; onRetry: () => void }
  | {
      status: 'ready';
      name: string;
      cardNumber: number;
      size: GameSize;
      tiles: Tile[];
      markedCount: number;
      isWon: boolean;
      bingoCall: BingoCallStatus;
      onToggle: (songId: string) => void;
      onDismissWin: () => void;
      onRetryBingo: () => void;
    };

export function GameBoardPage(props: GameBoardPageProps) {
  return (
    // Alto fijo: la grilla reparte la pantalla entre las filas del cartón.
    <main className="pad-safe relative flex h-dvh flex-1 overflow-hidden bg-cream">
      {props.status === 'loading' && (
        <BoardMessage text="Cargando tu cartón…" />
      )}

      {props.status === 'error' && (
        <BoardMessage
          text="No pudimos traer tu cartón. Revisá tu conexión y probá de nuevo."
          onRetry={props.onRetry}
        />
      )}

      {props.status === 'ready' && (
        <>
          <div className="flex min-h-0 flex-1 gap-4 p-4">
            <CardInfo
              name={props.name}
              cardNumber={props.cardNumber}
              markedCount={props.markedCount}
              total={props.tiles.length}
            />
            <SongGrid
              size={props.size}
              tiles={props.tiles}
              onToggle={props.onToggle}
            />
          </div>
          {props.isWon && (
            <BingoOverlay
              name={props.name}
              status={props.bingoCall}
              onRetry={props.onRetryBingo}
              onDismiss={props.onDismissWin}
            />
          )}
        </>
      )}

      <RotateHint />
    </main>
  );
}
