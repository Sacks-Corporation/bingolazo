import {
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { OAuth2Client } from 'google-auth-library';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UsersService } from '../users/users.service';
import { YoutubeService } from './youtube.service';

function item(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    snippet: {
      title: `Playlist ${id}`,
      thumbnails: {
        default: { url: `https://example.test/${id}-default.jpg` },
        medium: { url: `https://example.test/${id}-medium.jpg` },
      },
    },
    contentDetails: { itemCount: 41 },
    status: { privacyStatus: 'unlisted' },
    ...overrides,
  };
}

function youtubeError(status: number, reason: string) {
  return Object.assign(new Error('fake-refresh'), {
    response: { status, data: { error: { errors: [{ reason }] } } },
  });
}

describe('YoutubeService', () => {
  let service: YoutubeService;
  let request: ReturnType<typeof vi.spyOn>;
  let setCredentials: ReturnType<typeof vi.spyOn>;
  let logged: ReturnType<typeof vi.spyOn>;
  const users = { getYoutubeRefreshToken: vi.fn() };

  beforeEach(async () => {
    users.getYoutubeRefreshToken.mockReset().mockResolvedValue('fake-refresh');
    request = vi.spyOn(OAuth2Client.prototype, 'request') as never;
    setCredentials = vi.spyOn(
      OAuth2Client.prototype,
      'setCredentials',
    ) as never;

    const moduleRef = await Test.createTestingModule({
      providers: [
        YoutubeService,
        { provide: UsersService, useValue: users },
        {
          provide: ConfigService,
          useValue: {
            get: () => ({ clientId: 'fake-id', clientSecret: 'fake-secret' }),
          },
        },
      ],
    }).compile();

    service = moduleRef.get(YoutubeService);
    logged = vi
      .spyOn(Reflect.get(service, 'logger'), 'error')
      .mockImplementation(() => undefined) as never;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('devuelve las playlists propias con los datos que usa la pantalla', async () => {
    request.mockResolvedValue({ data: { items: [item('PL1')] } });

    await expect(service.getPlaylists('user-1')).resolves.toEqual([
      {
        id: 'PL1',
        title: 'Playlist PL1',
        thumbnail: 'https://example.test/PL1-medium.jpg',
        videoCount: 41,
        privacy: 'unlisted',
      },
    ]);
    expect(users.getYoutubeRefreshToken).toHaveBeenCalledWith('user-1');
    expect(setCredentials).toHaveBeenCalledWith({
      refresh_token: 'fake-refresh',
    });
    expect(request).toHaveBeenCalledWith({
      url: 'https://www.googleapis.com/youtube/v3/playlists',
      params: {
        part: 'snippet,contentDetails,status',
        mine: true,
        maxResults: 50,
      },
    });
  });

  it('recorre todas las páginas', async () => {
    request
      .mockResolvedValueOnce({
        data: { items: [item('PL1')], nextPageToken: 'page-2' },
      })
      .mockResolvedValueOnce({ data: { items: [item('PL2')] } });

    const playlists = await service.getPlaylists('user-1');

    expect(playlists.map(({ id }) => id)).toEqual(['PL1', 'PL2']);
    expect(request).toHaveBeenCalledTimes(2);
    expect(request.mock.calls[1][0]).toMatchObject({
      params: { pageToken: 'page-2' },
    });
  });

  it('omite la miniatura si YouTube no la informa', async () => {
    request.mockResolvedValue({
      data: { items: [item('PL1', { snippet: { title: 'Sin foto' } })] },
    });

    const [playlist] = await service.getPlaylists('user-1');

    expect(playlist).not.toHaveProperty('thumbnail');
  });

  it('devuelve una lista vacía si no hay playlists o no hay canal', async () => {
    request.mockResolvedValueOnce({ data: {} });
    await expect(service.getPlaylists('user-1')).resolves.toEqual([]);

    request.mockRejectedValueOnce(youtubeError(404, 'channelNotFound'));
    await expect(service.getPlaylists('user-1')).resolves.toEqual([]);
  });

  it('responde 403 sin llamar a YouTube si el usuario no lo conectó', async () => {
    users.getYoutubeRefreshToken.mockResolvedValue(null);

    await expect(service.getPlaylists('user-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(request).not.toHaveBeenCalled();
  });

  it.each([
    [
      'el permiso venció o se revocó',
      { response: { status: 400, data: { error: 'invalid_grant' } } },
    ],
    ['falta el permiso', youtubeError(403, 'insufficientPermissions')],
  ])('responde 403 si %s', async (_name, error) => {
    request.mockRejectedValue(error);

    await expect(service.getPlaylists('user-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it.each([
    ['se agotó la cuota', youtubeError(403, 'quotaExceeded')],
    ['la API no está habilitada', youtubeError(403, 'accessNotConfigured')],
    ['YouTube falla', { response: { status: 500, data: {} } }],
    ['no hay red', Object.assign(new Error('boom'), { code: 'ENOTFOUND' })],
  ])('responde 503 si %s y no loguea secretos', async (_name, error) => {
    request.mockRejectedValue(error);

    await expect(service.getPlaylists('user-1')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(logged).toHaveBeenCalledTimes(1);
    expect(String(logged.mock.calls[0][0])).not.toMatch(/fake-/);
  });

  it('loguea el motivo que informa YouTube', async () => {
    request.mockRejectedValue(youtubeError(403, 'accessNotConfigured'));

    await expect(service.getPlaylists('user-1')).rejects.toThrow();
    expect(String(logged.mock.calls[0][0])).toContain('accessNotConfigured');
  });

  describe('getPlaylist', () => {
    it('devuelve la playlist pedida por id, aunque sea de otro canal', async () => {
      request.mockResolvedValue({ data: { items: [item('PL1')] } });

      await expect(service.getPlaylist('user-1', 'PL1')).resolves.toEqual({
        id: 'PL1',
        title: 'Playlist PL1',
        thumbnail: 'https://example.test/PL1-medium.jpg',
        videoCount: 41,
        privacy: 'unlisted',
      });
      expect(setCredentials).toHaveBeenCalledWith({
        refresh_token: 'fake-refresh',
      });
      expect(request).toHaveBeenCalledWith({
        url: 'https://www.googleapis.com/youtube/v3/playlists',
        params: { part: 'snippet,contentDetails,status', id: 'PL1' },
      });
    });

    it.each([
      ['no hay resultados', { data: { items: [] } }],
      ['la respuesta no trae items', { data: {} }],
      ['el id no es el exacto', { data: { items: [item('PL2')] } }],
    ])('responde 404 si %s', async (_name, response) => {
      request.mockResolvedValue(response);

      await expect(service.getPlaylist('user-1', 'PL1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it.each([
      [404, 'playlistNotFound'],
      [403, 'playlistForbidden'],
    ])('responde 404 ante un %i %s de YouTube', async (status, reason) => {
      request.mockRejectedValue(youtubeError(status, reason));

      await expect(service.getPlaylist('user-1', 'PL1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('responde 403 sin llamar a YouTube si el usuario no lo conectó', async () => {
      users.getYoutubeRefreshToken.mockResolvedValue(null);

      await expect(service.getPlaylist('user-1', 'PL1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(request).not.toHaveBeenCalled();
    });

    it.each([
      [
        403,
        'el permiso venció',
        { response: { status: 400, data: { error: 'invalid_grant' } } },
        ForbiddenException,
      ],
      [
        503,
        'se agotó la cuota',
        youtubeError(403, 'quotaExceeded'),
        ServiceUnavailableException,
      ],
    ])('responde %i si %s', async (_status, _name, error, expected) => {
      request.mockRejectedValue(error);

      await expect(service.getPlaylist('user-1', 'PL1')).rejects.toBeInstanceOf(
        expected,
      );
    });
  });

  describe('getPlaylistVideos', () => {
    const video = (id: string, privacyStatus = 'public') => ({
      snippet: { title: `Tema ${id}`, resourceId: { videoId: id } },
      status: { privacyStatus },
    });
    const detail = (id: string, duration = 'PT3M', embeddable = true) => ({
      id,
      contentDetails: { duration },
      status: { embeddable },
    });

    // Lo que no se indique con `...Once` es el pedido de los datos de los
    // videos, sin resultados.
    beforeEach(() => {
      request.mockResolvedValue({ data: {} });
    });

    it('suma la duración y excluye los que no se pueden insertar', async () => {
      request
        .mockResolvedValueOnce({
          data: { items: ['v1', 'v2', 'v3', 'v4'].map((id) => video(id)) },
        })
        .mockResolvedValueOnce({
          data: {
            items: [
              detail('v1', 'PT3M45S'),
              detail('v2', 'PT4M', false),
              detail('v3', 'P0D'),
            ],
          },
        });

      await expect(service.getPlaylistVideos('user-1', 'PL1')).resolves.toEqual(
        [
          { id: 'v1', title: 'Tema v1', length: 225 },
          { id: 'v3', title: 'Tema v3' },
          // No vino en la respuesta: se conserva sin duración.
          { id: 'v4', title: 'Tema v4' },
        ],
      );
      expect(request).toHaveBeenNthCalledWith(2, {
        url: 'https://www.googleapis.com/youtube/v3/videos',
        params: { part: 'contentDetails,status', id: 'v1,v2,v3,v4' },
      });
    });

    it('pide los datos de a 50 videos', async () => {
      const ids = Array.from({ length: 120 }, (_, i) => `v${i}`);
      request.mockResolvedValueOnce({
        data: { items: ids.map((id) => video(id)) },
      });

      await service.getPlaylistVideos('user-1', 'PL1');

      const batches = request.mock.calls
        .slice(1)
        .map((call: unknown[]) =>
          (call[0] as { params: { id: string } }).params.id.split(','),
        );
      expect(batches.map((batch: string[]) => batch.length)).toEqual([
        50, 50, 20,
      ]);
      expect(batches.flat()).toEqual(ids);
    });

    it('usa todos los videos sin duración si falla el pedido de sus datos', async () => {
      const warned = vi
        .spyOn(Reflect.get(service, 'logger'), 'warn')
        .mockImplementation(() => undefined);
      const ids = Array.from({ length: 60 }, (_, i) => `v${i}`);
      request
        .mockResolvedValueOnce({ data: { items: ids.map((id) => video(id)) } })
        .mockResolvedValueOnce({
          data: { items: [detail('v0', 'PT3M', false), detail('v1')] },
        })
        .mockRejectedValueOnce(youtubeError(403, 'quotaExceeded'));

      const videos = await service.getPlaylistVideos('user-1', 'PL1');

      expect(videos).toEqual(ids.map((id) => ({ id, title: `Tema ${id}` })));
      expect(warned).toHaveBeenCalledOnce();
      expect(String(warned.mock.calls[0][0])).toContain('quotaExceeded');
      expect(String(warned.mock.calls[0][0])).not.toMatch(/fake-/);
    });

    it('recorre las páginas y devuelve solo los videos que se pueden reproducir', async () => {
      request
        .mockResolvedValueOnce({
          data: {
            items: [
              video('v1'),
              video('v2', 'private'),
              video('v3', 'unlisted'),
            ],
            nextPageToken: 'page-2',
          },
        })
        .mockResolvedValueOnce({
          data: {
            items: [
              video('v4', 'privacyStatusUnspecified'),
              video('v1'),
              video('v5'),
              { snippet: { title: 'Sin id', resourceId: {} } },
            ],
          },
        });

      await expect(service.getPlaylistVideos('user-1', 'PL1')).resolves.toEqual(
        [
          { id: 'v1', title: 'Tema v1' },
          { id: 'v3', title: 'Tema v3' },
          { id: 'v5', title: 'Tema v5' },
        ],
      );
      expect(request).toHaveBeenNthCalledWith(1, {
        url: 'https://www.googleapis.com/youtube/v3/playlistItems',
        params: { part: 'snippet,status', playlistId: 'PL1', maxResults: 50 },
      });
      expect(request).toHaveBeenNthCalledWith(2, {
        url: 'https://www.googleapis.com/youtube/v3/playlistItems',
        params: {
          part: 'snippet,status',
          playlistId: 'PL1',
          maxResults: 50,
          pageToken: 'page-2',
        },
      });
    });

    it('devuelve una lista vacía si la playlist no tiene videos', async () => {
      request.mockResolvedValue({ data: {} });

      await expect(service.getPlaylistVideos('user-1', 'PL1')).resolves.toEqual(
        [],
      );
    });

    it.each([
      [404, 'playlistNotFound'],
      [403, 'playlistItemsNotAccessible'],
    ])('responde 404 ante un %i %s de YouTube', async (status, reason) => {
      request.mockRejectedValue(youtubeError(status, reason));

      await expect(
        service.getPlaylistVideos('user-1', 'PL1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('responde 403 sin llamar a YouTube si el usuario no lo conectó', async () => {
      users.getYoutubeRefreshToken.mockResolvedValue(null);

      await expect(
        service.getPlaylistVideos('user-1', 'PL1'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(request).not.toHaveBeenCalled();
    });

    it('responde 503 si se agotó la cuota', async () => {
      request.mockRejectedValue(youtubeError(403, 'quotaExceeded'));

      await expect(
        service.getPlaylistVideos('user-1', 'PL1'),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
    });
  });
});
