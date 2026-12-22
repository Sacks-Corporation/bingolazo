import { getSongTitle } from '../../../hooks/bingo';
import type { DigitalVerification } from '../../../types/bingo';
import { VerifiedCard } from './VerifiedCard';

interface VerifiedCardContainerProps {
  verification: DigitalVerification;
}

export function VerifiedCardContainer({
  verification: { isValid, player, card },
}: VerifiedCardContainerProps) {
  const playedCount = card.songs.filter(({ isPlayed }) => isPlayed).length;

  return (
    <VerifiedCard
      name={player.name}
      label={
        isValid
          ? `Cartón digital #${card.number}`
          : `${playedCount} de ${card.songs.length} sonaron`
      }
      size={card.size}
      isValid={isValid}
      tiles={card.songs.map(({ id, title, isPlayed }) => ({
        id,
        name: getSongTitle(title).name,
        isPlayed,
      }))}
    />
  );
}
