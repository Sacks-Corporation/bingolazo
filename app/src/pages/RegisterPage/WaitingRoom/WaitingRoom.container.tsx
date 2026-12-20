import type { Player } from '../../../types/auth';
import { WaitingRoom } from './WaitingRoom';

interface WaitingRoomContainerProps {
  player: Player;
}

// PROVISORIO: no está en el diseño. Es lo que se ve después de entrar, hasta
// que empieza la partida: ahí se pasa al cartón digital o al botón de bingo.
export function WaitingRoomContainer({ player }: WaitingRoomContainerProps) {
  return (
    <WaitingRoom
      name={player.name}
      cardLabel={
        player.cardType === 'physical'
          ? 'Jugás con tu cartón físico.'
          : 'Jugás con un cartón digital.'
      }
    />
  );
}
