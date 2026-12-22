import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { Types } from 'mongoose';
import { assert, beforeEach, describe, expect, it, vi } from 'vitest';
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
  const youtube = { getPlaylist: vi.fn(), getPlaylistVideos: vi.fn() };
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
    const players = [
      { _id: new Types.ObjectId(), name: 'Tomi', cardType: 'digital' },
      { _id: new Types.ObjectId(), name: 'Juli', cardType: 'physical' },
    ];
    const videos = Array.from({ length: 20 }, (_, i) => ({
      id: `video-${i}`,
      title: `Tema ${i}`,
    }));
    const room = (status: string, overrides: object = {}) => ({
      _id: roomId,
      game: { status, playlistId: 'PL1', size: 3 },
      players,
      ...overrides,
    });
    const query = (result: object | null) => ({
      lean: () => ({ exec: () => Promise.resolve(result) }),
    });
    const findRoom = (...rooms: (object | null)[]) => {
      for (const result of rooms) {
        roomModel.findOne.mockReturnValueOnce(query(result));
      }
    };

    beforeEach(() => {
      youtube.getPlaylistVideos.mockResolvedValue(videos);
      roomModel.findOneAndUpdate.mockReturnValue(query({ _id: roomId }));
    });

    it('guarda las canciones y un cartón distinto para cada jugador', async () => {
      findRoom(room('waiting'));

      await service.startGame(hostId, roomId.toString());

      expect(roomModel.findOne).toHaveBeenCalledWith({
        _id: roomId,
        hostId: new Types.ObjectId(hostId),
      });
      expect(youtube.getPlaylistVideos).toHaveBeenCalledWith(hostId, 'PL1');
      const [filter, update] = roomModel.findOneAndUpdate.mock.calls[0];
      expect(filter).toEqual({ _id: roomId, 'game.status': 'waiting' });
      const set = update.$set;
      expect(set['game.status']).toBe('playing');
      expect(set['game.songs']).toHaveLength(videos.length);
      expect(set['game.songs']).toEqual(
        expect.arrayContaining(
          videos.map(({ id, title }) => ({
            videoId: id,
            title,
            start: 0,
          })),
        ),
      );
      expect(set['game.playback']).toEqual({
        current: 0,
        phase: 'playing',
        isPaused: false,
        elapsed: 0,
        played: [],
      });
      const cards = set['game.cards'] as {
        playerId: Types.ObjectId;
        songs: number[];
      }[];
      expect(cards.map(({ playerId }) => playerId)).toEqual(
        players.map(({ _id }) => _id),
      );
      // 9 canciones por cartón y, con 20 en la playlist, ninguna repetida.
      expect(cards.every(({ songs }) => songs.length === 9)).toBe(true);
      expect(new Set(cards.flatMap(({ songs }) => songs)).size).toBe(18);
    });

    it('mezcla las canciones y elige desde dónde suena cada una', async () => {
      findRoom(
        room('waiting', {
          game: { status: 'waiting', playlistId: 'PL1', size: 3, duration: 30 },
        }),
      );
      youtube.getPlaylistVideos.mockResolvedValue(
        videos.map((video) => ({ ...video, length: 200 })),
      );
      const random = vi.spyOn(Math, 'random').mockReturnValue(0);

      await service.startGame(hostId, roomId.toString());
      random.mockRestore();

      const songs = roomModel.findOneAndUpdate.mock.calls[0][1].$set[
        'game.songs'
      ] as { videoId: string; start: number }[];
      // Con `random` en 0, cada paso de la mezcla cambia con el primero.
      expect(songs.map(({ videoId }) => videoId)).toEqual(
        [...videos.slice(1), videos[0]].map(({ id }) => id),
      );
      expect(songs.every(({ start }) => start === 50)).toBe(true);
    });

    it('deja los cartones apuntando a las canciones correctas', async () => {
      findRoom(room('waiting'));
      await service.startGame(hostId, roomId.toString());
      const set = roomModel.findOneAndUpdate.mock.calls[0][1].$set;
      const songs = set['game.songs'] as { videoId: string; title: string }[];
      const [saved] = set['game.cards'] as { songs: number[] }[];
      findRoom({
        _id: roomId,
        game: {
          status: 'playing',
          size: 3,
          songs,
          cards: set['game.cards'],
        },
      });

      const card = await service.getCard({
        id: players[0]._id.toString(),
        name: 'Tomi',
        cardType: 'digital',
        roomId: roomId.toString(),
        roomCode: 'NIEVE',
      });

      expect(card.songs).toEqual(
        saved.songs.map((position) => ({
          id: songs[position].videoId,
          title: songs[position].title,
        })),
      );
      // Cada id sigue con el título de su video.
      for (const song of card.songs) {
        expect(videos).toContainEqual(song);
      }
    });

    it('devuelve el comienzo de la partida', async () => {
      findRoom(room('waiting'));

      await expect(
        service.startGame(hostId, roomId.toString()),
      ).resolves.toEqual({
        song: 1,
        total: 20,
        phase: 'playing',
        isPaused: false,
      });
    });

    it('no cambia nada si la partida ya estaba en juego', async () => {
      findRoom(
        room('playing', {
          game: {
            status: 'playing',
            playlistId: 'PL1',
            size: 3,
            songs: videos,
            playback: {
              current: 4,
              phase: 'interval',
              isPaused: true,
              played: [4],
            },
          },
        }),
      );

      await expect(
        service.startGame(hostId, roomId.toString()),
      ).resolves.toEqual({
        song: 5,
        total: 20,
        phase: 'interval',
        isPaused: true,
      });
      expect(youtube.getPlaylistVideos).not.toHaveBeenCalled();
      expect(roomModel.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it.each([
      [
        'no hay jugadores',
        room('waiting', { players: [] }),
        'Todavía no entró ningún jugador.',
      ],
      ['la partida ya terminó', room('finished'), 'La partida ya terminó.'],
    ])('responde 409 si %s', async (_name, current, message) => {
      findRoom(current);

      await expect(
        service.startGame(hostId, roomId.toString()),
      ).rejects.toThrow(new ConflictException(message));
      expect(youtube.getPlaylistVideos).not.toHaveBeenCalled();
    });

    it('responde 422 si la playlist ya no tiene videos suficientes', async () => {
      findRoom(room('waiting'));
      youtube.getPlaylistVideos.mockResolvedValue(videos.slice(0, 8));

      await expect(
        service.startGame(hostId, roomId.toString()),
      ).rejects.toThrow(
        new UnprocessableEntityException(
          'La playlist tiene 8 videos que se pueden reproducir y un cartón de 3 × 3 necesita al menos 9.',
        ),
      );
      expect(roomModel.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it('responde 422 y no 404 si la playlist ya no existe', async () => {
      findRoom(room('waiting'));
      youtube.getPlaylistVideos.mockRejectedValue(new NotFoundException());

      await expect(
        service.startGame(hostId, roomId.toString()),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
    });

    it('propaga los errores de YouTube', async () => {
      findRoom(room('waiting'));
      const error = new ServiceUnavailableException();
      youtube.getPlaylistVideos.mockRejectedValue(error);

      await expect(service.startGame(hostId, roomId.toString())).rejects.toBe(
        error,
      );
    });

    it('no falla si otro pedido la inició en el medio', async () => {
      findRoom(room('waiting'), room('playing'));
      roomModel.findOneAndUpdate.mockReturnValue(query(null));

      await expect(
        service.startGame(hostId, roomId.toString()),
      ).resolves.toMatchObject({ song: 1, phase: 'playing' });
    });

    it('responde 409 si terminó en el medio', async () => {
      findRoom(room('waiting'), room('finished'));
      roomModel.findOneAndUpdate.mockReturnValue(query(null));

      await expect(
        service.startGame(hostId, roomId.toString()),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('responde 404 si no existe, venció o es de otra persona', async () => {
      findRoom(null);

      await expect(
        service.startGame(hostId, roomId.toString()),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('responde 404 sin consultar la base si el id no es válido', async () => {
      await expect(service.startGame(hostId, 'setup')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(roomModel.findOne).not.toHaveBeenCalled();
    });
  });

  describe('avance de la partida', () => {
    const roomId = new Types.ObjectId();
    const songs = [
      { videoId: 'v1', title: 'Tema 1', start: 40 },
      // Como las de una partida iniciada antes: sin `start`.
      { videoId: 'v2', title: 'Tema 2' },
    ];
    const playback = {
      current: 1,
      phase: 'interval' as const,
      isPaused: true,
      elapsed: 2.5,
      played: [0, 1],
    };
    const query = (result: object | null) => ({
      lean: () => ({ exec: () => Promise.resolve(result) }),
    });
    const room = (status: string, game: object = {}) => ({
      _id: roomId,
      game: { status, duration: 45, interval: 5, songs, ...game },
    });
    const findRoom = (...rooms: (object | null)[]) => {
      for (const result of rooms) {
        roomModel.findOne.mockReturnValueOnce(query(result));
      }
    };
    const id = roomId.toString();

    beforeEach(() => {
      roomModel.findOneAndUpdate.mockReturnValue(query({ _id: roomId }));
    });

    it('devuelve las canciones en orden y por dónde va', async () => {
      findRoom(room('playing', { playback }));

      await expect(service.getGameSongs(hostId, id)).resolves.toEqual({
        duration: 45,
        interval: 5,
        songs: [
          { id: 'v1', title: 'Tema 1', start: 40 },
          { id: 'v2', title: 'Tema 2', start: 0 },
        ],
        playback,
      });
      expect(roomModel.findOne).toHaveBeenCalledWith({
        _id: roomId,
        hostId: new Types.ObjectId(hostId),
      });
    });

    it('devuelve el avance inicial si la sala no lo tiene', async () => {
      findRoom(room('playing'));

      await expect(service.getGameSongs(hostId, id)).resolves.toMatchObject({
        playback: {
          current: 0,
          phase: 'playing',
          isPaused: false,
          elapsed: 0,
          played: [],
        },
      });
    });

    it('guarda el avance y devuelve lo que ven los jugadores', async () => {
      findRoom(room('playing'));

      await expect(service.savePlayback(hostId, id, playback)).resolves.toEqual(
        { song: 2, total: 2, phase: 'interval', isPaused: true },
      );
      const [filter, update] = roomModel.findOneAndUpdate.mock.calls[0];
      expect(filter).toEqual({
        _id: roomId,
        hostId: new Types.ObjectId(hostId),
        'game.status': 'playing',
      });
      expect(update).toEqual({ $set: { 'game.playback': playback } });
    });

    it('al reanudar la música olvida al ganador de la ronda', async () => {
      findRoom(room('playing'));
      const resumed = { ...playback, isPaused: false };

      await service.savePlayback(hostId, id, resumed);

      expect(roomModel.findOneAndUpdate.mock.calls[0][1]).toEqual({
        $set: { 'game.playback': resumed },
        $unset: { 'game.roundWinner': 1 },
      });
    });

    it.each([
      ['current', { current: 2 }],
      ['played', { played: [0, 2] }],
    ])('responde 400 si %s se sale de la lista', async (_name, changes) => {
      findRoom(room('playing'));

      await expect(
        service.savePlayback(hostId, id, { ...playback, ...changes }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(roomModel.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it.each([
      ['no existe o es ajena', null, NotFoundException],
      ['todavía no empezó', room('waiting'), ConflictException],
      ['ya terminó', room('finished'), ConflictException],
    ])('rechaza los dos pedidos si la sala %s', async (_n, current, error) => {
      findRoom(current, current);

      await expect(service.getGameSongs(hostId, id)).rejects.toBeInstanceOf(
        error,
      );
      await expect(
        service.savePlayback(hostId, id, playback),
      ).rejects.toBeInstanceOf(error);
      expect(roomModel.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it.each([
      ['venció', null, NotFoundException],
      ['terminó', room('finished'), ConflictException],
      ['sigue en juego', room('playing'), ServiceUnavailableException],
    ])(
      'si no se pudo escribir y la partida %s, lo informa',
      async (_name, current, error) => {
        findRoom(room('playing'), current);
        roomModel.findOneAndUpdate.mockReturnValue(query(null));

        await expect(
          service.savePlayback(hostId, id, playback),
        ).rejects.toBeInstanceOf(error);
      },
    );

    it('informa el avance de una partida en juego', async () => {
      findRoom(room('playing', { playback }));

      await expect(service.getPlaybackEvent(id)).resolves.toEqual({
        song: 2,
        total: 2,
        phase: 'interval',
        isPaused: true,
      });
    });

    it.each([
      ['no existe', null],
      ['no está en juego', room('waiting')],
    ])('no informa avance si la sala %s', async (_name, current) => {
      findRoom(current);

      await expect(service.getPlaybackEvent(id)).resolves.toBeNull();
    });

    it('no consulta la base si el id no es válido', async () => {
      await expect(service.getPlaybackEvent('no-es-un-id')).resolves.toBeNull();
      expect(roomModel.findOne).not.toHaveBeenCalled();
    });
  });

  describe('verifyBingo', () => {
    const roomId = new Types.ObjectId();
    const playerId = new Types.ObjectId();
    const songs = Array.from({ length: 12 }, (_, i) => ({
      videoId: `video-${i}`,
      title: `Tema ${i}`,
      start: 0,
    }));
    const otherCard = {
      playerId: new Types.ObjectId(),
      songs: [0, 1, 2, 3, 4, 5, 6, 7, 8],
    };
    const ownCard = { playerId, songs: [10, 9, 8, 7, 6, 5, 4, 3, 2] };
    const findRoom = (
      game: object = {},
      players: object[] = [
        { _id: playerId, name: 'Tomi', cardType: 'digital' },
      ],
    ) =>
      roomModel.findOne.mockReturnValue({
        lean: () => ({
          exec: () =>
            Promise.resolve({
              _id: roomId,
              players,
              game: {
                status: 'playing',
                size: 3,
                songs,
                cards: [otherCard, ownCard],
                ...game,
              },
            }),
        }),
      });
    const playback = (current: number, phase: string, played: number[]) => ({
      current,
      phase,
      isPaused: true,
      played,
    });
    const verify = (id = playerId.toString()) =>
      service.verifyBingo(hostId, roomId.toString(), id);

    it('es válido si ya sonaron todas las canciones del cartón', async () => {
      findRoom({
        playback: playback(
          10,
          'interval',
          Array.from({ length: 11 }, (_, i) => i),
        ),
      });

      await expect(verify()).resolves.toEqual({
        cardType: 'digital',
        isValid: true,
        canContinue: false,
        song: 11,
        player: { id: playerId.toString(), name: 'Tomi', cardType: 'digital' },
        card: {
          number: 2,
          size: 3,
          songs: ownCard.songs.map((i) => ({
            id: `video-${i}`,
            title: `Tema ${i}`,
            isPlayed: true,
          })),
        },
      });
      expect(roomModel.findOne).toHaveBeenCalledWith({
        _id: roomId,
        hostId: new Types.ObjectId(hostId),
      });
    });

    it('cuenta la canción que está sonando aunque no se haya revelado', async () => {
      findRoom({
        playback: playback(10, 'playing', [2, 3, 4, 5, 6, 7, 8, 9]),
      });

      await expect(verify()).resolves.toMatchObject({ isValid: true });
    });

    it('no es válido y marca cuáles faltan si alguna no sonó', async () => {
      // La 9 y la 7 no salieron: por ejemplo, si sus videos fallaron.
      findRoom({ playback: playback(10, 'interval', [2, 3, 4, 5, 6, 8, 10]) });

      const verification = await verify();

      expect(verification).toMatchObject({ isValid: false });
      assert(verification.cardType === 'digital');
      expect(
        verification.card.songs
          .filter(({ isPlayed }) => !isPlayed)
          .map(({ id }) => id),
      ).toEqual(['video-9', 'video-7']);
    });

    it('no es válido si la partida no tiene avance guardado', async () => {
      findRoom();

      await expect(verify()).resolves.toMatchObject({
        isValid: false,
        song: 1,
      });
    });

    it('responde 404 si la sala no existe o es ajena', async () => {
      roomModel.findOne.mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve(null) }),
      });

      await expect(verify()).rejects.toBeInstanceOf(NotFoundException);
    });

    it('responde 404 sin consultar la base si el id de la sala no es válido', async () => {
      await expect(
        service.verifyBingo(hostId, 'no-es-un-id', playerId.toString()),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(roomModel.findOne).not.toHaveBeenCalled();
    });

    it('responde 404 si el jugador no está en la sala', async () => {
      findRoom();

      await expect(
        verify(new Types.ObjectId().toString()),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it.each(['waiting', 'finished'])(
      'responde 409 si la partida está en %s',
      async (status) => {
        findRoom({ status });

        await expect(verify()).rejects.toBeInstanceOf(ConflictException);
      },
    );

    it('responde 409 si el jugador todavía no tiene cartón', async () => {
      findRoom({ cards: [otherCard] });

      await expect(verify()).rejects.toBeInstanceOf(ConflictException);
    });

    it('con cartón físico devuelve las que sonaron, sin necesitar cartón', async () => {
      findRoom({ cards: [], playback: playback(4, 'playing', [7, 0]) }, [
        { _id: playerId, name: 'Rosa', cardType: 'physical' },
      ]);

      await expect(verify()).resolves.toEqual({
        cardType: 'physical',
        song: 5,
        player: { id: playerId.toString(), name: 'Rosa', cardType: 'physical' },
        canContinue: false,
        songs: [0, 4, 7].map((i) => ({
          id: `video-${i}`,
          number: i + 1,
          title: `Tema ${i}`,
        })),
      });
      expect(roomModel.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it('con cartón físico no incluye la actual si ya no suena ni se reveló', async () => {
      findRoom({ playback: playback(4, 'interval', [1]) }, [
        { _id: playerId, name: 'Rosa', cardType: 'physical' },
      ]);

      await expect(verify()).resolves.toMatchObject({
        songs: [{ id: 'video-1', number: 2 }],
      });
    });
  });

  describe('canContinue y saveWinner', () => {
    const roomId = new Types.ObjectId();
    const playerId = new Types.ObjectId();
    const others = [new Types.ObjectId(), new Types.ObjectId()];
    const songs = Array.from({ length: 9 }, (_, i) => ({
      videoId: `video-${i}`,
      title: `Tema ${i}`,
      start: 0,
    }));
    const card = { playerId, songs: [0, 1, 2, 3, 4, 5, 6, 7, 8] };
    const complete = {
      current: 8,
      phase: 'interval',
      played: [0, 1, 2, 3, 4, 5, 6, 7, 8],
    };
    const query = (value: object | null) => ({
      lean: () => ({ exec: () => Promise.resolve(value) }),
    });
    const room = ({
      players = 3,
      winners = undefined as Types.ObjectId[] | undefined,
      calls = undefined as Types.ObjectId[] | undefined,
      roundWinner = undefined as Types.ObjectId | undefined,
      cardType = 'digital',
      status = 'playing',
      playback = complete as object,
      cards = [card],
    } = {}) => ({
      _id: roomId,
      players: [playerId, ...others]
        .slice(0, players)
        .map((_id) => ({ _id, name: 'Tomi', cardType })),
      game: {
        status,
        size: 3,
        songs,
        cards,
        playback,
        winners,
        calls,
        roundWinner,
      },
    });
    const findRoom = (options?: Parameters<typeof room>[0]) =>
      roomModel.findOne.mockReturnValue(query(room(options)));
    const save = (id = playerId.toString()) =>
      service.saveWinner(hostId, roomId.toString(), id);

    beforeEach(() => {
      roomModel.findOneAndUpdate.mockReturnValue(query({ _id: roomId }));
    });

    it.each([
      ['3 jugadores y ningún ganador', 3, undefined, true],
      ['2 jugadores y ningún ganador', 2, undefined, false],
      ['3 jugadores y otro ya ganó', 3, [others[0]], false],
      ['3 jugadores y el que canta ya ganó', 3, [playerId], true],
      ['2 jugadores y el que canta ya ganó', 2, [playerId], false],
    ])('con %s', async (_name, players, winners, expected) => {
      findRoom({ players, winners });

      await expect(
        service.verifyBingo(hostId, roomId.toString(), playerId.toString()),
      ).resolves.toMatchObject({ canContinue: expected });

      if (expected) {
        await expect(save()).resolves.toBeUndefined();
      } else {
        await expect(save()).rejects.toBeInstanceOf(ConflictException);
        expect(roomModel.findOneAndUpdate).not.toHaveBeenCalled();
      }
    });

    it('guarda al ganador con una sola operación sobre la partida en juego', async () => {
      findRoom();

      await save();

      expect(roomModel.findOneAndUpdate).toHaveBeenCalledExactlyOnceWith(
        {
          _id: roomId,
          hostId: new Types.ObjectId(hostId),
          'game.status': 'playing',
        },
        {
          $addToSet: { 'game.winners': playerId },
          $pull: { 'game.calls': playerId },
          $set: { 'game.roundWinner': playerId },
        },
        { projection: { _id: 1 }, runValidators: true },
      );
    });

    it('no reemplaza al que ya ganó la ronda', async () => {
      findRoom({ players: 3, roundWinner: others[0], calls: [playerId] });

      await save();

      expect(roomModel.findOneAndUpdate.mock.calls[0][1]).toEqual({
        $addToSet: { 'game.winners': playerId },
        $pull: { 'game.calls': playerId },
      });
    });

    it('con 2 en juego guarda al primero si el otro también cantó', async () => {
      findRoom({ players: 2, calls: [playerId, others[0]] });

      await expect(save()).resolves.toBeUndefined();
      expect(roomModel.findOneAndUpdate).toHaveBeenCalledOnce();
    });

    it.each([
      ['el suyo', 2, [playerId], undefined],
      ['el de uno que ya ganó', 2, [playerId, others[0]], [others[0]]],
    ])(
      'con 2 en juego responde 409 si el único bingo pendiente es %s',
      async (_name, players, calls, winners) => {
        findRoom({ players, calls, winners });

        await expect(save()).rejects.toBeInstanceOf(ConflictException);
        expect(roomModel.findOneAndUpdate).not.toHaveBeenCalled();
      },
    );

    it('confía en el anfitrión si el cartón es físico', async () => {
      findRoom({ cardType: 'physical', cards: [] });

      await expect(save()).resolves.toBeUndefined();
      expect(roomModel.findOneAndUpdate).toHaveBeenCalledOnce();
    });

    it('responde 409 si no sonaron canciones suficientes para un cartón físico', async () => {
      findRoom({
        cardType: 'physical',
        cards: [],
        playback: { ...complete, played: complete.played.slice(0, 8) },
      });

      await expect(save()).rejects.toBeInstanceOf(ConflictException);
      expect(roomModel.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it.each([
      ['está incompleto', { playback: { current: 0, played: [] } }],
      ['todavía no existe', { cards: [] }],
    ])('responde 409 si el cartón digital %s', async (_name, options) => {
      findRoom(options);

      await expect(save()).rejects.toBeInstanceOf(ConflictException);
      expect(roomModel.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it.each(['waiting', 'finished'])(
      'responde 409 si la partida está en %s',
      async (status) => {
        findRoom({ status });

        await expect(save()).rejects.toBeInstanceOf(ConflictException);
        expect(roomModel.findOneAndUpdate).not.toHaveBeenCalled();
      },
    );

    it('responde 404 si la sala no existe o el jugador no está en ella', async () => {
      roomModel.findOne.mockReturnValue(query(null));
      await expect(save()).rejects.toBeInstanceOf(NotFoundException);

      findRoom();
      await expect(
        save(new Types.ObjectId().toString()),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(roomModel.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it.each([
      ['la sala venció', null, NotFoundException],
      ['la partida terminó', room({ status: 'finished' }), ConflictException],
      ['no se guardó', room(), ServiceUnavailableException],
    ])(
      'informa el error si al escribir %s',
      async (_name, current, exception) => {
        roomModel.findOne
          .mockReturnValueOnce(query(room()))
          .mockReturnValueOnce(query(current));
        roomModel.findOneAndUpdate.mockReturnValue(query(null));

        await expect(save()).rejects.toBeInstanceOf(exception);
      },
    );
  });

  describe('bingos pendientes', () => {
    const roomId = new Types.ObjectId();
    const [ana, beto, caro] = [
      new Types.ObjectId(),
      new Types.ObjectId(),
      new Types.ObjectId(),
    ];
    const query = (value: object | null) => ({
      lean: () => ({ exec: () => Promise.resolve(value) }),
    });
    const room = (game: object = {}, ids = [ana, beto, caro]) => ({
      _id: roomId,
      players: ids.map((_id) => ({ _id, name: 'Tomi', cardType: 'digital' })),
      game: { status: 'playing', ...game },
    });
    const summary = (id: Types.ObjectId) => ({
      id: id.toString(),
      name: 'Tomi',
      cardType: 'digital',
    });
    const getPending = () =>
      service.getPendingBingos(hostId, roomId.toString());
    const dismiss = (id = roomId.toString(), playerId = ana.toString()) =>
      service.dismissBingo(hostId, id, playerId);

    it('los devuelve en el orden en que cantaron', async () => {
      roomModel.findOne.mockReturnValue(query(room({ calls: [caro, ana] })));

      await expect(getPending()).resolves.toEqual({
        players: [summary(caro), summary(ana)],
        winner: null,
        canResume: true,
      });
    });

    it('no incluye a los que ya ganaron ni a los que no están', async () => {
      roomModel.findOne.mockReturnValue(
        query(
          room({
            calls: [ana, new Types.ObjectId(), beto],
            winners: [ana],
            roundWinner: ana,
          }),
        ),
      );

      await expect(getPending()).resolves.toEqual({
        players: [summary(beto)],
        winner: summary(ana),
        canResume: true,
      });
    });

    it.each([
      ['de a uno y sin ganadores', [ana], undefined, true],
      ['con 2 en juego tras un ganador', [ana, beto, caro], [ana], true],
      ['con 1 en juego tras un ganador', [ana, beto], [ana], false],
      ['si completaron todos', [ana, beto], [ana, beto], false],
    ])('canResume %s', async (_name, ids, winners, canResume) => {
      roomModel.findOne.mockReturnValue(query(room({ winners }, ids)));

      await expect(getPending()).resolves.toMatchObject({ canResume });
    });

    it.each([
      ['no existe', null, NotFoundException],
      ['no empezó', room({ status: 'waiting' }), ConflictException],
      ['ya terminó', room({ status: 'finished' }), ConflictException],
    ])('rechaza los pedidos si la partida %s', async (_name, value, error) => {
      roomModel.findOne.mockReturnValue(query(value));
      roomModel.findOneAndUpdate.mockReturnValue(query(null));

      await expect(getPending()).rejects.toBeInstanceOf(error);
      await expect(dismiss()).rejects.toBeInstanceOf(error);
    });

    it('descarta el bingo de un jugador', async () => {
      roomModel.findOneAndUpdate.mockReturnValue(query({ _id: roomId }));

      await dismiss();

      expect(roomModel.findOneAndUpdate).toHaveBeenCalledExactlyOnceWith(
        {
          _id: roomId,
          hostId: new Types.ObjectId(hostId),
          'game.status': 'playing',
        },
        { $pull: { 'game.calls': ana } },
        { projection: { _id: 1 }, runValidators: true },
      );
    });

    it('responde 404 sin escribir si un id no es válido', async () => {
      await expect(dismiss('no-es-un-id')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      await expect(dismiss(undefined, 'no-es-un-id')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(roomModel.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it('suma un bingo sin repetirlo, solo si el jugador sigue en juego', async () => {
      roomModel.findOneAndUpdate.mockReturnValue(query({ _id: roomId }));

      await expect(
        service.addCall(roomId.toString(), ana.toString()),
      ).resolves.toBe(true);
      expect(roomModel.findOneAndUpdate).toHaveBeenCalledExactlyOnceWith(
        {
          _id: roomId,
          'players._id': ana,
          'game.status': 'playing',
          'game.winners': { $ne: ana },
        },
        { $addToSet: { 'game.calls': ana } },
        { projection: { _id: 1 }, runValidators: true },
      );
    });

    it('avisa si el bingo no se pudo sumar', async () => {
      roomModel.findOneAndUpdate.mockReturnValue(query(null));

      await expect(
        service.addCall(roomId.toString(), ana.toString()),
      ).resolves.toBe(false);
    });

    it('saca el bingo que canceló el jugador', async () => {
      roomModel.findOneAndUpdate.mockReturnValue(query({ _id: roomId }));

      await service.cancelCall(roomId.toString(), ana.toString());

      expect(roomModel.findOneAndUpdate).toHaveBeenCalledExactlyOnceWith(
        { _id: roomId },
        { $pull: { 'game.calls': ana } },
        { projection: { _id: 1 }, runValidators: true },
      );
    });
  });

  describe('getCard', () => {
    const roomId = new Types.ObjectId();
    const playerId = new Types.ObjectId();
    const session = {
      id: playerId.toString(),
      name: 'Tomi',
      cardType: 'digital' as const,
      roomId: roomId.toString(),
      roomCode: 'NIEVE',
    };
    const songs = Array.from({ length: 12 }, (_, i) => ({
      videoId: `video-${i}`,
      title: `Tema ${i}`,
    }));
    const otherCard = {
      playerId: new Types.ObjectId(),
      songs: [0, 1, 2, 3, 4, 5, 6, 7, 8],
    };
    const ownCard = { playerId, songs: [11, 10, 9, 8, 7, 6, 5, 4, 3] };
    const query = (result: object | null) => ({
      lean: () => ({ exec: () => Promise.resolve(result) }),
    });
    const findRoom = (...games: (object | null)[]) => {
      for (const game of games) {
        roomModel.findOne.mockReturnValueOnce(
          query(game && { _id: roomId, game }),
        );
      }
    };
    const game = (status: string, cards: object[]) => ({
      status,
      size: 3,
      songs,
      cards,
    });

    it('devuelve el número y las canciones del cartón, en su orden', async () => {
      findRoom(game('playing', [otherCard, ownCard]));

      await expect(service.getCard(session)).resolves.toEqual({
        number: 2,
        size: 3,
        songs: ownCard.songs.map((i) => ({
          id: `video-${i}`,
          title: `Tema ${i}`,
        })),
      });
      expect(roomModel.findOne).toHaveBeenCalledWith(
        { _id: roomId },
        { game: 1 },
      );
      expect(roomModel.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it('arma el cartón de quien entró con la partida empezada', async () => {
      // La segunda lectura trae el cartón que se guardó.
      let saved: { playerId: Types.ObjectId; songs: number[] } | undefined;
      roomModel.findOneAndUpdate.mockImplementation(
        (_filter, update: { $push: { 'game.cards': typeof saved } }) => {
          saved = update.$push['game.cards'];
          return query({ _id: roomId });
        },
      );
      roomModel.findOne.mockImplementation(() =>
        query({
          _id: roomId,
          game: game('playing', saved ? [otherCard, saved] : [otherCard]),
        }),
      );

      const card = await service.getCard(session);

      const [filter] = roomModel.findOneAndUpdate.mock.calls[0];
      expect(filter).toEqual({
        _id: roomId,
        'game.status': 'playing',
        'game.cards.playerId': { $ne: playerId },
      });
      expect(saved?.playerId).toEqual(playerId);
      expect(card.number).toBe(2);
      // Con 12 canciones, solo comparte con el otro las 6 que no alcanzan.
      expect(saved?.songs.filter((song) => song < 9)).toHaveLength(6);
    });

    it('responde 409 si la partida todavía no empezó', async () => {
      findRoom(game('waiting', []));

      await expect(service.getCard(session)).rejects.toThrow(
        new ConflictException('La partida todavía no empezó.'),
      );
    });

    it('devuelve el cartón aunque la partida haya terminado', async () => {
      findRoom(game('finished', [ownCard]));

      await expect(service.getCard(session)).resolves.toMatchObject({
        number: 1,
      });
    });

    it('responde 409 sin armar uno si terminó y no tenía cartón', async () => {
      findRoom(game('finished', [otherCard]));

      await expect(service.getCard(session)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(roomModel.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it('responde 404 si la sala ya no existe', async () => {
      findRoom(null);

      await expect(service.getCard(session)).rejects.toBeInstanceOf(
        NotFoundException,
      );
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

  describe('findPlayerInGame', () => {
    const roomId = new Types.ObjectId();
    const playerId = new Types.ObjectId();
    const findRoom = (room: object | null) =>
      roomModel.findOne.mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve(room) }),
      });

    it('busca al jugador solo en una partida en juego', async () => {
      findRoom({
        _id: roomId,
        code: 'NIEVE',
        players: [{ _id: playerId, name: 'Tomi', cardType: 'physical' }],
        game: { size: 3 },
      });

      await expect(
        service.findPlayerInGame(roomId.toString(), playerId.toString()),
      ).resolves.toEqual({
        id: playerId.toString(),
        name: 'Tomi',
        cardType: 'physical',
        roomId: roomId.toString(),
        roomCode: 'NIEVE',
        isWinner: false,
        canCallBingo: false,
      });
      expect(roomModel.findOne).toHaveBeenCalledWith(
        { _id: roomId, 'players._id': playerId, 'game.status': 'playing' },
        {
          code: 1,
          'players.$': 1,
          'game.winners': 1,
          'game.size': 1,
          'game.playback': 1,
        },
      );
    });

    it('marca al jugador que ya está guardado como ganador', async () => {
      findRoom({
        _id: roomId,
        code: 'NIEVE',
        players: [{ _id: playerId, name: 'Tomi', cardType: 'physical' }],
        game: { size: 3, winners: [playerId] },
      });

      await expect(
        service.findPlayerInGame(roomId.toString(), playerId.toString()),
      ).resolves.toMatchObject({ isWinner: true });
    });

    it.each([
      ['físico', 'physical', 3, 7, 'playing', false],
      ['físico', 'physical', 3, 8, 'interval', false],
      // La que está sonando también cuenta.
      ['físico', 'physical', 3, 8, 'playing', true],
      ['físico', 'physical', 3, 9, 'interval', true],
      ['físico', 'physical', 4, 9, 'interval', false],
      ['digital', 'digital', 3, 0, 'playing', true],
    ])(
      'con cartón %s (%s) de %i por lado, %i reveladas y fase %s, canCallBingo es %s',
      async (_name, cardType, size, count, phase, expected) => {
        findRoom({
          _id: roomId,
          code: 'NIEVE',
          players: [{ _id: playerId, name: 'Tomi', cardType }],
          game: {
            size,
            playback: {
              current: count,
              phase,
              played: Array.from({ length: count }, (_, i) => i),
            },
          },
        });

        await expect(
          service.findPlayerInGame(roomId.toString(), playerId.toString()),
        ).resolves.toMatchObject({ canCallBingo: expected });
      },
    );

    it('devuelve null si la partida no está en juego o el jugador no está', async () => {
      findRoom(null);

      await expect(
        service.findPlayerInGame(roomId.toString(), playerId.toString()),
      ).resolves.toBeNull();
    });

    it('devuelve null sin consultar la base si un id no es válido', async () => {
      await expect(
        service.findPlayerInGame('no-es-un-id', playerId.toString()),
      ).resolves.toBeNull();
      expect(roomModel.findOne).not.toHaveBeenCalled();
    });
  });
});
