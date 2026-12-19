import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { OAuth2Client } from 'google-auth-library';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GoogleAuthService } from './google-auth.service';
import { GOOGLE_TIMEOUT_MS } from './google-errors';

const CLIENT_ID = 'fake-client-id.apps.googleusercontent.com';

function ticket(payload: Record<string, unknown> | undefined) {
  return { getPayload: () => payload };
}

describe('GoogleAuthService', () => {
  let service: GoogleAuthService;
  let getToken: ReturnType<typeof vi.spyOn>;
  let verifyIdToken: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    getToken = vi.spyOn(OAuth2Client.prototype, 'getToken') as never;
    verifyIdToken = vi.spyOn(OAuth2Client.prototype, 'verifyIdToken') as never;

    const moduleRef = await Test.createTestingModule({
      providers: [
        GoogleAuthService,
        {
          provide: ConfigService,
          useValue: {
            get: () => ({ clientId: CLIENT_ID, clientSecret: 'fake-secret' }),
          },
        },
      ],
    }).compile();

    service = moduleRef.get(GoogleAuthService);
    moduleRef.useLogger(false);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('limita el tiempo de espera de los pedidos a Google', () => {
    const client = Reflect.get(service, 'client') as OAuth2Client;

    expect(client.transporter.defaults.timeout).toBe(GOOGLE_TIMEOUT_MS);
  });

  it('canjea el código con redirect_uri "postmessage" y verifica el id_token con la audiencia propia', async () => {
    getToken.mockResolvedValue({ tokens: { id_token: 'fake-id-token' } });
    verifyIdToken.mockResolvedValue(
      ticket({
        sub: 'google-sub-1',
        email: 'ana@example.test',
        name: 'Ana',
        picture: 'https://example.test/ana.png',
      }),
    );

    await expect(service.exchangeCode('fake-code')).resolves.toEqual({
      profile: {
        googleId: 'google-sub-1',
        email: 'ana@example.test',
        name: 'Ana',
        picture: 'https://example.test/ana.png',
      },
      youtubeRefreshToken: null,
    });
    expect(getToken).toHaveBeenCalledWith({
      code: 'fake-code',
      redirect_uri: 'postmessage',
    });
    expect(verifyIdToken).toHaveBeenCalledWith({
      idToken: 'fake-id-token',
      audience: CLIENT_ID,
    });
  });

  it('usa el email como nombre si Google no informa el nombre', async () => {
    getToken.mockResolvedValue({ tokens: { id_token: 'fake-id-token' } });
    verifyIdToken.mockResolvedValue(
      ticket({ sub: 'google-sub-1', email: 'ana@example.test' }),
    );

    await expect(service.exchangeCode('fake-code')).resolves.toMatchObject({
      profile: { name: 'ana@example.test', picture: undefined },
    });
  });

  it.each([
    [
      'devuelve el refresh token si dio el permiso de YouTube',
      {
        scope: 'openid https://www.googleapis.com/auth/youtube.readonly',
        refresh_token: 'fake-refresh',
      },
      'fake-refresh',
    ],
    [
      'devuelve undefined si dio el permiso pero Google no mandó un token nuevo',
      { scope: 'openid https://www.googleapis.com/auth/youtube.readonly' },
      undefined,
    ],
    [
      'devuelve null si rechazó el permiso, aunque haya refresh token',
      { scope: 'openid', refresh_token: 'fake-refresh' },
      null,
    ],
  ])('%s', async (_name, tokens, expected) => {
    getToken.mockResolvedValue({ tokens: { id_token: 'x', ...tokens } });
    verifyIdToken.mockResolvedValue(
      ticket({ sub: 'google-sub-1', email: 'ana@example.test' }),
    );

    const login = await service.exchangeCode('fake-code');

    expect(login.youtubeRefreshToken).toBe(expected);
  });

  it('responde 401 si Google rechaza el código (invalid_grant)', async () => {
    getToken.mockRejectedValue({
      response: { data: { error: 'invalid_grant' } },
    });

    await expect(service.exchangeCode('fake-code')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it.each([
    ['sin id_token', { tokens: {} }, ticket(undefined)],
    [
      'sin sub',
      { tokens: { id_token: 'x' } },
      ticket({ email: 'ana@example.test' }),
    ],
    ['sin email', { tokens: { id_token: 'x' } }, ticket({ sub: 'sub-1' })],
    ['sin payload', { tokens: { id_token: 'x' } }, ticket(undefined)],
  ])('responde 401 con un perfil %s', async (_name, tokens, verified) => {
    getToken.mockResolvedValue(tokens);
    verifyIdToken.mockResolvedValue(verified);

    await expect(service.exchangeCode('fake-code')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('responde 401 si el id_token no pasa la verificación', async () => {
    getToken.mockResolvedValue({ tokens: { id_token: 'x' } });
    verifyIdToken.mockRejectedValue(new Error('Wrong recipient'));

    await expect(service.exchangeCode('fake-code')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it.each([
    [
      'invalid_client',
      { response: { status: 401, data: { error: 'invalid_client' } } },
    ],
    ['un 5xx', { response: { status: 503, data: {} } }],
    ['un timeout', Object.assign(new Error('boom'), { code: 'TimeoutError' })],
    [
      'un error de red',
      Object.assign(new Error('boom'), { code: 'ENOTFOUND' }),
    ],
  ])(
    'responde 503 ante %s y no loguea el código ni secretos',
    async (_name, error) => {
      const logged = vi
        .spyOn(Reflect.get(service, 'logger'), 'error')
        .mockImplementation(() => undefined);
      getToken.mockRejectedValue(error);

      await expect(service.exchangeCode('fake-code')).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
      expect(logged).toHaveBeenCalledTimes(1);
      const message = String(logged.mock.calls[0][0]);
      expect(message).not.toContain('fake-code');
      expect(message).not.toContain('fake-secret');
    },
  );

  it('responde 503 si falla la descarga de certificados al verificar', async () => {
    vi.spyOn(Reflect.get(service, 'logger'), 'error').mockImplementation(
      () => undefined,
    );
    getToken.mockResolvedValue({ tokens: { id_token: 'x' } });
    verifyIdToken.mockRejectedValue(
      Object.assign(new Error('boom'), { code: 'ECONNRESET' }),
    );

    await expect(service.exchangeCode('fake-code')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
