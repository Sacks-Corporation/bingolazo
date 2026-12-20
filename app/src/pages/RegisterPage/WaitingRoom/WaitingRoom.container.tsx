import type { Player } from '../../../types/auth';
import { WaitingRoom } from './WaitingRoom';

interface WaitingRoomContainerProps {
  player: Player;
}

// PROVISORIO: no está en el diseño. Es lo que se ve después de entrar hasta que
// existan el cartón digital (#16) y el botón de bingo (#17).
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
