import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { getModelToken } from '@nestjs/mongoose';
import { OAuth2Client } from 'google-auth-library';
import { Types } from 'mongoose';
import request from 'supertest';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { User } from '../src/users/schemas/user.schema';
import { TokenCipherService } from '../src/users/token-cipher.service';
import { createTestApp, type TestApp } from './helpers/create-test-app';

const record = {
  _id: new Types.ObjectId(),
  googleId: 'google-sub-1',
  email: 'ana@example.test',
  name: 'Ana',
};

describe('YouTube (e2e)', () => {
  let testApp: TestApp;
  let app: INestApplication;
  let authorization: string;
  let storedToken: string | undefined;
  let youtubeRequest: ReturnType<typeof vi.spyOn>;
  const userModel = { findById: vi.fn() };

  beforeAll(async () => {
    testApp = await createTestApp({}, {}, (builder) =>
      builder.overrideProvider(getModelToken(User.name)).useValue(userModel),
    );
    app = testApp.app;
    const token = await app
      .get(JwtService)
      .signAsync({ sub: record._id.toString() });
    authorization = `Bearer ${token}`;
  });

  afterAll(async () => {
    await testApp.close();
  });

  beforeEach(() => {
    storedToken = app.get(TokenCipherService).encrypt('fake-refresh');
    // Como la base: el token solo viene si se lo pide con select().
    userModel.findById.mockImplementation(() => ({
      lean: () => ({ exec: () => Promise.resolve(record) }),
      select: () => ({
        lean: () => ({
          exec: () =>
            Promise.resolve({ ...record, youtubeRefreshToken: storedToken }),
        }),
      }),
    }));
    youtubeRequest = vi.spyOn(OAuth2Client.prototype, 'request') as never;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const getPlaylists = () =>
    request(app.getHttpServer())
      .get('/youtube/playlists')
      .set('Authorization', authorization);

  it('responde 200 con las playlists del usuario', async () => {
    youtubeRequest.mockResolvedValue({
      data: {
        items: [
          {
            id: 'PL1',
            snippet: {
              title: 'Navidad en familia',
              thumbnails: { medium: { url: 'https://example.test/pl1.jpg' } },
            },
            contentDetails: { itemCount: 41 },
            status: { privacyStatus: 'unlisted' },
          },
        ],
      },
    });

    const response = await getPlaylists().expect(200);

    expect(response.body).toEqual([
      {
        id: 'PL1',
        title: 'Navidad en familia',
        thumbnail: 'https://example.test/pl1.jpg',
        videoCount: 41,
        privacy: 'unlisted',
      },
    ]);
  });

  it('responde 401 sin sesión', async () => {
    await request(app.getHttpServer()).get('/youtube/playlists').expect(401);
    expect(youtubeRequest).not.toHaveBeenCalled();
  });

  it('responde 403 si el usuario no conectó YouTube', async () => {
    storedToken = undefined;

    await getPlaylists().expect(403);
    expect(youtubeRequest).not.toHaveBeenCalled();
  });

  it('responde 403 si el permiso venció', async () => {
    youtubeRequest.mockRejectedValue({
      response: { status: 400, data: { error: 'invalid_grant' } },
    });

    await getPlaylists().expect(403);
  });

  it('responde 503 si YouTube no está disponible', async () => {
    youtubeRequest.mockRejectedValue({ response: { status: 500, data: {} } });

    await getPlaylists().expect(503);
  });

  describe('GET /youtube/playlists/:id', () => {
    const getPlaylist = (id: string) =>
      request(app.getHttpServer())
        .get(`/youtube/playlists/${id}`)
        .set('Authorization', authorization);

    it('responde 200 con la playlist', async () => {
      youtubeRequest.mockResolvedValue({
        data: {
          items: [
            {
              id: 'PL_otro-canal',
              snippet: { title: 'Villancicos' },
              contentDetails: { itemCount: 24 },
              status: { privacyStatus: 'public' },
            },
          ],
        },
      });

      const response = await getPlaylist('PL_otro-canal').expect(200);

      expect(response.body).toEqual({
        id: 'PL_otro-canal',
        title: 'Villancicos',
        videoCount: 24,
        privacy: 'public',
      });
    });

    it.each([
      ['con varios ids', 'PL1,PL2'],
      ['con caracteres inválidos', 'PL1%20x'],
      ['demasiado largo', 'P'.repeat(101)],
    ])('responde 400 %s', async (_name, id) => {
      await getPlaylist(id).expect(400);
      expect(youtubeRequest).not.toHaveBeenCalled();
    });

    it('responde 401 sin sesión', async () => {
      await request(app.getHttpServer())
        .get('/youtube/playlists/PL1')
        .expect(401);
      expect(youtubeRequest).not.toHaveBeenCalled();
    });

    it('responde 403 si el usuario no conectó YouTube', async () => {
      storedToken = undefined;

      await getPlaylist('PL1').expect(403);
    });

    it('responde 404 si la playlist no existe', async () => {
      youtubeRequest.mockResolvedValue({ data: { items: [] } });

      await getPlaylist('PL1').expect(404);
    });

    it('responde 503 si YouTube no está disponible', async () => {
      youtubeRequest.mockRejectedValue({ response: { status: 500, data: {} } });

      await getPlaylist('PL1').expect(503);
    });
  });
});
