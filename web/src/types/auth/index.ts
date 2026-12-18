export interface User {
  id: string;
  name: string;
  email: string;
  picture?: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface AuthContextValue {
  user: User | null;
  /** true mientras se recupera la sesión guardada al cargar la página. */
  isLoading: boolean;
  /** true si había un token guardado pero no se pudo validar (red o API caída). */
  sessionError: boolean;
  /** Canjea el código de Google por una sesión. Lanza el error de la API. */
  login: (code: string) => Promise<void>;
  logout: () => void;
}
