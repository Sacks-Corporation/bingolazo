import { Test } from '@nestjs/testing';
import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { YoutubeController } from './youtube.controller';
import { YoutubeService } from './youtube.service';

describe('YoutubeController', () => {
  let controller: YoutubeController;
  const youtube = { getPlaylists: vi.fn(), getPlaylist: vi.fn() };
  const id = new Types.ObjectId();
  const request = {
    headers: {},
    user: {
      _id: id,
      googleId: 'google-sub-1',
      email: 'ana@example.test',
      name: 'Ana',
    },
  };

  beforeEach(async () => {
    vi.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      controllers: [YoutubeController],
      providers: [{ provide: YoutubeService, useValue: youtube }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = moduleRef.get(YoutubeController);
  });

  it('pide las playlists del usuario de la sesión', async () => {
    const playlists = [{ id: 'PL1' }];
    youtube.getPlaylists.mockResolvedValue(playlists);

    await expect(controller.playlists(request)).resolves.toBe(playlists);
    expect(youtube.getPlaylists).toHaveBeenCalledWith(id.toString());
  });

  it('pide una playlist por su id con el usuario de la sesión', async () => {
    const playlist = { id: 'PL1' };
    youtube.getPlaylist.mockResolvedValue(playlist);

    await expect(controller.playlist(request, { id: 'PL1' })).resolves.toBe(
      playlist,
    );
    expect(youtube.getPlaylist).toHaveBeenCalledWith(id.toString(), 'PL1');
  });
});
