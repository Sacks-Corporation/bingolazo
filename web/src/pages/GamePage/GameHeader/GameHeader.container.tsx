import { usePlayers, useRoom } from '../../../hooks/bingo';
import { GameHeader } from './GameHeader';

interface GameHeaderContainerProps {
  roomId: string;
  number: number;
  total: number;
  isPaused: boolean;
}

export function GameHeaderContainer({
  roomId,
  number,
  total,
  isPaused,
}: GameHeaderContainerProps) {
  const { state } = useRoom(roomId);
  const { players, isLoading } = usePlayers(roomId);
  const details = [
    !isLoading && `${players.length} jugando`,
    state.status === 'ready' && `sala ${state.room.code}`,
  ].filter(Boolean);

  return (
    <GameHeader
      number={number}
      total={total}
      progress={(number / total) * 100}
      isPaused={isPaused}
      details={details.join(' · ')}
    />
  );
}
