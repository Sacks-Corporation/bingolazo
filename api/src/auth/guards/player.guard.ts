import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { JWT_ALGORITHM, PLAYER_AUDIENCE } from '../auth.constants';
import { extractBearerToken } from '../bearer-token';
import { BingoService, type PlayerSession } from '../../bingo/bingo.service';

// Solo lo que se usa de la request de Express (no se agrega @types/express).
export interface PlayerRequest {
  headers: { authorization?: string };
  player: PlayerSession;
}

/**
 * Para los endpoints de `app`. Valida el token que recibió el jugador al
 * registrarse y que siga en la sala, y lo deja en `request.player`. La sala sale
 * siempre de ahí (`player.roomId`), nunca de la URL ni del body.
 */
@Injectable()
export class PlayerGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly bingo: BingoService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<PlayerRequest>();
    const token = extractBearerToken(request);

    if (!token) {
      throw new UnauthorizedException();
    }

    let payload: { sub?: unknown; roomId?: unknown };

    try {
      payload = await this.jwt.verifyAsync<typeof payload>(token, {
        algorithms: [JWT_ALGORITHM],
        audience: PLAYER_AUDIENCE,
      });
    } catch {
      throw new UnauthorizedException();
    }

    const { sub, roomId } = payload;
    const player =
      typeof sub === 'string' && typeof roomId === 'string'
        ? await this.bingo.findPlayer(roomId, sub)
        : null;

    if (!player) {
      throw new UnauthorizedException();
    }

    request.player = player;
    return true;
  }
}
