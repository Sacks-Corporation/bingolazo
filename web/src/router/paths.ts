// vite.config.ts también lee estas rutas: al compilar genera un .html por cada
// una, para que GitHub Pages las encuentre. Por eso no llevan parámetros (el id
// de la sala va en la query) y este archivo no importa nada del navegador.
export const PATHS = {
  home: '/',
  login: '/login',
  gameSetup: '/game-setup',
  gameRoomSetup: '/room-setup',
  game: '/game',
  gameVerify: '/game-verify',
} as const;

/** Parámetro de la query con el `id` de la sala (no el código). */
export const ROOM_PARAM = 'room';

function withRoom(path: string, id: string): string {
  return `${path}?${new URLSearchParams({ [ROOM_PARAM]: id }).toString()}`;
}

/** Ruta de la sala de espera de la sala con ese `id` (no el código). */
export function gameRoomSetupPath(id: string): string {
  return withRoom(PATHS.gameRoomSetup, id);
}

/** Ruta del juego de la sala con ese `id` (no el código). */
export function gamePath(id: string): string {
  return withRoom(PATHS.game, id);
}

/** Lo que recibe el juego al volver de la verificación. */
export interface GameState {
  /** La partida quedó en pausa por el bingo: tiene que seguir sola. */
  shouldResume: boolean;
}

/** Ruta de la verificación del bingo de la sala con ese `id`. */
export function gameVerifyPath(id: string): string {
  return withRoom(PATHS.gameVerify, id);
}
