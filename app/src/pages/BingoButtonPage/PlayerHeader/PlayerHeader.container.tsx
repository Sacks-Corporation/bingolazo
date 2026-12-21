import { PlayerHeader } from './PlayerHeader';

interface PlayerHeaderContainerProps {
  name: string;
  roomCode: string;
  songNumber?: number;
}

export function PlayerHeaderContainer(props: PlayerHeaderContainerProps) {
  return <PlayerHeader {...props} />;
}
