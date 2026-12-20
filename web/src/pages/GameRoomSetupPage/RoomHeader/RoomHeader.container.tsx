import type { GameDuration } from '../../../types/bingo';
import { RoomHeader } from './RoomHeader';

interface RoomHeaderContainerProps {
  title: string;
  videoCount: number;
  duration: GameDuration;
}

export function RoomHeaderContainer({
  title,
  videoCount,
  duration,
}: RoomHeaderContainerProps) {
  const songs = `${videoCount} ${videoCount === 1 ? 'canción' : 'canciones'}`;

  return (
    <RoomHeader
      title={title}
      details={`· ${songs} · fragmentos de ${duration} s`}
    />
  );
}
