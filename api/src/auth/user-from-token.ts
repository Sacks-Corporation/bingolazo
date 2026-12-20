import type { JwtService } from '@nestjs/jwt';
import type { UsersService, UserRecord } from '../users/users.service';
import { JWT_ALGORITHM } from './auth.constants';

/**
 * El usuario dueño del JWT, o `null` si el token es inválido o venció, o si el
 * usuario ya no existe. Un error de la base se propaga.
 */
export async function findUserByToken(
  token: string,
  jwt: JwtService,
  users: UsersService,
): Promise<UserRecord | null> {
  let payload: { sub?: unknown };

  try {
    payload = await jwt.verifyAsync<{ sub?: unknown }>(token, {
      algorithms: [JWT_ALGORITHM],
    });
  } catch {
    return null;
  }

  return typeof payload.sub === 'string' ? users.findById(payload.sub) : null;
}
