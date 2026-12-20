import { generatePath } from 'react-router';

export const PATHS = {
  home: '/',
  login: '/login',
  gameSetup: '/game/setup',
  gameRoomSetup: '/game/:id/room-setup',
} as const;

/** Ruta de la sala de espera de la sala con ese `id` (no el código). */
export function gameRoomSetupPath(id: string): string {
  return generatePath(PATHS.gameRoomSetup, { id });
}
