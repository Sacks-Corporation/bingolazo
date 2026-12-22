import { getSongTitle } from '../../../hooks/bingo';
import type {
  BingoVerification,
  DigitalVerification,
} from '../../../types/bingo';
import { VerifyResult } from './VerifyResult';

/** Con más canciones que estas se dice cuántas faltan, sin nombrarlas. */
const MAX_NAMED_SONGS = 3;

const listFormat = new Intl.ListFormat('es');

interface VerifyResultContainerProps {
  verification: BingoVerification;
  /** El anfitrión dio por válido un cartón físico. */
  isAccepted: boolean;
  /** Recién se dio por válido: los botones todavía no responden. */
  isLocked: boolean;
  isSaving: boolean;
  saveError: string | null;
  onAccept: () => void;
  onBack: () => void;
  onContinue: () => void;
  onNewGame: () => void;
}

function getMissingText({ player, card }: DigitalVerification) {
  const missing = card.songs
    .filter(({ isPlayed }) => !isPlayed)
    .map(({ title }) => `«${getSongTitle(title).name}»`);
  const count = missing.length;

  return {
    title: `${player.name} cantó bingo, pero ${count === 1 ? 'le falta 1' : `le faltan ${count}`}`,
    detail:
      count > MAX_NAMED_SONGS
        ? `${count} canciones de su cartón aún no sonaron.`
        : `${listFormat.format(missing)} aún no ${count === 1 ? 'sonó' : 'sonaron'}.`,
  };
}

export function VerifyResultContainer({
  verification,
  isAccepted,
  isLocked,
  isSaving,
  saveError,
  onAccept,
  onBack,
  onContinue,
  onNewGame,
}: VerifyResultContainerProps) {
  const { song, player, canContinue } = verification;

  if (verification.cardType === 'physical' && !isAccepted) {
    return (
      <VerifyResult
        outcome="review"
        song={song}
        heading={`${player.name} cantó bingo`}
        detail="Compará su cartón con las canciones de la lista."
        actions={[
          { label: 'Dar por válido', isPrimary: true, onClick: onAccept },
          { label: 'Volver al juego', isPrimary: false, onClick: onBack },
        ]}
      />
    );
  }

  if (verification.cardType === 'digital' && !verification.isValid) {
    return (
      <VerifyResult
        outcome="invalid"
        song={song}
        heading="Todavía no"
        {...getMissingText(verification)}
        actions={[
          { label: 'Volver al juego', isPrimary: true, onClick: onBack },
        ]}
      />
    );
  }

  return (
    <VerifyResult
      outcome="valid"
      song={song}
      heading="¡BINGO!"
      title={`${player.name} completó su cartón`}
      detail={
        verification.cardType === 'digital'
          ? `Verificado: las ${verification.card.songs.length} canciones del cartón ya sonaron`
          : 'El anfitrión dio por válido su cartón'
      }
      actions={[
        {
          label: isSaving ? 'Guardando…' : 'Seguir jugando',
          isPrimary: false,
          isDisabled: !canContinue || isSaving || isLocked,
          onClick: onContinue,
        },
        // Mientras se guarda no se sale: al terminar se vuelve al juego.
        {
          label: 'Nueva partida',
          isPrimary: true,
          isDisabled: isSaving || isLocked,
          onClick: onNewGame,
        },
      ]}
      note={
        canContinue
          ? undefined
          : 'No quedan jugadores suficientes para seguir jugando.'
      }
      error={saveError}
    />
  );
}
