import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { YoutubeService } from '../youtube/youtube.service';
import {
  BingoService,
  MAX_CODE_ATTEMPTS,
  WORD_ONLY_ATTEMPTS,
} from './bingo.service';
import type { CreateRoomDto } from './dto/create-room.dto';
import { ROOM_WORDS } from './room-code';
import { Room } from './schemas/room.schema';

const hostId = new Types.ObjectId().toString();
const dto: CreateRoomDto = {
  playlistId: 'PL1',
  interval: 5,
  duration: 45,
  size: 4,
};

function playlist(overrides: Record<string, unknown> = {}) {
  return {
    id: 'PL1',
    title: 'Navidad',
    videoCount: 41,
    privacy: 'unlisted',
    ...overrides,
  };
}

describe('BingoService', () => {
  let service: BingoService;
  const youtube = { getPlaylist: vi.fn() };
  const roomModel = {
    create: vi.fn(),
    findOne: vi.fn(),
    findOneAndUpdate: vi.fn(),
  };

  const savedCodes = () =>
    roomModel.create.mock.calls.map(([room]) => room.code as string);

  beforeEach(async () => {
    vi.resetAllMocks();
    youtube.getPlaylist.mockResolvedValue(playlist());
    roomModel.create.mockImplementation((room: object) =>
      Promise.resolve({ _id: new Types.ObjectId(), __v: 0, ...room }),
    );

    const moduleRef = await Test.createTestingModule({
      providers: [
        BingoService,
        { provide: YoutubeService, useValue: youtube },
        { provide: getModelToken(Room.name), useValue: roomModel },
      ],
    }).compile();

    service = moduleRef.get(BingoService);
  });

  it('guarda la sala con la partida en espera y devuelve solo lo público', async () => {
    const result = await service.createRoom(hostId, dto);

    const [saved] = roomModel.create.mock.calls[0];
    const game = { status: 'waiting', ...dto };
    expect(youtube.getPlaylist).toHaveBeenCalledWith(hostId, 'PL1');
    expect(saved.hostId.toString()).toBe(hostId);
    expect(saved.game).toEqual({
      ...game,
      playlistTitle: 'Navidad',
      videoCount: 41,
    });
    expect(ROOM_WORDS).toContain(saved.code);
    expect(result).toEqual({ id: expect.any(String), code: saved.code, game });
  });

  it('responde 422 si la playlist es privada', async () => {
    youtube.getPlaylist.mockResolvedValue(playlist({ privacy: 'private' }));

    await expect(service.createRoom(hostId, dto)).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
    expect(roomModel.create).not.toHaveBeenCalled();
  });

  it.each([
    [3, 9],
    [4, 16],
    [5, 25],
  ] as const)(
    'un cartón de tamaño %i necesita al menos %i videos',
    async (size, required) => {
      youtube.getPlaylist.mockResolvedValue(
        playlist({ videoCount: required - 1 }),
      );
      await expect(
        service.createRoom(hostId, { ...dto, size }),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
      expect(roomModel.create).not.toHaveBeenCalled();

      youtube.getPlaylist.mockResolvedValue(playlist({ videoCount: required }));
      await expect(
        service.createRoom(hostId, { ...dto, size }),
      ).resolves.toMatchObject({ game: { size } });
    },
  );

  it.each([
    ['la playlist no existe', new NotFoundException()],
    ['YouTube no está conectado', new ForbiddenException()],
  ])('propaga el error si %s', async (_name, error) => {
    youtube.getPlaylist.mockRejectedValue(error);

    await expect(service.createRoom(hostId, dto)).rejects.toBe(error);
    expect(roomModel.create).not.toHaveBeenCalled();
  });

  it('prueba otro código si el primero está en uso', async () => {
    roomModel.create.mockRejectedValueOnce({ code: 11000 });

    const result = await service.createRoom(hostId, dto);

    expect(roomModel.create).toHaveBeenCalledTimes(2);
    expect(result.code).toBe(savedCodes()[1]);
  });

  it('agrega un número si las palabras están en uso y al final responde 503', async () => {
    roomModel.create.mockRejectedValue({ code: 11000 });

    await expect(service.createRoom(hostId, dto)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    const codes = savedCodes();
    expect(codes).toHaveLength(MAX_CODE_ATTEMPTS);
    expect(
      codes.slice(0, WORD_ONLY_ATTEMPTS).every((code) => !/\d/.test(code)),
    ).toBe(true);
    expect(
      codes.slice(WORD_ONLY_ATTEMPTS).every((code) => /\d{2}$/.test(code)),
    ).toBe(true);
  });

  it('no reintenta ante otros errores de la base', async () => {
    const error = new Error('falla de red');
    roomModel.create.mockRejectedValue(error);

    await expect(service.createRoom(hostId, dto)).rejects.toBe(error);
    expect(roomModel.create).toHaveBeenCalledTimes(1);
  });

  describe('getRoom', () => {
    const roomId = new Types.ObjectId();
    const findRoom = (room: object | null) =>
      roomModel.findOne.mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve(room) }),
      });

    it('devuelve solo lo que muestra la sala de espera', async () => {
      findRoom({
        _id: roomId,
        code: 'NIEVE',
        hostId: new Types.ObjectId(hostId),
        game: {
          status: 'waiting',
          ...dto,
          playlistTitle: 'Navidad',
          videoCount: 41,
        },
      });

      await expect(service.getRoom(hostId, roomId.toString())).resolves.toEqual(
        {
          code: 'NIEVE',
          playlistTitle: 'Navidad',
          videoCount: 41,
          duration: 45,
        },
      );
      expect(roomModel.findOne).toHaveBeenCalledWith({
        _id: roomId,
        hostId: new Types.ObjectId(hostId),
      });
    });

    it('responde 404 si no existe, venció o es de otra persona', async () => {
      findRoom(null);

      await expect(
        service.getRoom(hostId, roomId.toString()),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it.each(['setup', 'doce-letras!', ''])(
      'responde 404 sin consultar la base si el id es %j',
      async (id) => {
        await expect(service.getRoom(hostId, id)).rejects.toBeInstanceOf(
          NotFoundException,
        );
        expect(roomModel.findOne).not.toHaveBeenCalled();
      },
    );
  });

  describe('getPlayers', () => {
    const roomId = new Types.ObjectId();
    const findRoom = (room: object | null) =>
      roomModel.findOne.mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve(room) }),
      });

    it('devuelve a los jugadores en orden de llegada, sin datos de más', async () => {
      const first = new Types.ObjectId();
      const second = new Types.ObjectId();
      findRoom({
        _id: roomId,
        code: 'NIEVE',
        players: [
          { _id: first, name: 'Tomi', cardType: 'digital', extra: 1 },
          { _id: second, name: 'Lucía', cardType: 'physical' },
        ],
      });

      await expect(
        service.getPlayers(hostId, roomId.toString()),
      ).resolves.toEqual([
        { id: first.toString(), name: 'Tomi', cardType: 'digital' },
        { id: second.toString(), name: 'Lucía', cardType: 'physical' },
      ]);
      expect(roomModel.findOne).toHaveBeenCalledWith({
        _id: roomId,
        hostId: new Types.ObjectId(hostId),
      });
    });

    it('devuelve una lista vacía si todavía no entró nadie', async () => {
      findRoom({ _id: roomId, players: [] });

      await expect(
        service.getPlayers(hostId, roomId.toString()),
      ).resolves.toEqual([]);
    });

    it('responde 404 si no existe, venció o es de otra persona', async () => {
      findRoom(null);

      await expect(
        service.getPlayers(hostId, roomId.toString()),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('responde 404 sin consultar la base si el id no es válido', async () => {
      await expect(service.getPlayers(hostId, 'setup')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(roomModel.findOne).not.toHaveBeenCalled();
    });
  });

  describe('isHostOfRoom', () => {
    const roomId = new Types.ObjectId();
    const findRoom = (room: object | null) =>
      roomModel.findOne.mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve(room) }),
      });

    it('es true si la sala es del anfitrión', async () => {
      findRoom({ _id: roomId });

      await expect(
        service.isHostOfRoom(hostId, roomId.toString()),
      ).resolves.toBe(true);
    });

    it('es false, sin lanzar, si la sala no existe o es ajena', async () => {
      findRoom(null);

      await expect(
        service.isHostOfRoom(hostId, roomId.toString()),
      ).resolves.toBe(false);
    });

    it('es false sin consultar la base si el id no es válido', async () => {
      await expect(service.isHostOfRoom(hostId, 'setup')).resolves.toBe(false);
      expect(roomModel.findOne).not.toHaveBeenCalled();
    });

    it('propaga el error de la base', async () => {
      const error = new Error('base caída');
      roomModel.findOne.mockReturnValue({
        lean: () => ({ exec: () => Promise.reject(error) }),
      });

      await expect(
        service.isHostOfRoom(hostId, roomId.toString()),
      ).rejects.toBe(error);
    });
  });

  describe('startGame', () => {
    const roomId = new Types.ObjectId();
    const updateRoom = (room: object | null) =>
      roomModel.findOneAndUpdate.mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve(room) }),
      });
    const findRoom = (room: object | null) =>
      roomModel.findOne.mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve(room) }),
      });

    it('pasa a playing solo si es del anfitrión, está en espera y hay jugadores', async () => {
      updateRoom({ _id: roomId });

      await service.startGame(hostId, roomId.toString());

      const [filter, update] = roomModel.findOneAndUpdate.mock.calls[0];
      expect(filter).toEqual({
        _id: roomId,
        hostId: new Types.ObjectId(hostId),
        'game.status': 'waiting',
        'players.0': { $exists: true },
      });
      expect(update).toEqual({ $set: { 'game.status': 'playing' } });
      expect(roomModel.findOne).not.toHaveBeenCalled();
    });

    it('no falla si la partida ya estaba en juego', async () => {
      updateRoom(null);
      findRoom({ _id: roomId, game: { status: 'playing' } });

      await expect(
        service.startGame(hostId, roomId.toString()),
      ).resolves.toBeUndefined();
    });

    it.each([
      ['no hay jugadores', 'waiting', 'Todavía no entró ningún jugador.'],
      ['la partida ya terminó', 'finished', 'La partida ya terminó.'],
    ])('responde 409 si %s', async (_name, status, message) => {
      updateRoom(null);
      findRoom({ _id: roomId, game: { status } });

      await expect(
        service.startGame(hostId, roomId.toString()),
      ).rejects.toThrow(new ConflictException(message));
    });

    it('responde 404 si no existe, venció o es de otra persona', async () => {
      updateRoom(null);
      findRoom(null);

      await expect(
        service.startGame(hostId, roomId.toString()),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('responde 404 sin consultar la base si el id no es válido', async () => {
      await expect(service.startGame(hostId, 'setup')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(roomModel.findOneAndUpdate).not.toHaveBeenCalled();
    });
  });

  describe('addPlayer', () => {
    const roomId = new Types.ObjectId();
    const updateRoom = (room: object | null) =>
      roomModel.findOneAndUpdate.mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve(room) }),
      });

    it('suma al jugador a la sala que tiene el código', async () => {
      updateRoom({ _id: roomId });

      const result = await service.addPlayer('NIEVE', {
        name: 'Tomi',
        cardType: 'digital',
      });

      const [filter, update] = roomModel.findOneAndUpdate.mock.calls[0];
      const { _id, ...saved } = update.$push.players;
      expect(filter).toEqual({ code: 'NIEVE' });
      expect(saved).toEqual({ name: 'Tomi', cardType: 'digital' });
      expect(result).toEqual({
        id: _id.toString(),
        name: 'Tomi',
        cardType: 'digital',
        roomId: roomId.toString(),
        roomCode: 'NIEVE',
      });
    });

    it('responde 404 si no hay una sala con ese código', async () => {
      updateRoom(null);

      await expect(
        service.addPlayer('NIEVE', { name: 'Tomi', cardType: 'digital' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('findPlayer', () => {
    const roomId = new Types.ObjectId();
    const playerId = new Types.ObjectId();
    const findRoom = (room: object | null) =>
      roomModel.findOne.mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve(room) }),
      });

    it('devuelve al jugador con el id de su sala', async () => {
      findRoom({
        _id: roomId,
        code: 'NIEVE',
        players: [{ _id: playerId, name: 'Tomi', cardType: 'digital' }],
      });

      await expect(
        service.findPlayer(roomId.toString(), playerId.toString()),
      ).resolves.toEqual({
        id: playerId.toString(),
        name: 'Tomi',
        cardType: 'digital',
        roomId: roomId.toString(),
        roomCode: 'NIEVE',
      });
      expect(roomModel.findOne).toHaveBeenCalledWith(
        { _id: roomId, 'players._id': playerId },
        { code: 1, 'players.$': 1 },
      );
    });

    it('devuelve null si la sala venció o el jugador no está en ella', async () => {
      findRoom(null);

      await expect(
        service.findPlayer(roomId.toString(), playerId.toString()),
      ).resolves.toBeNull();
    });

    it.each([
      ['la sala', 'no-es-un-id', playerId.toString()],
      ['el jugador', roomId.toString(), 'no-es-un-id'],
    ])(
      'devuelve null sin consultar la base si el id de %s no es válido',
      async (_name, room, player) => {
        await expect(service.findPlayer(room, player)).resolves.toBeNull();
        expect(roomModel.findOne).not.toHaveBeenCalled();
      },
    );
  });
});
