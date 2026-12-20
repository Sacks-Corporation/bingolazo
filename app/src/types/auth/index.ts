export type CardType = 'digital' | 'physical';

/** El jugador de este celular y el código de la sala en la que está. */
export interface Player {
  id: string;
  name: string;
  cardType: CardType;
  roomCode: string;
}

/** Lo que se le manda a la API para entrar a una sala. */
export interface Registration {
  code: string;
  name: string;
  cardType: CardType;
}

export interface RegisterResponse {
  token: string;
  player: Player;
}

export interface AuthContextValue {
  player: Player | null;
  /** true mientras se recupera al jugador guardado al cargar la página. */
  isLoading: boolean;
  /** true si había un token guardado pero no se pudo validar (red o API caída). */
  sessionError: boolean;
  /** Entra a una sala y guarda el token. Lanza el error de la API. */
  register: (registration: Registration) => Promise<void>;
  /** Olvida al jugador y su token: hay que volver a registrarse. */
  logout: () => void;
  /** Vuelve a validar el token guardado después de un `sessionError`. */
  retry: () => void;
}
