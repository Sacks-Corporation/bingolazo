import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import type { Server, Socket } from 'socket.io';
import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UsersService } from '../users/users.service';
import {
  BingoGateway,
  INTERNAL_ERROR,
  UNAUTHORIZED_ERROR,
} from './bingo.gateway';
import { BingoService } from './bingo.service';

const record = {
  _id: new Types.ObjectId(),
  googleId: 'google-sub-1',
  email: 'ana@example.test',
  name: 'Ana',
};

describe('BingoGateway', () => {
  let gateway: BingoGateway;
  const bingo = { isHostOfRoom: vi.fn() };
  const jwt = { verifyAsync: vi.fn() };
  const users = { findById: vi.fn() };

  beforeEach(async () => {
    vi.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        BingoGateway,
        { provide: BingoService, useValue: bingo },
        { provide: JwtService, useValue: jwt },
        { provide: UsersService, useValue: users },
      ],
    }).compile();

    gateway = moduleRef.get(BingoGateway);
  });

  describe('middleware de conexión', () => {
    // Registra el middleware y lo ejecuta con un handshake simulado.
    function connect(auth: unknown) {
      const use = vi.fn();
      gateway.afterInit({ use } as unknown as Server);
      const middleware = use.mock.calls[0][0] as (
        socket: unknown,
        next: (error?: Error) => void,
      ) => void;
      const socket = {
        handshake: { auth },
        data: {} as Record<string, unknown>,
      };

      return new Promise<{ error?: Error; data: Record<string, unknown> }>(
        (resolve) =>
          middleware(socket, (error) => resolve({ error, data: socket.data })),
      );
    }

    it('guarda el id del usuario si el token es válido', async () => {
      jwt.verifyAsync.mockResolvedValue({ sub: record._id.toString() });
      users.findById.mockResolvedValue(record);

      const { error, data } = await connect({ token: 'fake-jwt' });

      expect(error).toBeUndefined();
      expect(data.userId).toBe(record._id.toString());
    });

    it.each([
      ['sin token', {}],
      ['con un token que no es texto', { token: 5 }],
      ['con un token vacío', { token: '' }],
    ])('rechaza la conexión %s', async (_name, auth) => {
      const { error, data } = await connect(auth);

      expect(error?.message).toBe(UNAUTHORIZED_ERROR);
      expect(data.userId).toBeUndefined();
      expect(jwt.verifyAsync).not.toHaveBeenCalled();
    });

    it('rechaza un token inválido', async () => {
      jwt.verifyAsync.mockRejectedValue(new Error('jwt malformed'));

      const { error } = await connect({ token: 'fake-jwt' });

      expect(error?.message).toBe(UNAUTHORIZED_ERROR);
    });

    it('rechaza si el usuario ya no existe', async () => {
      jwt.verifyAsync.mockResolvedValue({ sub: record._id.toString() });
      users.findById.mockResolvedValue(null);

      const { error } = await connect({ token: 'fake-jwt' });

      expect(error?.message).toBe(UNAUTHORIZED_ERROR);
    });

    it('si falla la base la loguea y responde un error genérico', async () => {
      const logError = vi
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      jwt.verifyAsync.mockResolvedValue({ sub: record._id.toString() });
      users.findById.mockRejectedValue(new Error('mongo: credenciales'));

      const { error } = await connect({ token: 'fake-jwt' });

      expect(error?.message).toBe(INTERNAL_ERROR);
      expect(logError).toHaveBeenCalledOnce();
      logError.mockRestore();
    });
  });

  describe('join-room', () => {
    const roomId = new Types.ObjectId().toString();
    const client = (userId: unknown = record._id.toString()) => ({
      data: { userId },
      join: vi.fn().mockResolvedValue(undefined),
    });

    it('suma al anfitrión al grupo de su sala', async () => {
      const socket = client();
      bingo.isHostOfRoom.mockResolvedValue(true);

      await expect(
        gateway.handleJoinRoom(socket as unknown as Socket, roomId),
      ).resolves.toEqual({ ok: true });
      expect(bingo.isHostOfRoom).toHaveBeenCalledWith(
        record._id.toString(),
        roomId,
      );
      expect(socket.join).toHaveBeenCalledWith(roomId);
    });

    it('responde ok: false, sin sumarlo, si la sala no es suya', async () => {
      const socket = client();
      bingo.isHostOfRoom.mockResolvedValue(false);

      await expect(
        gateway.handleJoinRoom(socket as unknown as Socket, roomId),
      ).resolves.toEqual({ ok: false });
      expect(socket.join).not.toHaveBeenCalled();
    });

    it.each([[undefined], [null], [5], [{ id: 'x' }], [['x']]])(
      'tolera el cuerpo %j sin consultar la base',
      async (body) => {
        const socket = client();

        await expect(
          gateway.handleJoinRoom(socket as unknown as Socket, body),
        ).resolves.toEqual({ ok: false });
        expect(bingo.isHostOfRoom).not.toHaveBeenCalled();
        expect(socket.join).not.toHaveBeenCalled();
      },
    );

    // La web reintenta si no hay ack, pero no ante un ok: false.
    it('propaga una falla de la base en lugar de responder ok: false', async () => {
      const socket = client();
      bingo.isHostOfRoom.mockRejectedValue(new Error('mongo caído'));

      await expect(
        gateway.handleJoinRoom(socket as unknown as Socket, roomId),
      ).rejects.toThrow('mongo caído');
      expect(socket.join).not.toHaveBeenCalled();
    });

    it('responde ok: false si el socket no tiene usuario', async () => {
      const socket = client(null);

      await expect(
        gateway.handleJoinRoom(socket as unknown as Socket, roomId),
      ).resolves.toEqual({ ok: false });
      expect(bingo.isHostOfRoom).not.toHaveBeenCalled();
    });
  });

  describe('notifyPlayerJoined', () => {
    it('emite al grupo de la sala solo lo que se muestra del jugador', () => {
      const emit = vi.fn();
      const to = vi.fn().mockReturnValue({ emit });
      gateway.server = { to } as unknown as Server;

      gateway.notifyPlayerJoined({
        id: 'player-1',
        name: 'Tomi',
        cardType: 'digital',
        roomId: 'room-1',
        roomCode: 'NIEVE',
      });

      expect(to).toHaveBeenCalledWith('room-1');
      expect(emit).toHaveBeenCalledWith('player-joined', {
        roomId: 'room-1',
        player: { id: 'player-1', name: 'Tomi', cardType: 'digital' },
      });
    });
  });
});
