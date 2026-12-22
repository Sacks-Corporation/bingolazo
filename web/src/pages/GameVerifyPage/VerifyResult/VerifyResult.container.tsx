import { getSongTitle } from '../../../hooks/bingo';
import type {
  BingoVerification,
  DigitalVerification,
  Player,
} from '../../../types/bingo';
import { VerifyResult } from './VerifyResult';

/** Con más canciones que estas se dice cuántas faltan, sin nombrarlas. */
const MAX_NAMED_SONGS = 3;

const NO_PLAYERS_LEFT = 'No quedan jugadores suficientes para seguir jugando.';

const listFormat = new Intl.ListFormat('es');

interface VerifyResultContainerProps {
  verification: BingoVerification;
  /** Quien completó antes que este jugador, si hay. */
  winner: Player | null;
  /** Los que también cantaron y esperan su turno. */
  others: Player[];
  /** Si la partida puede seguir cuando se descarta este bingo. */
  canResume: boolean;
  /** El anfitrión dio por válido un cartón físico. */
  isAccepted: boolean;
  /** Los botones recién cambiaron: todavía no responden. */
  isLocked: boolean;
  isResolving: boolean;
  error: string | null;
  onAccept: () => void;
  onDismiss: () => void;
  onSave: () => void;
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
  winner,
  others,
  canResume,
  isAccepted,
  isLocked,
  isResolving,
  error,
  onAccept,
  onDismiss,
  onSave,
  onNewGame,
}: VerifyResultContainerProps) {
  const { song, player, canContinue } = verification;
  const isDisabled = isLocked || isResolving;
  const next = others.at(0);
  const nextLabel = next && `Verificar a ${next.name}`;
  const othersNote =
    others.length > 0
      ? `También ${others.length === 1 ? 'cantó' : 'cantaron'} bingo: ${listFormat.format(others.map(({ name }) => name))}.`
      : undefined;
  const newGame = { label: 'Nueva partida', isDisabled, onClick: onNewGame };

  if (verification.cardType === 'physical' && !isAccepted) {
    return (
      <VerifyResult
        outcome="review"
        song={song}
        heading={`${player.name} cantó bingo`}
        detail="Compará su cartón con las canciones de la lista."
        actions={[
          {
            label: 'Dar por válido',
            isPrimary: true,
            isDisabled,
            onClick: onAccept,
          },
          {
            // Con otros pendientes, o sin con quién seguir, no se vuelve.
            label: next || !canResume ? 'No es válido' : 'Volver al juego',
            isPrimary: false,
            isDisabled,
            onClick: onDismiss,
          },
        ]}
        note={othersNote}
        error={error}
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
          next || canResume
            ? {
                label: nextLabel ?? 'Volver al juego',
                isPrimary: true,
                isDisabled,
                onClick: onDismiss,
              }
            : { ...newGame, isPrimary: true },
        ]}
        note={othersNote ?? (canResume ? undefined : NO_PLAYERS_LEFT)}
        error={error}
      />
    );
  }

  return (
    <VerifyResult
      outcome="valid"
      song={song}
      heading={winner ? `¡Ganó ${winner.name}!` : '¡BINGO!'}
      isLongHeading={winner !== null}
      title={`${player.name} ${winner ? 'también ' : ''}completó su cartón`}
      detail={
        verification.cardType === 'digital'
          ? `Verificado: las ${verification.card.songs.length} canciones del cartón ya sonaron`
          : 'El anfitrión dio por válido su cartón'
      }
      actions={[
        {
          label: isResolving ? 'Guardando…' : (nextLabel ?? 'Seguir jugando'),
          // Si hay otro bingo, verificarlo va antes que empezar otra partida.
          isPrimary: next !== undefined,
          isDisabled: isDisabled || (!next && !canContinue),
          onClick: onSave,
        },
        // Mientras se guarda no se sale: al terminar se vuelve al juego.
        { ...newGame, isPrimary: next === undefined },
      ]}
      note={othersNote ?? (canContinue ? undefined : NO_PLAYERS_LEFT)}
      error={error}
    />
  );
}
