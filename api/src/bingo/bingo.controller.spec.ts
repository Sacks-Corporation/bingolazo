import { Test } from '@nestjs/testing';
import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { BingoController } from './bingo.controller';
import { BingoService } from './bingo.service';

describe('BingoController', () => {
  let controller: BingoController;
  const bingo = {
    createRoom: vi.fn(),
    getRoom: vi.fn(),
    getPlayers: vi.fn(),
    startGame: vi.fn(),
  };

  beforeEach(async () => {
    vi.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      controllers: [BingoController],
      providers: [{ provide: BingoService, useValue: bingo }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = moduleRef.get(BingoController);
  });

  it('crea la sala a nombre del usuario de la sesión', async () => {
    const id = new Types.ObjectId();
    const dto = {
      playlistId: 'PL1',
      interval: 5,
      duration: 45,
      size: 4,
    } as const;
    const room = { id: 'room-1', code: 'NIEVE' };
    bingo.createRoom.mockResolvedValue(room);

    await expect(
      controller.createRoom(
        {
          headers: {},
          user: {
            _id: id,
            googleId: 'google-sub-1',
            email: 'ana@example.test',
            name: 'Ana',
          },
        },
        dto,
      ),
    ).resolves.toBe(room);
    expect(bingo.createRoom).toHaveBeenCalledWith(id.toString(), dto);
  });

  it('busca la sala entre las del usuario de la sesión', async () => {
    const id = new Types.ObjectId();
    const room = { code: 'NIEVE' };
    bingo.getRoom.mockResolvedValue(room);

    await expect(
      controller.getRoom(
        {
          headers: {},
          user: {
            _id: id,
            googleId: 'google-sub-1',
            email: 'ana@example.test',
            name: 'Ana',
          },
        },
        'room-1',
      ),
    ).resolves.toBe(room);
    expect(bingo.getRoom).toHaveBeenCalledWith(id.toString(), 'room-1');
  });

  it('lista los jugadores de una sala del usuario de la sesión', async () => {
    const id = new Types.ObjectId();
    const players = [{ id: 'player-1', name: 'Tomi', cardType: 'digital' }];
    bingo.getPlayers.mockResolvedValue(players);

    await expect(
      controller.getPlayers(
        {
          headers: {},
          user: {
            _id: id,
            googleId: 'google-sub-1',
            email: 'ana@example.test',
            name: 'Ana',
          },
        },
        'room-1',
      ),
    ).resolves.toBe(players);
    expect(bingo.getPlayers).toHaveBeenCalledWith(id.toString(), 'room-1');
  });

  it('inicia la partida de una sala del usuario de la sesión', async () => {
    const id = new Types.ObjectId();
    bingo.startGame.mockResolvedValue(undefined);

    await controller.startGame(
      {
        headers: {},
        user: {
          _id: id,
          googleId: 'google-sub-1',
          email: 'ana@example.test',
          name: 'Ana',
        },
      },
      'room-1',
    );
    expect(bingo.startGame).toHaveBeenCalledWith(id.toString(), 'room-1');
  });
});
