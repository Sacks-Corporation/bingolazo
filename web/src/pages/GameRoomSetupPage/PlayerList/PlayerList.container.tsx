import type { Player } from '../../../types/bingo';
import { PlayerList } from './PlayerList';

interface PlayerListContainerProps {
  players: Player[];
}

export function PlayerListContainer({ players }: PlayerListContainerProps) {
  const digital = players.filter(({ cardType }) => cardType === 'digital');
  const physical = players.length - digital.length;

  return (
    <PlayerList
      players={players.map(({ id, name, cardType }) => ({
        id,
        name,
        initial: Array.from(name)[0]?.toUpperCase() ?? '',
        cardLabel: cardType === 'digital' ? 'Digital' : 'Cartón físico',
      }))}
      totalLabel={`${players.length} ${players.length === 1 ? 'jugador' : 'jugadores'}`}
      digitalLabel={`${digital.length} con cartón digital`}
      physicalLabel={`${physical} con cartón físico`}
    />
  );
}
