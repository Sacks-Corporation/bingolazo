import axios from 'axios';
import {
  createContext,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { getMe, registerPlayer } from '../api/auth';
import { clearToken, getToken, setToken } from '../api/token';
import type { AuthContextValue, Player, Registration } from '../types/auth';

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [player, setPlayer] = useState<Player | null>(null);
  // Con un token guardado se arranca cargando, para que el registro no parpadee.
  const [isLoading, setIsLoading] = useState(() => getToken() !== null);
  const [sessionError, setSessionError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const register = useCallback(async (registration: Registration) => {
    const response = await registerPlayer(registration);

    setToken(response.token);
    setPlayer(response.player);
  }, []);

  const logout = useCallback(() => {
    clearToken();
    setPlayer(null);
  }, []);

  const retry = useCallback(() => {
    setSessionError(false);
    setIsLoading(true);
    setAttempt((current) => current + 1);
  }, []);

  useEffect(() => {
    if (getToken() === null) {
      return;
    }

    let cancelled = false;

    getMe()
      .then((me) => {
        if (!cancelled) {
          setPlayer(me);
        }
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }

        if (axios.isAxiosError(error) && error.response?.status === 401) {
          // La sala venció o el jugador ya no está: hay que registrarse de nuevo.
          clearToken();
        } else {
          // Red caída o API con problemas: se conserva el token para reintentar.
          setSessionError(true);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  return (
    <AuthContext
      value={{ player, isLoading, sessionError, register, logout, retry }}
    >
      {children}
    </AuthContext>
  );
}
