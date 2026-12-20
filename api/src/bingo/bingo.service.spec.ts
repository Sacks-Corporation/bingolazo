import {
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
  const roomModel = { create: vi.fn() };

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
    expect(saved.game).toEqual(game);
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
});
