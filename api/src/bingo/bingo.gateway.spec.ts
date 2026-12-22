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
  MAX_PLAYBACK_READS,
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
  const bingo = {
    isHostOfRoom: vi.fn(),
    findPlayer: vi.fn(),
    findPlayerInGame: vi.fn(),
    getPlaybackEvent: vi.fn(),
    addCall: vi.fn(),
    cancelCall: vi.fn(),
  };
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

    it('guarda el jugador y su sala si el token es de un jugador', async () => {
      jwt.verifyAsync.mockResolvedValue({ sub: 'player-1', roomId: 'room-1' });
      bingo.findPlayer.mockResolvedValue({ id: 'player-1', roomId: 'room-1' });

      const { error, data } = await connect({ token: 'fake-jwt' });

      expect(error).toBeUndefined();
      expect(data).toEqual({ playerId: 'player-1', roomId: 'room-1' });
      expect(jwt.verifyAsync).toHaveBeenCalledWith('fake-jwt', {
        algorithms: ['HS256'],
        audience: 'player',
      });
      expect(users.findById).not.toHaveBeenCalled();
    });

    it('rechaza al jugador que ya no está en la sala', async () => {
      jwt.verifyAsync.mockImplementation(
        (_token, options?: { audience?: string }) =>
          Promise.resolve(
            options?.audience
              ? { sub: 'player-1', roomId: 'room-1' }
              : { sub: 'player-1' },
          ),
      );
      bingo.findPlayer.mockResolvedValue(null);
      users.findById.mockResolvedValue(null);

      const { error } = await connect({ token: 'fake-jwt' });

      expect(error?.message).toBe(UNAUTHORIZED_ERROR);
    });

    it('guarda el id del usuario si el token es válido', async () => {
      jwt.verifyAsync.mockResolvedValue({ sub: record._id.toString() });
      users.findById.mockResolvedValue(record);

      const { error, data } = await connect({ token: 'fake-jwt' });

      expect(error).toBeUndefined();
      expect(data).toEqual({ userId: record._id.toString() });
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

  describe('handleConnection', () => {
    const client = (data: object) => ({
      data,
      join: vi.fn().mockResolvedValue(undefined),
      emit: vi.fn(),
      disconnect: vi.fn(),
    });

    const playback = (song: number) => ({
      song,
      total: 9,
      phase: 'interval' as const,
      isPaused: true,
    });
    const playerClient = () =>
      client({ playerId: 'player-1', roomId: 'room-1' });
    const connectPlayer = (socket: ReturnType<typeof client>) =>
      gateway.handleConnection(socket as unknown as Socket);
    const notify = (song: number) => {
      const to = vi.fn().mockReturnValue({ emit: vi.fn() });
      gateway.server = { to } as unknown as Server;
      gateway.notifyPlaybackChanged('room-1', playback(song));
    };

    it('suma al jugador al grupo de los jugadores de su sala', async () => {
      const socket = playerClient();
      bingo.getPlaybackEvent.mockResolvedValue(null);

      await connectPlayer(socket);

      expect(socket.join).toHaveBeenCalledWith('players:room-1');
      expect(bingo.getPlaybackEvent).toHaveBeenCalledExactlyOnceWith('room-1');
      expect(socket.emit).not.toHaveBeenCalled();
    });

    it('si la partida ya empezó le avisa y le informa por dónde va', async () => {
      const socket = playerClient();
      bingo.getPlaybackEvent.mockResolvedValue(playback(3));

      await connectPlayer(socket);

      expect(bingo.getPlaybackEvent).toHaveBeenCalledOnce();
      expect(socket.emit.mock.calls).toEqual([
        ['game-started'],
        ['playback-changed', playback(3)],
      ]);
    });

    it('vuelve a leer si el avance cambió mientras leía', async () => {
      const socket = playerClient();
      bingo.getPlaybackEvent
        .mockImplementationOnce(() => {
          notify(4);
          return Promise.resolve(playback(3));
        })
        .mockResolvedValue(playback(4));

      await connectPlayer(socket);

      expect(bingo.getPlaybackEvent).toHaveBeenCalledTimes(2);
      expect(socket.emit.mock.calls).toEqual([
        ['game-started'],
        ['playback-changed', playback(4)],
      ]);
    });

    it('deja de releer si los avisos no paran', async () => {
      const socket = playerClient();
      bingo.getPlaybackEvent.mockImplementation(() => {
        notify(4);
        return Promise.resolve(playback(4));
      });

      await connectPlayer(socket);

      expect(bingo.getPlaybackEvent).toHaveBeenCalledTimes(MAX_PLAYBACK_READS);
      expect(socket.emit).toHaveBeenCalledWith('playback-changed', playback(4));
    });

    it('no suma al anfitrión a ningún grupo', async () => {
      const socket = client({ userId: record._id.toString() });

      await gateway.handleConnection(socket as unknown as Socket);

      expect(socket.join).not.toHaveBeenCalled();
      expect(bingo.getPlaybackEvent).not.toHaveBeenCalled();
    });

    it('si falla la base lo loguea y corta la conexión para que reconecte', async () => {
      const logError = vi
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      const socket = client({ playerId: 'player-1', roomId: 'room-1' });
      bingo.getPlaybackEvent.mockRejectedValue(new Error('mongo caído'));

      await gateway.handleConnection(socket as unknown as Socket);

      expect(logError).toHaveBeenCalledOnce();
      expect(socket.disconnect).toHaveBeenCalled();
      logError.mockRestore();
    });
  });

  describe.each([
    {
      message: 'bingo',
      handle: (socket: Socket) => gateway.handleBingo(socket),
      event: 'bingo-called',
      write: bingo.addCall,
      payload: {
        roomId: 'room-1',
        player: { id: 'player-1', name: 'Tomi', cardType: 'physical' },
      },
    },
    {
      message: 'cancel-bingo',
      handle: (socket: Socket) => gateway.handleCancelBingo(socket),
      event: 'bingo-cancelled',
      write: bingo.cancelCall,
      payload: { roomId: 'room-1', playerId: 'player-1' },
    },
  ])('$message', ({ handle, event, write, payload }) => {
    const player = {
      id: 'player-1',
      name: 'Tomi',
      cardType: 'physical',
      roomId: 'room-1',
      roomCode: 'NIEVE',
      isWinner: false,
      canCallBingo: true,
    };
    let emit: ReturnType<typeof vi.fn>;
    let to: ReturnType<typeof vi.fn>;
    const socket = (data: object) => ({ data }) as unknown as Socket;

    beforeEach(() => {
      emit = vi.fn();
      to = vi.fn().mockReturnValue({ emit });
      gateway.server = { to } as unknown as Server;
      bingo.addCall.mockResolvedValue(true);
    });

    it(`avisa al grupo del anfitrión con ${event}`, async () => {
      bingo.findPlayerInGame.mockResolvedValue(player);

      await expect(
        handle(socket({ playerId: 'player-1', roomId: 'room-1' })),
      ).resolves.toEqual({ ok: true });
      expect(bingo.findPlayerInGame).toHaveBeenCalledWith('room-1', 'player-1');
      expect(to).toHaveBeenCalledWith('room-1');
      expect(emit).toHaveBeenCalledWith(event, payload);
    });

    it('guarda el cambio antes de avisar', async () => {
      bingo.findPlayerInGame.mockResolvedValue(player);

      await handle(socket({ playerId: 'player-1', roomId: 'room-1' }));

      expect(write).toHaveBeenCalledExactlyOnceWith('room-1', 'player-1');
      expect(write.mock.invocationCallOrder[0]).toBeLessThan(
        emit.mock.invocationCallOrder[0],
      );
    });

    it('no avisa ni responde si falla al guardar', async () => {
      bingo.findPlayerInGame.mockResolvedValue(player);
      write.mockRejectedValue(new Error('mongo caído'));

      await expect(
        handle(socket({ playerId: 'player-1', roomId: 'room-1' })),
      ).rejects.toThrow('mongo caído');
      expect(emit).not.toHaveBeenCalled();
    });

    it(`con un ganador ya guardado ${
      event === 'bingo-called' ? 'no avisa' : 'avisa igual'
    }`, async () => {
      bingo.findPlayerInGame.mockResolvedValue({ ...player, isWinner: true });

      await expect(
        handle(socket({ playerId: 'player-1', roomId: 'room-1' })),
      ).resolves.toEqual({ ok: true });
      expect(emit).toHaveBeenCalledTimes(event === 'bingo-called' ? 0 : 1);
    });

    it('responde ok: false si la partida no está en juego o el jugador ya no está', async () => {
      bingo.findPlayerInGame.mockResolvedValue(null);

      await expect(
        handle(socket({ playerId: 'player-1', roomId: 'room-1' })),
      ).resolves.toEqual({ ok: false });
      expect(emit).not.toHaveBeenCalled();
    });

    it('responde ok: false al anfitrión sin consultar la base', async () => {
      await expect(
        handle(socket({ userId: record._id.toString() })),
      ).resolves.toEqual({ ok: false });
      expect(bingo.findPlayerInGame).not.toHaveBeenCalled();
    });

    // La app reintenta si no hay ack, pero no ante un ok: false.
    it('propaga una falla de la base en lugar de responder ok: false', async () => {
      bingo.findPlayerInGame.mockRejectedValue(new Error('mongo caído'));

      await expect(
        handle(socket({ playerId: 'player-1', roomId: 'room-1' })),
      ).rejects.toThrow('mongo caído');
      expect(emit).not.toHaveBeenCalled();
    });
  });

  it('responde ok: false sin avisar si el bingo no quedó pendiente', async () => {
    const to = vi.fn();
    gateway.server = { to } as unknown as Server;
    bingo.findPlayerInGame.mockResolvedValue({
      id: 'player-1',
      roomId: 'room-1',
      canCallBingo: true,
    });
    bingo.addCall.mockResolvedValue(false);

    await expect(
      gateway.handleBingo({
        data: { playerId: 'player-1', roomId: 'room-1' },
      } as unknown as Socket),
    ).resolves.toEqual({ ok: false });
    expect(to).not.toHaveBeenCalled();
  });

  it('rechaza el bingo sin guardarlo ni avisar si es demasiado pronto', async () => {
    const to = vi.fn();
    gateway.server = { to } as unknown as Server;
    bingo.findPlayerInGame.mockResolvedValue({
      id: 'player-1',
      roomId: 'room-1',
      isWinner: false,
      canCallBingo: false,
    });

    await expect(
      gateway.handleBingo({
        data: { playerId: 'player-1', roomId: 'room-1' },
      } as unknown as Socket),
    ).resolves.toEqual({ ok: false, reason: 'too-early' });
    expect(bingo.addCall).not.toHaveBeenCalled();
    expect(to).not.toHaveBeenCalled();
  });

  describe('notifyGameStarted', () => {
    it('avisa solo a los jugadores de la sala', () => {
      const emit = vi.fn();
      const to = vi.fn().mockReturnValue({ emit });
      gateway.server = { to } as unknown as Server;

      gateway.notifyGameStarted('room-1');

      expect(to).toHaveBeenCalledWith('players:room-1');
      expect(emit).toHaveBeenCalledWith('game-started');
    });
  });

  describe('notifyPlaybackChanged', () => {
    it('avisa solo a los jugadores de la sala', () => {
      const emit = vi.fn();
      const to = vi.fn().mockReturnValue({ emit });
      gateway.server = { to } as unknown as Server;
      const event = {
        song: 2,
        total: 9,
        phase: 'playing' as const,
        isPaused: false,
      };

      gateway.notifyPlaybackChanged('room-1', event);

      expect(to).toHaveBeenCalledWith('players:room-1');
      expect(emit).toHaveBeenCalledWith('playback-changed', event);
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
