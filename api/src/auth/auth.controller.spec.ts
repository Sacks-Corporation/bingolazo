import { Test } from '@nestjs/testing';
import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { PlayerGuard } from './guards/player.guard';

describe('AuthController', () => {
  let controller: AuthController;
  const auth = { loginWithGoogle: vi.fn(), registerPlayer: vi.fn() };

  beforeEach(async () => {
    vi.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: auth }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(PlayerGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = moduleRef.get(AuthController);
  });

  it('google delega el código en AuthService', async () => {
    const result = { token: 'fake-jwt', user: { id: '1' } };
    auth.loginWithGoogle.mockResolvedValue(result);

    await expect(controller.google({ code: 'fake-code' })).resolves.toBe(
      result,
    );
    expect(auth.loginWithGoogle).toHaveBeenCalledWith('fake-code');
  });

  it('registra al jugador y devuelve su token', async () => {
    const dto = { code: 'NIEVE', name: 'Tomi', cardType: 'digital' } as const;
    const result = { token: 'fake-jwt', player: { id: 'player-1' } };
    auth.registerPlayer.mockResolvedValue(result);

    await expect(controller.registerPlayer(dto)).resolves.toBe(result);
    expect(auth.registerPlayer).toHaveBeenCalledWith(dto);
  });

  it('mePlayer devuelve al jugador sin el id de la sala', () => {
    const player = {
      id: 'player-1',
      name: 'Tomi',
      cardType: 'digital',
      roomCode: 'NIEVE',
    } as const;

    expect(
      controller.mePlayer({
        headers: {},
        player: { ...player, roomId: 'room-1' },
      }),
    ).toEqual(player);
  });

  it('me devuelve solo los campos públicos del usuario', () => {
    const id = new Types.ObjectId();

    const result = controller.me({
      headers: {},
      user: {
        _id: id,
        googleId: 'google-sub-1',
        email: 'ana@example.test',
        name: 'Ana',
      },
    });

    expect(result).toEqual({
      id: id.toString(),
      name: 'Ana',
      email: 'ana@example.test',
    });
  });
});
