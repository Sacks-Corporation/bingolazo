import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client, type Credentials } from 'google-auth-library';
import type { AppConfig } from '../config/configuration';
import type {
  GoogleProfile,
  YoutubeRefreshToken,
} from '../users/users.service';
import {
  describeError,
  GOOGLE_TIMEOUT_MS,
  isInvalidGrant,
  readField,
} from './google-errors';

// Valor que Google exige como redirect_uri al canjear un código obtenido con
// el popup de Google Identity Services (no es una URL real).
const POPUP_REDIRECT_URI = 'postmessage';

const YOUTUBE_SCOPE = 'https://www.googleapis.com/auth/youtube.readonly';

export interface GoogleLogin {
  profile: GoogleProfile;
  youtubeRefreshToken: YoutubeRefreshToken;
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
   * Canjea el código de autorización por el perfil de la persona y, si dio el
   * permiso, el refresh token para leer sus playlists de YouTube.
   */
  async exchangeCode(code: string): Promise<GoogleLogin> {
    let tokens: Credentials;

    try {
      ({ tokens } = await this.client.getToken({
        code,
        redirect_uri: POPUP_REDIRECT_URI,
      }));
    } catch (error) {
      if (isInvalidGrant(error)) {
        throw new UnauthorizedException('El código de Google no es válido.');
      }

      throw this.unavailable('canjear el código', error);
    }

    const idToken = tokens.id_token;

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

    // Google deja aceptar el ingreso y rechazar solo el permiso de YouTube.
    const hasYoutube = tokens.scope?.split(' ').includes(YOUTUBE_SCOPE);

    return {
      profile: {
        googleId: payload.sub,
        email: payload.email,
        name: payload.name?.trim() || payload.email,
        picture: payload.picture || undefined,
      },
      youtubeRefreshToken: hasYoutube
        ? (tokens.refresh_token ?? undefined)
        : null,
    };
  }

  private unavailable(action: string, error: unknown) {
    this.logger.error(
      `No se pudo ${action} con Google: ${describeError(error)}`,
    );

    return new ServiceUnavailableException('Google no está disponible.');
  }
}
