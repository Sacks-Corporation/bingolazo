import type { PlayerSession } from '../bingo/bingo.service';

/** Lo único del jugador que sale por la API. */
export type AuthPlayer = Omit<PlayerSession, 'roomId'>;

export function toAuthPlayer({
  id,
  name,
  cardType,
  roomCode,
}: PlayerSession): AuthPlayer {
  return { id, name, cardType, roomCode };
}
