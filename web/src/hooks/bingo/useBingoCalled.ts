import { useEffect } from 'react';
import type { BingoCalledEvent, Player } from '../../types/bingo';
import { useSocket } from '../socket';

/**
 * Llama a `onBingo` cuando un jugador de la sala canta bingo. El aviso llega
 * solo si el anfitrión ya entró al grupo de la sala, de lo que se ocupa
 * `usePlayers`. `onBingo` tiene que ser estable.
 */
export function useBingoCalled(
  roomId: string,
  onBingo: (player: Player) => void,
) {
  const { socket } = useSocket();

  useEffect(() => {
    const handleBingoCalled = (event: BingoCalledEvent) => {
      if (event.roomId === roomId) {
        onBingo(event.player);
      }
    };

    socket.on('bingo-called', handleBingoCalled);

    return () => {
      socket.off('bingo-called', handleBingoCalled);
    };
  }, [socket, roomId, onBingo]);
}
