import { getSongTitle } from '../../../hooks/bingo';
import type { SoundedSong } from '../../../types/bingo';
import { PlayedSongs } from './PlayedSongs';

interface PlayedSongsContainerProps {
  songs: SoundedSong[];
}

export function PlayedSongsContainer({ songs }: PlayedSongsContainerProps) {
  // Por nombre, para encontrar rápido las que están en el cartón. Sin contar
  // los signos: «¿Quién será?» va en la Q.
  const sorted = songs
    .map(({ number, title }) => ({ number, name: getSongTitle(title).name }))
    .sort((a, b) =>
      a.name.localeCompare(b.name, 'es', { ignorePunctuation: true }),
    );

  return <PlayedSongs songs={sorted} />;
}
