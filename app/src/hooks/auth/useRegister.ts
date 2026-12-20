import axios from 'axios';
import { useRef, useState } from 'react';
import type { Registration } from '../../types/auth';
import { useAuth } from './useAuth';

export type RegisterError = 'roomNotFound' | 'unavailable' | 'unknown';

function getRegisterError(error: unknown): RegisterError {
  const status = axios.isAxiosError(error) ? error.response?.status : null;

  if (status === 404) {
    return 'roomNotFound';
  }

  // Sin respuesta (red caída) o 5xx.
  return status === undefined || (status !== null && status >= 500)
    ? 'unavailable'
    : 'unknown';
}

/** Entra a una sala. Si falla, el motivo queda en `error`. */
export function useRegister() {
  const { register: registerPlayer } = useAuth();
  const [isRegistering, setIsRegistering] = useState(false);
  const [error, setError] = useState<RegisterError | null>(null);
  // Dos toques seguidos pueden llegar antes de que el botón se deshabilite, y
  // el jugador entraría dos veces.
  const isPending = useRef(false);

  const register = async (registration: Registration): Promise<void> => {
    if (isPending.current) {
      return;
    }

    isPending.current = true;
    setIsRegistering(true);
    setError(null);

    try {
      await registerPlayer(registration);
    } catch (caught) {
      setError(getRegisterError(caught));
    } finally {
      isPending.current = false;
      setIsRegistering(false);
    }
  };

  return { isRegistering, error, register };
}
