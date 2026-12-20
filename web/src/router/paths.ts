import { generatePath } from 'react-router';

export const PATHS = {
  home: '/',
  login: '/login',
  gameSetup: '/game/setup',
  gameRoomSetup: '/game/:id/room-setup',
  game: '/game/:id',
} as const;

/** Ruta de la sala de espera de la sala con ese `id` (no el código). */
export function gameRoomSetupPath(id: string): string {
  return generatePath(PATHS.gameRoomSetup, { id });
}

/** Ruta del juego de la sala con ese `id` (no el código). */
export function gamePath(id: string): string {
  return generatePath(PATHS.game, { id });
}
