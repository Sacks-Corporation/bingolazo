import { getSongTitle } from '../../../hooks/bingo';
import type { BingoVerification } from '../../../types/bingo';
import { VerifyResult } from './VerifyResult';

/** Con más canciones que estas se dice cuántas faltan, sin nombrarlas. */
const MAX_NAMED_SONGS = 3;

const listFormat = new Intl.ListFormat('es');

interface VerifyResultContainerProps {
  verification: BingoVerification;
  onBack: () => void;
}

export function VerifyResultContainer({
  verification: { isValid, song, player, card },
  onBack,
}: VerifyResultContainerProps) {
  const missing = card.songs
    .filter(({ isPlayed }) => !isPlayed)
    .map(({ title }) => `«${getSongTitle(title).name}»`);
  const count = missing.length;

  if (isValid) {
    return (
      <VerifyResult
        isValid
        song={song}
        title={`${player.name} completó su cartón`}
        detail={`Verificado: las ${card.songs.length} canciones del cartón ya sonaron`}
      />
    );
  }

  return (
    <VerifyResult
      isValid={false}
      song={song}
      title={`${player.name} cantó bingo, pero ${count === 1 ? 'le falta 1' : `le faltan ${count}`}`}
      detail={
        count > MAX_NAMED_SONGS
          ? `${count} canciones de su cartón aún no sonaron.`
          : `${listFormat.format(missing)} aún no ${count === 1 ? 'sonó' : 'sonaron'}.`
      }
      onBack={onBack}
    />
  );
}
