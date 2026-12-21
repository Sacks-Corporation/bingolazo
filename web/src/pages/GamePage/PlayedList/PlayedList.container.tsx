import { PlayedList } from './PlayedList';

interface PlayedListContainerProps {
  songs: { number: number; name: string; isNew: boolean }[];
}

export function PlayedListContainer({ songs }: PlayedListContainerProps) {
  return <PlayedList songs={songs} />;
}
