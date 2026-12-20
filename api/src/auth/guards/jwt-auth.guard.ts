import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { extractBearerToken } from '../bearer-token';
import { findUserByToken } from '../user-from-token';
import { UsersService, type UserRecord } from '../../users/users.service';

// Solo lo que se usa de la request de Express (no se agrega @types/express).
export interface AuthenticatedRequest {
  headers: { authorization?: string };
  user: UserRecord;
}

/** Valida `Authorization: Bearer <jwt>` y deja el usuario en `request.user`. */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly users: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractBearerToken(request);

    if (!token) {
      throw new UnauthorizedException();
    }

    const user = await findUserByToken(token, this.jwt, this.users);

    if (!user) {
      throw new UnauthorizedException();
    }

    request.user = user;
    return true;
  }
}
