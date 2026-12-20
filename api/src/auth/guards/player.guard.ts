import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { extractBearerToken } from '../bearer-token';
import { findPlayerByToken } from '../player-from-token';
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

    const player = await findPlayerByToken(token, this.jwt, this.bingo);

    if (!player) {
      throw new UnauthorizedException();
    }

    request.player = player;
    return true;
  }
}
