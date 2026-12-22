import { generatePath } from 'react-router';
import type { Player } from '../types/bingo';

export const PATHS = {
  home: '/',
  login: '/login',
  gameSetup: '/game/setup',
  gameRoomSetup: '/game/:id/room-setup',
  game: '/game/:id',
  gameVerify: '/game/:id/verify',
} as const;

/** Ruta de la sala de espera de la sala con ese `id` (no el código). */
export function gameRoomSetupPath(id: string): string {
  return generatePath(PATHS.gameRoomSetup, { id });
}

/** Ruta del juego de la sala con ese `id` (no el código). */
export function gamePath(id: string): string {
  return generatePath(PATHS.game, { id });
}

/** Lo que recibe el juego al volver de la verificación. */
export interface GameState {
  /** La partida quedó en pausa por el bingo: tiene que seguir sola. */
  shouldResume: boolean;
}

/** Lo que recibe la verificación al navegar: quién cantó bingo. */
export interface GameVerifyState {
  player: Player;
}

/** Ruta de la verificación del bingo de la sala con ese `id`. */
export function gameVerifyPath(id: string): string {
  return generatePath(PATHS.gameVerify, { id });
}
