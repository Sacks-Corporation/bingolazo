import { Test } from '@nestjs/testing';
import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { YoutubeController } from './youtube.controller';
import { YoutubeService } from './youtube.service';

describe('YoutubeController', () => {
  let controller: YoutubeController;
  const youtube = { getPlaylists: vi.fn() };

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
    const id = new Types.ObjectId();
    const playlists = [{ id: 'PL1' }];
    youtube.getPlaylists.mockResolvedValue(playlists);

    await expect(
      controller.playlists({
        headers: {},
        user: {
          _id: id,
          googleId: 'google-sub-1',
          email: 'ana@example.test',
          name: 'Ana',
        },
      }),
    ).resolves.toBe(playlists);
    expect(youtube.getPlaylists).toHaveBeenCalledWith(id.toString());
  });
});
