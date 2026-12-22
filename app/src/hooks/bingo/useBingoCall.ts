import { useRef, useState } from 'react';
import type { BingoAckResponse } from '../../types/bingo';
import { useSocket } from '../socket';

// Si no hay conexión, Socket.IO guarda el mensaje hasta reconectar: el límite
// evita que el jugador espere sin saber nada.
const ACK_TIMEOUT_MS = 5000;

/**
 * `call`: no se pudo cantar bingo; `too-early`: todavía no sonaron canciones
 * suficientes para que haya bingo; `cancel`: no se pudo cancelar.
 */
export type BingoCallError = 'call' | 'too-early' | 'cancel';

type BingoMessage = 'bingo' | 'cancel-bingo';

/**
 * Canta bingo y lo cancela por el WebSocket. Solo cambia de estado cuando la
 * API confirma; si no confirma, el motivo queda en `error`.
 */
export function useBingoCall() {
  const { socket } = useSocket();
  const [isCalled, setIsCalled] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<BingoCallError | null>(null);
  // Dos toques seguidos pueden llegar antes de que el botón se deshabilite.
  const pending = useRef(false);

  const send = async (message: BingoMessage) => {
    if (pending.current) {
      return;
    }

    pending.current = true;
    setIsPending(true);
    setError(null);
    const failure: BingoCallError = message === 'bingo' ? 'call' : 'cancel';

    try {
      const { ok, reason }: BingoAckResponse = await socket
        .timeout(ACK_TIMEOUT_MS)
        .emitWithAck(message);

      if (ok) {
        setIsCalled(message === 'bingo');
      } else {
        setError(reason ?? failure);
      }
    } catch {
      setError(failure);
    } finally {
      pending.current = false;
      setIsPending(false);
    }
  };

  return {
    isCalled,
    isPending,
    error,
    call: () => void send('bingo'),
    cancel: () => void send('cancel-bingo'),
  };
}
