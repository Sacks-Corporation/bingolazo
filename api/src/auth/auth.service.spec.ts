import { NotFoundException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BingoGateway } from '../bingo/bingo.gateway';
import { BingoService } from '../bingo/bingo.service';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';
import { GoogleAuthService } from './google-auth.service';

const record = {
  _id: new Types.ObjectId(),
  googleId: 'google-sub-1',
  email: 'ana@example.test',
  name: 'Ana',
  picture: 'https://example.test/ana.png',
};

describe('AuthService', () => {
  let service: AuthService;
  const googleAuth = { exchangeCode: vi.fn() };
  const users = { upsertFromGoogle: vi.fn() };
  const jwt = { signAsync: vi.fn() };
  const bingo = { addPlayer: vi.fn() };
  const gateway = { notifyPlayerJoined: vi.fn() };

  beforeEach(async () => {
    vi.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: GoogleAuthService, useValue: googleAuth },
        { provide: UsersService, useValue: users },
        { provide: JwtService, useValue: jwt },
        { provide: BingoService, useValue: bingo },
        { provide: BingoGateway, useValue: gateway },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
  });

  it('crea o actualiza el usuario y devuelve el token y el usuario público', async () => {
    const profile = {
      googleId: record.googleId,
      email: record.email,
      name: record.name,
    };
    googleAuth.exchangeCode.mockResolvedValue({
      profile,
      youtubeRefreshToken: 'fake-refresh',
    });
    users.upsertFromGoogle.mockResolvedValue(record);
    jwt.signAsync.mockResolvedValue('fake-jwt');

    const result = await service.loginWithGoogle('fake-code');

    expect(googleAuth.exchangeCode).toHaveBeenCalledWith('fake-code');
    expect(users.upsertFromGoogle).toHaveBeenCalledWith(
      profile,
      'fake-refresh',
    );
    expect(jwt.signAsync).toHaveBeenCalledWith({ sub: record._id.toString() });
    expect(result).toEqual({
      token: 'fake-jwt',
      user: {
        id: record._id.toString(),
        name: 'Ana',
        email: 'ana@example.test',
        picture: 'https://example.test/ana.png',
      },
    });
  });

  it('no expone googleId, _id ni __v', async () => {
    googleAuth.exchangeCode.mockResolvedValue({ profile: {} });
    users.upsertFromGoogle.mockResolvedValue({ ...record, __v: 0 });
    jwt.signAsync.mockResolvedValue('fake-jwt');

    const { user } = await service.loginWithGoogle('fake-code');

    expect(Object.keys(user).sort()).toEqual([
      'email',
      'id',
      'name',
      'picture',
    ]);
  });

  it('omite picture si el usuario no tiene foto', async () => {
    googleAuth.exchangeCode.mockResolvedValue({ profile: {} });
    users.upsertFromGoogle.mockResolvedValue({ ...record, picture: undefined });
    jwt.signAsync.mockResolvedValue('fake-jwt');

    const { user } = await service.loginWithGoogle('fake-code');

    expect(user).not.toHaveProperty('picture');
  });

  it('propaga el error de Google sin crear usuario ni token', async () => {
    const error = new Error('google caído');
    googleAuth.exchangeCode.mockRejectedValue(error);

    await expect(service.loginWithGoogle('fake-code')).rejects.toBe(error);
    expect(users.upsertFromGoogle).not.toHaveBeenCalled();
    expect(jwt.signAsync).not.toHaveBeenCalled();
  });

  describe('registerPlayer', () => {
    const registration = {
      code: 'NIEVE',
      name: 'Tomi',
      cardType: 'digital',
    } as const;

    it('suma al jugador a la sala y le da un token, sin crear un usuario', async () => {
      const player = {
        id: 'player-1',
        name: 'Tomi',
        cardType: 'digital',
        roomCode: 'NIEVE',
      };
      bingo.addPlayer.mockResolvedValue({ ...player, roomId: 'room-1' });
      jwt.signAsync.mockResolvedValue('fake-jwt');

      await expect(service.registerPlayer(registration)).resolves.toEqual({
        token: 'fake-jwt',
        player,
      });
      expect(bingo.addPlayer).toHaveBeenCalledWith('NIEVE', {
        name: 'Tomi',
        cardType: 'digital',
      });
      expect(jwt.signAsync).toHaveBeenCalledWith(
        { sub: 'player-1', roomId: 'room-1' },
        { audience: 'player', expiresIn: 24 * 60 * 60 },
      );
      expect(users.upsertFromGoogle).not.toHaveBeenCalled();
    });

    it('propaga el error sin dar un token si la sala no existe', async () => {
      const error = new NotFoundException();
      bingo.addPlayer.mockRejectedValue(error);

      await expect(service.registerPlayer(registration)).rejects.toBe(error);
      expect(jwt.signAsync).not.toHaveBeenCalled();
      expect(gateway.notifyPlayerJoined).not.toHaveBeenCalled();
    });

    it('avisa a la sala después de guardar al jugador y antes de firmar el token', async () => {
      const session = {
        id: 'player-1',
        name: 'Tomi',
        cardType: 'digital',
        roomCode: 'NIEVE',
        roomId: 'room-1',
      };
      bingo.addPlayer.mockResolvedValue(session);
      jwt.signAsync.mockResolvedValue('fake-jwt');

      await service.registerPlayer(registration);

      expect(gateway.notifyPlayerJoined).toHaveBeenCalledExactlyOnceWith(
        session,
      );
      expect(
        gateway.notifyPlayerJoined.mock.invocationCallOrder[0],
      ).toBeGreaterThan(bingo.addPlayer.mock.invocationCallOrder[0]);
      expect(
        gateway.notifyPlayerJoined.mock.invocationCallOrder[0],
      ).toBeLessThan(jwt.signAsync.mock.invocationCallOrder[0]);
    });
  });
});
