import type { JwtService } from '@nestjs/jwt';
import type { BingoService, PlayerSession } from '../bingo/bingo.service';
import { JWT_ALGORITHM, PLAYER_AUDIENCE } from './auth.constants';

/**
 * El jugador dueño del token que recibió al registrarse, o `null` si el token
 * es inválido, venció o no es de un jugador, o si la sala o el jugador ya no
 * están. Un error de la base se propaga.
 */
export async function findPlayerByToken(
  token: string,
  jwt: JwtService,
  bingo: BingoService,
): Promise<PlayerSession | null> {
  let payload: { sub?: unknown; roomId?: unknown };

  try {
    payload = await jwt.verifyAsync<typeof payload>(token, {
      algorithms: [JWT_ALGORITHM],
      audience: PLAYER_AUDIENCE,
    });
  } catch {
    return null;
  }

  const { sub, roomId } = payload;

  return typeof sub === 'string' && typeof roomId === 'string'
    ? bingo.findPlayer(roomId, sub)
    : null;
}
