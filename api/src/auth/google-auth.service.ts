import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';
import type { AppConfig } from '../config/configuration';
import type { GoogleProfile } from '../users/users.service';

// Valor que Google exige como redirect_uri al canjear un código obtenido con
// el popup de Google Identity Services (no es una URL real).
const POPUP_REDIRECT_URI = 'postmessage';

// Por intento (la librería reintenta). Sin límite, un pedido colgado dejaría el
// login esperando en vez de dar 503.
export const GOOGLE_TIMEOUT_MS = 5_000;

function readField(error: unknown, ...path: string[]): unknown {
  let current: unknown = error;

  for (const key of path) {
    if (typeof current !== 'object' || current === null) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[key];
  }

  return current;
}

function isInvalidGrant(error: unknown): boolean {
  return (
    readField(error, 'response', 'data', 'error') === 'invalid_grant' ||
    readField(error, 'message') === 'invalid_grant'
  );
}

/** Solo datos no sensibles: el error completo puede traer el código o secretos. */
function describeError(error: unknown): string {
  const name = error instanceof Error ? error.name : typeof error;
  const status = readField(error, 'response', 'status');
  const code = readField(error, 'code');

  return [name, status, code]
    .filter((part) => typeof part === 'string' || typeof part === 'number')
    .join(' ');
}

function isTransportError(error: unknown): boolean {
  return (
    readField(error, 'response', 'status') !== undefined ||
    typeof readField(error, 'code') === 'string'
  );
}

@Injectable()
export class GoogleAuthService {
  private readonly logger = new Logger(GoogleAuthService.name);
  private readonly client: OAuth2Client;
  private readonly clientId: string;

  constructor(config: ConfigService<AppConfig, true>) {
    const { clientId, clientSecret } = config.get('google', { infer: true });

    this.clientId = clientId;
    this.client = new OAuth2Client({
      clientId,
      clientSecret,
      transporterOptions: { timeout: GOOGLE_TIMEOUT_MS },
    });
  }

  /**
   * Canjea el código de autorización por el perfil de la persona. Los tokens
   * de Google se usan solo para esto y no se guardan.
   */
  async getProfile(code: string): Promise<GoogleProfile> {
    let idToken: string | null | undefined;

    try {
      const { tokens } = await this.client.getToken({
        code,
        redirect_uri: POPUP_REDIRECT_URI,
      });
      idToken = tokens.id_token;
    } catch (error) {
      if (isInvalidGrant(error)) {
        throw new UnauthorizedException('El código de Google no es válido.');
      }

      throw this.unavailable('canjear el código', error);
    }

    if (!idToken) {
      throw new UnauthorizedException('Google no devolvió la identidad.');
    }

    let payload;

    try {
      const ticket = await this.client.verifyIdToken({
        idToken,
        audience: this.clientId,
      });
      payload = ticket.getPayload();
    } catch (error) {
      if (isTransportError(error)) {
        throw this.unavailable('verificar la identidad', error);
      }

      throw new UnauthorizedException('La identidad de Google no es válida.');
    }

    if (!payload?.sub || !payload.email) {
      throw new UnauthorizedException(
        'Google no devolvió los datos necesarios.',
      );
    }

    return {
      googleId: payload.sub,
      email: payload.email,
      name: payload.name?.trim() || payload.email,
      picture: payload.picture || undefined,
    };
  }

  private unavailable(action: string, error: unknown) {
    this.logger.error(
      `No se pudo ${action} con Google: ${describeError(error)}`,
    );

    return new ServiceUnavailableException('Google no está disponible.');
  }
}
