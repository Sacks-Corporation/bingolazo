import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { JWT_ALGORITHM } from '../auth.constants';
import { UsersService, type UserRecord } from '../../users/users.service';

// Solo lo que se usa de la request de Express (no se agrega @types/express).
export interface AuthenticatedRequest {
  headers: { authorization?: string };
  user: UserRecord;
}

function extractBearerToken(request: AuthenticatedRequest): string | undefined {
  const [type, token] = request.headers.authorization?.split(' ') ?? [];

  return type === 'Bearer' && token ? token : undefined;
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

    let payload: { sub?: unknown };

    try {
      payload = await this.jwt.verifyAsync<{ sub?: unknown }>(token, {
        algorithms: [JWT_ALGORITHM],
      });
    } catch {
      throw new UnauthorizedException();
    }

    const user =
      typeof payload.sub === 'string'
        ? await this.users.findById(payload.sub)
        : null;

    if (!user) {
      throw new UnauthorizedException();
    }

    request.user = user;
    return true;
  }
}
