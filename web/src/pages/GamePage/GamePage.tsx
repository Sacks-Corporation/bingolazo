import type { GameSongs } from '../../types/bingo';
import { GameMessage } from './GameMessage';
import { GameSession } from './GameSession';

type GamePageProps =
  | { status: 'ready'; roomId: string; game: GameSongs }
  | {
      status: 'loading' | 'notFound' | 'notStarted' | 'error';
      onReload: () => void;
      onGoToRoom: () => void;
      onNewRoom: () => void;
    };

export function GamePage(props: GamePageProps) {
  if (props.status === 'ready') {
    // La `key` hace que otra sala arranque su propio reproductor.
    return (
      <GameSession key={props.roomId} roomId={props.roomId} game={props.game} />
    );
  }

  return <GameMessage {...props} />;
}
