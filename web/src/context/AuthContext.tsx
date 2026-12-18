import axios from 'axios';
import {
  createContext,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { getMe, loginWithGoogle } from '../api/auth';
import { setUnauthorizedHandler } from '../api/client';
import { clearToken, getToken, setToken } from '../api/token';
import type { AuthContextValue, User } from '../types/auth';

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  // Con un token guardado se arranca cargando, para que el login no parpadee.
  const [isLoading, setIsLoading] = useState(() => getToken() !== null);
  const [sessionError, setSessionError] = useState(false);

  const logout = useCallback(() => {
    clearToken();
    setUser(null);
  }, []);

  const login = useCallback(async (code: string) => {
    const { token, user: loggedUser } = await loginWithGoogle(code);

    setToken(token);
    setUser(loggedUser);
    setSessionError(false);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);

    return () => setUnauthorizedHandler(null);
  }, [logout]);

  useEffect(() => {
    if (getToken() === null) {
      return;
    }

    let cancelled = false;

    getMe()
      .then((me) => {
        if (!cancelled) {
          setUser(me);
        }
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }

        if (axios.isAxiosError(error) && error.response?.status === 401) {
          // Token vencido o usuario inexistente: la sesión ya no sirve.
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
  }, []);

  return (
    <AuthContext value={{ user, isLoading, sessionError, login, logout }}>
      {children}
    </AuthContext>
  );
}
