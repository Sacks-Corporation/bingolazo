import type { BingoCallError } from '../../hooks/bingo/useBingoCall';
import { BingoCall } from './BingoCall';
import { BingoSent } from './BingoSent';
import { PageMessage } from './PageMessage';
import { PlayerHeader } from './PlayerHeader';

type BingoButtonPageProps =
  | { status: 'loading' }
  | { status: 'error'; onRetry: () => void }
  | {
      status: 'ready';
      name: string;
      roomCode: string;
      cardNumber: number;
      /** `undefined` mientras no se sabe. */
      songNumber?: number;
      /** Canciones que tienen que sonar para que pueda haber bingo. */
      minSongs: number;
      isCalled: boolean;
      isPending: boolean;
      error: BingoCallError | null;
      onCall: () => void;
      onCancel: () => void;
    };

export function BingoButtonPage(props: BingoButtonPageProps) {
  return (
    <main className="pad-safe flex flex-1 flex-col bg-cream">
      <div className="flex flex-1 flex-col items-center gap-6 px-6 pt-14 pb-10">
        {props.status === 'loading' && <PageMessage text="Cargando…" />}

        {props.status === 'error' && (
          <PageMessage
            text="No pudimos conectarnos con la sala. Revisá tu conexión y probá de nuevo."
            onRetry={props.onRetry}
          />
        )}

        {props.status === 'ready' && (
          <>
            <PlayerHeader
              name={props.name}
              roomCode={props.roomCode}
              songNumber={props.songNumber}
            />
            {props.isCalled ? (
              <BingoSent
                cardNumber={props.cardNumber}
                isPending={props.isPending}
                hasError={props.error === 'cancel'}
                onCancel={props.onCancel}
              />
            ) : (
              <BingoCall
                isPending={props.isPending}
                minSongs={props.minSongs}
                error={props.error}
                onCall={props.onCall}
              />
            )}
          </>
        )}
      </div>
    </main>
  );
}
