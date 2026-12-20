import { PlayerHeader } from './PlayerHeader';

interface PlayerHeaderContainerProps {
  name: string;
  roomCode: string;
}

export function PlayerHeaderContainer(props: PlayerHeaderContainerProps) {
  return <PlayerHeader {...props} />;
}
