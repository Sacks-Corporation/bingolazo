import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BingoService } from '../../bingo/bingo.service';
import { PlayerGuard } from './player.guard';

const player = {
  id: 'player-1',
  name: 'Tomi',
  cardType: 'digital',
  roomId: 'room-1',
};

function contextFor(request: object): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
  } as ExecutionContext;
}

describe('PlayerGuard', () => {
  let guard: PlayerGuard;
  const jwt = { verifyAsync: vi.fn() };
  const bingo = { findPlayer: vi.fn() };

  beforeEach(async () => {
    vi.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        PlayerGuard,
        { provide: JwtService, useValue: jwt },
        { provide: BingoService, useValue: bingo },
      ],
    }).compile();

    guard = moduleRef.get(PlayerGuard);
  });

  it('deja pasar a un jugador de la sala y lo adjunta a la request', async () => {
    const request: Record<string, unknown> = {
      headers: { authorization: 'Bearer fake-jwt' },
    };
    jwt.verifyAsync.mockResolvedValue({ sub: 'player-1', roomId: 'room-1' });
    bingo.findPlayer.mockResolvedValue(player);

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect(jwt.verifyAsync).toHaveBeenCalledWith('fake-jwt', {
      algorithms: ['HS256'],
      audience: 'player',
    });
    expect(bingo.findPlayer).toHaveBeenCalledWith('room-1', 'player-1');
    expect(request.player).toBe(player);
  });

  it.each([
    ['sin Authorization', {}],
    ['con otro esquema', { authorization: 'Basic abc' }],
    ['sin token', { authorization: 'Bearer' }],
  ])('responde 401 %s', async (_name, headers) => {
    await expect(
      guard.canActivate(contextFor({ headers })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(jwt.verifyAsync).not.toHaveBeenCalled();
  });

  it('responde 401 si el token es inválido, venció o no es de un jugador', async () => {
    jwt.verifyAsync.mockRejectedValue(new Error('jwt audience invalid'));

    await expect(
      guard.canActivate(
        contextFor({ headers: { authorization: 'Bearer fake-jwt' } }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(bingo.findPlayer).not.toHaveBeenCalled();
  });

  it.each([
    ['sub', { roomId: 'room-1' }],
    ['roomId', { sub: 'player-1' }],
  ])('responde 401 si el token no trae %s', async (_name, payload) => {
    jwt.verifyAsync.mockResolvedValue(payload);

    await expect(
      guard.canActivate(
        contextFor({ headers: { authorization: 'Bearer fake-jwt' } }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(bingo.findPlayer).not.toHaveBeenCalled();
  });

  it('responde 401 si la sala venció o el jugador ya no está', async () => {
    jwt.verifyAsync.mockResolvedValue({ sub: 'player-1', roomId: 'room-1' });
    bingo.findPlayer.mockResolvedValue(null);

    await expect(
      guard.canActivate(
        contextFor({ headers: { authorization: 'Bearer fake-jwt' } }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
