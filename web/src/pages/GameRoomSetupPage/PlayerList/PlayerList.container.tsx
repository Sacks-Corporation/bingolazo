import type { Player } from '../../../types/bingo';
import { PlayerList } from './PlayerList';

interface PlayerListContainerProps {
  players: Player[];
  isLoading: boolean;
}

export function PlayerListContainer({
  players,
  isLoading,
}: PlayerListContainerProps) {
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
      emptyMessage={
        isLoading
          ? 'Cargando jugadores…'
          : 'Todavía no entró nadie. Los jugadores van a aparecer acá.'
      }
      totalLabel={`${players.length} ${players.length === 1 ? 'jugador' : 'jugadores'}`}
      digitalLabel={`${digital.length} con cartón digital`}
      physicalLabel={`${physical} con cartón físico`}
    />
  );
}
