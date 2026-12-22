import {
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
  type INestApplication,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { getModelToken } from '@nestjs/mongoose';
import type { AddressInfo } from 'node:net';
import { Types } from 'mongoose';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { Room } from '../src/bingo/schemas/room.schema';
import { User } from '../src/users/schemas/user.schema';
import { YoutubeService } from '../src/youtube/youtube.service';
import { createTestApp, type TestApp } from './helpers/create-test-app';

const user = {
  _id: new Types.ObjectId(),
  googleId: 'google-sub-1',
  email: 'ana@example.test',
  name: 'Ana',
};

const body = { playlistId: 'PL1', interval: 5, duration: 45, size: 4 };

describe('Bingo (e2e)', () => {
  let testApp: TestApp;
  let app: INestApplication;
  let authorization: string;
  const userModel = { findById: vi.fn() };
  const roomModel = {
    create: vi.fn(),
    findOne: vi.fn(),
    findOneAndUpdate: vi.fn(),
  };
  const youtube = { getPlaylist: vi.fn(), getPlaylistVideos: vi.fn() };

  beforeAll(async () => {
    testApp = await createTestApp({}, {}, (builder) =>
      builder
        .overrideProvider(getModelToken(User.name))
        .useValue(userModel)
        .overrideProvider(getModelToken(Room.name))
        .useValue(roomModel)
        .overrideProvider(YoutubeService)
        .useValue(youtube),
    );
    app = testApp.app;
    // Los sockets necesitan un servidor escuchando: `createTestApp` no lo hace.
    await app.listen(0);
    const token = await app
      .get(JwtService)
      .signAsync({ sub: user._id.toString() });
    authorization = `Bearer ${token}`;
  });

  afterAll(async () => {
    await testApp.close();
  });

  beforeEach(() => {
    vi.resetAllMocks();
    userModel.findById.mockReturnValue({
      lean: () => ({ exec: () => Promise.resolve(user) }),
    });
    youtube.getPlaylist.mockResolvedValue({
      id: 'PL1',
      title: 'Navidad',
      videoCount: 41,
      privacy: 'unlisted',
    });
    roomModel.create.mockImplementation((room: object) =>
      Promise.resolve({ _id: new Types.ObjectId(), __v: 0, ...room }),
    );
  });

  describe('POST /bingo/rooms', () => {
    const createRoom = (payload: object) =>
      request(app.getHttpServer())
        .post('/bingo/rooms')
        .set('Authorization', authorization)
        .send(payload);

    it('responde 201 con el id, el código y la partida', async () => {
      const response = await createRoom(body).expect(201);

      expect(response.body).toEqual({
        id: expect.stringMatching(/^[0-9a-f]{24}$/),
        code: expect.stringMatching(/^[A-Z]+$/),
        game: { status: 'waiting', ...body },
      });
    });

    it('responde 401 sin sesión', async () => {
      await request(app.getHttpServer())
        .post('/bingo/rooms')
        .send(body)
        .expect(401);
      expect(roomModel.create).not.toHaveBeenCalled();
    });

    it.each([
      ['sin playlistId', { playlistId: undefined }],
      ['con playlistId vacío', { playlistId: '' }],
      ['con interval menor a 3', { interval: 2 }],
      ['con interval mayor a 15', { interval: 16 }],
      ['con interval decimal', { interval: 5.5 }],
      ['con una duration que no existe', { duration: 50 }],
      ['con duration como texto', { duration: '45' }],
      ['con un size que no existe', { size: 6 }],
      ['con una propiedad extra', { status: 'playing' }],
    ])('responde 400 %s', async (_name, changes) => {
      await createRoom({ ...body, ...changes }).expect(400);
      expect(youtube.getPlaylist).not.toHaveBeenCalled();
      expect(roomModel.create).not.toHaveBeenCalled();
    });

    it('responde 404 si la playlist no existe', async () => {
      youtube.getPlaylist.mockRejectedValue(new NotFoundException());

      await createRoom({ ...body, playlistId: 'OTRA' }).expect(404);
    });

    it('responde 422 si la playlist no alcanza para el cartón', async () => {
      youtube.getPlaylist.mockResolvedValue({
        id: 'PL1',
        title: 'Corta',
        videoCount: 10,
        privacy: 'public',
      });

      await createRoom(body).expect(422);
      expect(roomModel.create).not.toHaveBeenCalled();
    });

    it.each([
      [403, 'no está conectado', new ForbiddenException()],
      [503, 'no está disponible', new ServiceUnavailableException()],
    ])('responde %i si YouTube %s', async (status, _name, error) => {
      youtube.getPlaylist.mockRejectedValue(error);

      await createRoom(body).expect(status);
    });
  });

  describe('GET /bingo/rooms/:id', () => {
    const roomId = new Types.ObjectId();
    const getRoom = (id: string) =>
      request(app.getHttpServer())
        .get(`/bingo/rooms/${id}`)
        .set('Authorization', authorization);
    const findRoom = (room: object | null) =>
      roomModel.findOne.mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve(room) }),
      });

    it('responde 200 solo con lo que muestra la sala de espera', async () => {
      findRoom({
        _id: roomId,
        code: 'NIEVE',
        hostId: user._id,
        game: {
          status: 'waiting',
          ...body,
          playlistTitle: 'Navidad',
          videoCount: 41,
        },
      });

      const response = await getRoom(roomId.toString()).expect(200);

      expect(response.body).toEqual({
        code: 'NIEVE',
        playlistTitle: 'Navidad',
        videoCount: 41,
        duration: 45,
      });
      expect(roomModel.findOne).toHaveBeenCalledWith({
        _id: roomId,
        hostId: user._id,
      });
    });

    it('responde 401 sin sesión', async () => {
      await request(app.getHttpServer())
        .get(`/bingo/rooms/${roomId.toString()}`)
        .expect(401);
      expect(roomModel.findOne).not.toHaveBeenCalled();
    });

    it('responde 404 si no existe o es de otra persona', async () => {
      findRoom(null);

      await getRoom(roomId.toString()).expect(404);
    });

    it('responde 404 si el id no es válido', async () => {
      await getRoom('no-es-un-id').expect(404);
      expect(roomModel.findOne).not.toHaveBeenCalled();
    });
  });

  describe('GET /bingo/rooms/:id/players', () => {
    const roomId = new Types.ObjectId();
    const first = new Types.ObjectId();
    const second = new Types.ObjectId();
    const getPlayers = (id: string) =>
      request(app.getHttpServer())
        .get(`/bingo/rooms/${id}/players`)
        .set('Authorization', authorization);
    const findRoom = (room: object | null) =>
      roomModel.findOne.mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve(room) }),
      });

    it('responde 200 con los jugadores en orden de llegada, sin datos de más', async () => {
      findRoom({
        _id: roomId,
        code: 'NIEVE',
        hostId: user._id,
        players: [
          { _id: first, name: 'Tomi', cardType: 'digital' },
          { _id: second, name: 'Lucía', cardType: 'physical' },
        ],
      });

      const response = await getPlayers(roomId.toString()).expect(200);

      expect(response.body).toEqual([
        { id: first.toString(), name: 'Tomi', cardType: 'digital' },
        { id: second.toString(), name: 'Lucía', cardType: 'physical' },
      ]);
      expect(roomModel.findOne).toHaveBeenCalledWith({
        _id: roomId,
        hostId: user._id,
      });
    });

    it('responde 200 con una lista vacía si todavía no entró nadie', async () => {
      findRoom({ _id: roomId, code: 'NIEVE', players: [] });

      const response = await getPlayers(roomId.toString()).expect(200);

      expect(response.body).toEqual([]);
    });

    it('responde 401 sin sesión', async () => {
      await request(app.getHttpServer())
        .get(`/bingo/rooms/${roomId.toString()}/players`)
        .expect(401);
      expect(roomModel.findOne).not.toHaveBeenCalled();
    });

    it('responde 404 si no existe o es de otra persona', async () => {
      findRoom(null);

      await getPlayers(roomId.toString()).expect(404);
    });

    it('responde 404 si el id no es válido', async () => {
      await getPlayers('no-es-un-id').expect(404);
      expect(roomModel.findOne).not.toHaveBeenCalled();
    });
  });

  describe('POST /bingo/rooms/:id/start', () => {
    const roomId = new Types.ObjectId();
    const startGame = (id: string) =>
      request(app.getHttpServer())
        .post(`/bingo/rooms/${id}/start`)
        .set('Authorization', authorization);
    const query = (room: object | null) => ({
      lean: () => ({ exec: () => Promise.resolve(room) }),
    });
    const room = (status: string, players: object[] = [{ _id: playerId }]) => ({
      _id: roomId,
      game: { status, playlistId: 'PL1', size: 3 },
      players,
    });
    const playerId = new Types.ObjectId();

    beforeEach(() => {
      youtube.getPlaylistVideos.mockResolvedValue(
        Array.from({ length: 9 }, (_, i) => ({ id: `v${i}`, title: `T${i}` })),
      );
      roomModel.findOneAndUpdate.mockReturnValue(query({ _id: roomId }));
    });

    it('responde 204 y pasa la partida a playing con los cartones', async () => {
      roomModel.findOne.mockReturnValue(query(room('waiting')));

      const response = await startGame(roomId.toString()).expect(204);

      expect(response.body).toEqual({});
      expect(roomModel.findOne).toHaveBeenCalledWith({
        _id: roomId,
        hostId: user._id,
      });
      const [filter, update] = roomModel.findOneAndUpdate.mock.calls[0];
      expect(filter).toEqual({ _id: roomId, 'game.status': 'waiting' });
      expect(update.$set['game.status']).toBe('playing');
      expect(update.$set['game.songs']).toHaveLength(9);
      expect(update.$set['game.playback']).toEqual({
        current: 0,
        phase: 'playing',
        isPaused: false,
        elapsed: 0,
        played: [],
      });
      expect(update.$set['game.cards']).toEqual([
        { playerId, songs: expect.any(Array) },
      ]);
    });

    it.each([
      [204, 'ya estaba en juego', room('playing')],
      [409, 'no tiene jugadores', room('waiting', [])],
      [409, 'ya terminó', room('finished')],
    ])('responde %i si la partida %s', async (code, _name, current) => {
      roomModel.findOne.mockReturnValue(query(current));

      await startGame(roomId.toString()).expect(code);
      expect(roomModel.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it('responde 422 si la playlist ya no tiene videos suficientes', async () => {
      roomModel.findOne.mockReturnValue(query(room('waiting')));
      youtube.getPlaylistVideos.mockResolvedValue([{ id: 'v1', title: 'T1' }]);

      const response = await startGame(roomId.toString()).expect(422);

      expect(response.body.message).toContain('necesita al menos 9');
    });

    it('responde 422 si la playlist ya no existe', async () => {
      roomModel.findOne.mockReturnValue(query(room('waiting')));
      youtube.getPlaylistVideos.mockRejectedValue(new NotFoundException());

      await startGame(roomId.toString()).expect(422);
    });

    it('responde 401 sin sesión', async () => {
      await request(app.getHttpServer())
        .post(`/bingo/rooms/${roomId.toString()}/start`)
        .expect(401);
      expect(roomModel.findOne).not.toHaveBeenCalled();
    });

    it('responde 404 si no existe o es de otra persona', async () => {
      roomModel.findOne.mockReturnValue(query(null));

      await startGame(roomId.toString()).expect(404);
    });

    it('responde 404 si el id no es válido', async () => {
      await startGame('no-es-un-id').expect(404);
      expect(roomModel.findOne).not.toHaveBeenCalled();
    });
  });

  describe('avance de la partida', () => {
    const roomId = new Types.ObjectId();
    const songs = [
      { videoId: 'v1', title: 'Tema 1', start: 40 },
      { videoId: 'v2', title: 'Tema 2', start: 55 },
    ];
    const playback = {
      current: 1,
      phase: 'interval',
      isPaused: false,
      elapsed: 2.5,
      played: [0, 1],
    };
    const query = (room: object | null) => ({
      lean: () => ({ exec: () => Promise.resolve(room) }),
    });
    const room = (status: string) => ({
      _id: roomId,
      game: { status, duration: 45, interval: 5, songs, playback },
    });
    const getGameSongs = (id = roomId.toString()) =>
      request(app.getHttpServer())
        .get(`/bingo/rooms/${id}/songs`)
        .set('Authorization', authorization);
    const putPlayback = (payload: object, id = roomId.toString()) =>
      request(app.getHttpServer())
        .put(`/bingo/rooms/${id}/playback`)
        .set('Authorization', authorization)
        .send(payload);

    beforeEach(() => {
      roomModel.findOne.mockReturnValue(query(room('playing')));
      roomModel.findOneAndUpdate.mockReturnValue(query({ _id: roomId }));
    });

    it('GET songs responde 200 con las canciones y el avance', async () => {
      const response = await getGameSongs().expect(200);

      expect(response.body).toEqual({
        duration: 45,
        interval: 5,
        songs: [
          { id: 'v1', title: 'Tema 1', start: 40 },
          { id: 'v2', title: 'Tema 2', start: 55 },
        ],
        playback,
      });
    });

    it('PUT playback responde 204 y guarda la foto completa', async () => {
      const response = await putPlayback(playback).expect(204);

      expect(response.body).toEqual({});
      // Con la música sonando ya no hay un ganador de la ronda.
      expect(roomModel.findOneAndUpdate.mock.calls[0][1]).toEqual({
        $set: { 'game.playback': playback },
        $unset: { 'game.roundWinner': 1 },
      });
    });

    it('PUT playback guarda elapsed en 0 si no se manda', async () => {
      await putPlayback({ ...playback, elapsed: undefined }).expect(204);

      expect(roomModel.findOneAndUpdate.mock.calls[0][1]).toEqual({
        $set: { 'game.playback': { ...playback, elapsed: 0 } },
        $unset: { 'game.roundWinner': 1 },
      });
    });

    it.each([
      ['sin current', { current: undefined }],
      ['con current negativo', { current: -1 }],
      ['con current decimal', { current: 0.5 }],
      ['con current fuera de la lista', { current: 2 }],
      ['con una phase que no existe', { phase: 'loading' }],
      ['con isPaused como texto', { isPaused: 'false' }],
      ['con elapsed negativo', { elapsed: -1 }],
      ['con elapsed mayor a lo que dura un fragmento', { elapsed: 61 }],
      ['con elapsed como texto', { elapsed: '5' }],
      ['con elapsed nulo', { elapsed: null }],
      ['sin played', { played: undefined }],
      ['con played que no es una lista', { played: 1 }],
      ['con played repetidos', { played: [0, 0] }],
      ['con played negativos', { played: [-1] }],
      ['con played decimales', { played: [0.5] }],
      ['con played fuera de la lista', { played: [5] }],
      [
        'con demasiados played',
        { played: Array.from({ length: 5001 }, (_, i) => i) },
      ],
      ['con una propiedad extra', { songs: [] }],
    ])('PUT playback responde 400 %s', async (_name, changes) => {
      await putPlayback({ ...playback, ...changes }).expect(400);
      expect(roomModel.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it('responden 401 sin sesión', async () => {
      const path = `/bingo/rooms/${roomId.toString()}`;

      await request(app.getHttpServer()).get(`${path}/songs`).expect(401);
      await request(app.getHttpServer())
        .put(`${path}/playback`)
        .send(playback)
        .expect(401);
      expect(roomModel.findOne).not.toHaveBeenCalled();
    });

    it.each([
      [404, 'no existe o es ajena', null],
      [409, 'no empezó', room('waiting')],
      [409, 'ya terminó', room('finished')],
    ])('responden %i si la partida %s', async (code, _name, current) => {
      roomModel.findOne.mockReturnValue(query(current));

      await getGameSongs().expect(code);
      await putPlayback(playback).expect(code);
      expect(roomModel.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it('responden 404 si el id no es válido', async () => {
      await getGameSongs('no-es-un-id').expect(404);
      await putPlayback(playback, 'no-es-un-id').expect(404);
      expect(roomModel.findOne).not.toHaveBeenCalled();
    });
  });

  describe('POST /bingo/:id/verify', () => {
    const roomId = new Types.ObjectId();
    const playerId = new Types.ObjectId();
    const findRoom = (
      { played = [0, 1], status = 'playing' } = {},
      cardType = 'digital',
    ) =>
      roomModel.findOne.mockReturnValue({
        lean: () => ({
          exec: () =>
            Promise.resolve({
              _id: roomId,
              hostId: user._id,
              players: [{ _id: playerId, name: 'Tomi', cardType }],
              game: {
                ...body,
                status,
                songs: [
                  { videoId: 'v1', title: 'Tema 1', start: 40 },
                  { videoId: 'v2', title: 'Tema 2', start: 55 },
                ],
                cards: [{ playerId, songs: [1, 0] }],
                playback: {
                  current: 1,
                  phase: 'interval',
                  isPaused: true,
                  played,
                },
              },
            }),
        }),
      });
    const verify = (
      payload: object = { playerId: playerId.toString() },
      id = roomId.toString(),
    ) =>
      request(app.getHttpServer())
        .post(`/bingo/${id}/verify`)
        .set('Authorization', authorization)
        .send(payload);

    it('responde 200 con isValid: true si sonó todo el cartón', async () => {
      findRoom();

      const response = await verify().expect(200);

      expect(response.body).toEqual({
        cardType: 'digital',
        isValid: true,
        canContinue: false,
        song: 2,
        player: { id: playerId.toString(), name: 'Tomi', cardType: 'digital' },
        card: {
          number: 1,
          size: 4,
          songs: [
            { id: 'v2', title: 'Tema 2', isPlayed: true },
            { id: 'v1', title: 'Tema 1', isPlayed: true },
          ],
        },
      });
    });

    it('responde 200 con isValid: false si alguna no sonó', async () => {
      findRoom({ played: [1] });

      const response = await verify().expect(200);

      expect(response.body).toMatchObject({
        isValid: false,
        card: {
          songs: [
            { id: 'v2', isPlayed: true },
            { id: 'v1', isPlayed: false },
          ],
        },
      });
    });

    it('responde 401 sin sesión', async () => {
      await request(app.getHttpServer())
        .post(`/bingo/${roomId.toString()}/verify`)
        .send({ playerId: playerId.toString() })
        .expect(401);
      expect(roomModel.findOne).not.toHaveBeenCalled();
    });

    it.each([
      ['sin playerId', {}],
      ['con un playerId inválido', { playerId: 'no-es-un-id' }],
      [
        'con una propiedad extra',
        { playerId: playerId.toString(), isValid: true },
      ],
    ])('responde 400 %s', async (_name, payload) => {
      await verify(payload).expect(400);
      expect(roomModel.findOne).not.toHaveBeenCalled();
    });

    it('responde 404 si la sala no existe o el jugador no está en ella', async () => {
      await verify(undefined, 'no-es-un-id').expect(404);

      findRoom();
      await verify({ playerId: new Types.ObjectId().toString() }).expect(404);

      roomModel.findOne.mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve(null) }),
      });
      await verify().expect(404);
    });

    it('responde 409 si la partida no está en juego', async () => {
      findRoom({ status: 'waiting' });

      await verify().expect(409);
    });

    it('responde 200 con las canciones que sonaron si el cartón es físico', async () => {
      findRoom({ played: [0] }, 'physical');

      const response = await verify().expect(200);

      expect(response.body).toEqual({
        cardType: 'physical',
        song: 2,
        player: { id: playerId.toString(), name: 'Tomi', cardType: 'physical' },
        canContinue: false,
        songs: [{ id: 'v1', number: 1, title: 'Tema 1' }],
      });
    });
  });

  describe('POST /bingo/:id/winners', () => {
    const roomId = new Types.ObjectId();
    const playerId = new Types.ObjectId();
    const rivals = [new Types.ObjectId(), new Types.ObjectId()];
    const enoughSongs = Array.from({ length: body.size ** 2 }, (_, i) => i);
    const query = (room: object | null) => ({
      lean: () => ({ exec: () => Promise.resolve(room) }),
    });
    const findRoom = ({
      players = 3,
      winners = [] as Types.ObjectId[],
      cardType = 'digital',
      status = 'playing',
      played = [0, 1],
    } = {}) =>
      roomModel.findOne.mockReturnValue(
        query({
          _id: roomId,
          hostId: user._id,
          players: [playerId, ...rivals]
            .slice(0, players)
            .map((_id) => ({ _id, name: 'Tomi', cardType })),
          game: {
            ...body,
            status,
            winners,
            songs: [
              { videoId: 'v1', title: 'Tema 1', start: 40 },
              { videoId: 'v2', title: 'Tema 2', start: 55 },
            ],
            cards: [{ playerId, songs: [1, 0] }],
            playback: {
              current: 1,
              phase: 'interval',
              isPaused: true,
              played,
            },
          },
        }),
      );
    const save = (
      payload: object = { playerId: playerId.toString() },
      id = roomId.toString(),
    ) =>
      request(app.getHttpServer())
        .post(`/bingo/${id}/winners`)
        .set('Authorization', authorization)
        .send(payload);

    beforeEach(() => {
      roomModel.findOneAndUpdate.mockReturnValue(query({ _id: roomId }));
    });

    it.each([
      ['con 3 jugadores', {}],
      ['si ya estaba guardado', { winners: [playerId] }],
      ['con cartón físico', { cardType: 'physical', played: enoughSongs }],
    ])('responde 204 sin cuerpo %s', async (_name, options) => {
      findRoom(options);

      const response = await save().expect(204);

      expect(response.body).toEqual({});
      expect(roomModel.findOneAndUpdate.mock.calls[0][1]).toEqual({
        $addToSet: { 'game.winners': playerId },
        $pull: { 'game.calls': playerId },
        $set: { 'game.roundWinner': playerId },
      });
    });

    it.each([
      ['quedan 2 jugadores', { players: 2 }],
      ['de 3 jugadores ya ganó otro', { winners: [rivals[0]] }],
      ['el cartón digital está incompleto', { played: [0] }],
      ['sonaron pocas para un cartón físico', { cardType: 'physical' }],
      ['la partida no empezó', { status: 'waiting' }],
      ['la partida ya terminó', { status: 'finished' }],
    ])('responde 409 si %s', async (_name, options) => {
      findRoom(options);

      await save().expect(409);
      expect(roomModel.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it('responde 401 sin sesión', async () => {
      await request(app.getHttpServer())
        .post(`/bingo/${roomId.toString()}/winners`)
        .send({ playerId: playerId.toString() })
        .expect(401);
      expect(roomModel.findOne).not.toHaveBeenCalled();
    });

    it.each([
      ['sin playerId', {}],
      ['con un playerId inválido', { playerId: 'no-es-un-id' }],
      [
        'con una propiedad extra',
        { playerId: playerId.toString(), isValid: true },
      ],
    ])('responde 400 %s', async (_name, payload) => {
      await save(payload).expect(400);
      expect(roomModel.findOne).not.toHaveBeenCalled();
    });

    it('responde 404 si la sala o el jugador no existen', async () => {
      await save(undefined, 'no-es-un-id').expect(404);

      findRoom();
      await save({ playerId: new Types.ObjectId().toString() }).expect(404);

      roomModel.findOne.mockReturnValue(query(null));
      await save().expect(404);
      expect(roomModel.findOneAndUpdate).not.toHaveBeenCalled();
    });
  });

  describe('/bingo/:id/calls', () => {
    const roomId = new Types.ObjectId();
    const [ana, beto] = [new Types.ObjectId(), new Types.ObjectId()];
    const query = (room: object | null) => ({
      lean: () => ({ exec: () => Promise.resolve(room) }),
    });
    const room = (status = 'playing') => ({
      _id: roomId,
      players: [
        { _id: ana, name: 'Ana', cardType: 'digital' },
        { _id: beto, name: 'Beto', cardType: 'physical' },
      ],
      game: { status, calls: [beto], winners: [ana], roundWinner: ana },
    });
    const path = (id = roomId.toString()) => `/bingo/${id}/calls`;
    const getCalls = (id?: string) =>
      request(app.getHttpServer())
        .get(path(id))
        .set('Authorization', authorization);
    const dismiss = (playerId = beto.toString(), id?: string) =>
      request(app.getHttpServer())
        .delete(`${path(id)}/${playerId}`)
        .set('Authorization', authorization);

    beforeEach(() => {
      roomModel.findOne.mockReturnValue(query(room()));
      roomModel.findOneAndUpdate.mockReturnValue(query({ _id: roomId }));
    });

    it('GET responde 200 con los pendientes y el ganador de la ronda', async () => {
      const response = await getCalls().expect(200);

      expect(response.body).toEqual({
        players: [{ id: beto.toString(), name: 'Beto', cardType: 'physical' }],
        winner: { id: ana.toString(), name: 'Ana', cardType: 'digital' },
        canResume: false,
      });
    });

    it('DELETE responde 204 y saca al jugador de los pendientes', async () => {
      const response = await dismiss().expect(204);

      expect(response.body).toEqual({});
      expect(roomModel.findOneAndUpdate.mock.calls[0][1]).toEqual({
        $pull: { 'game.calls': beto },
      });
    });

    it.each([
      [404, 'la sala no existe', null],
      [409, 'la partida no empezó', room('waiting')],
      [409, 'la partida ya terminó', room('finished')],
    ])('responden %i si %s', async (code, _name, value) => {
      roomModel.findOne.mockReturnValue(query(value));
      roomModel.findOneAndUpdate.mockReturnValue(query(null));

      await getCalls().expect(code);
      await dismiss().expect(code);
    });

    it('responden 404 si un id no es válido', async () => {
      await getCalls('no-es-un-id').expect(404);
      await dismiss(undefined, 'no-es-un-id').expect(404);
      await dismiss('no-es-un-id').expect(404);
      expect(roomModel.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it('responden 401 sin sesión', async () => {
      await request(app.getHttpServer()).get(path()).expect(401);
      await request(app.getHttpServer())
        .delete(`${path()}/${beto.toString()}`)
        .expect(401);
      expect(roomModel.findOneAndUpdate).not.toHaveBeenCalled();
    });
  });

  describe('GET /bingo/app/songs', () => {
    const roomId = new Types.ObjectId();
    const playerId = new Types.ObjectId();
    const songs = Array.from({ length: 9 }, (_, i) => ({
      videoId: `v${i}`,
      title: `Tema ${i}`,
    }));
    let playerAuthorization: string;

    // PlayerGuard busca al jugador (`players.$`) y el servicio, la partida.
    const mockRoom = (
      game: object | null,
      players: object[] = [
        { _id: playerId, name: 'Tomi', cardType: 'digital' },
      ],
    ) =>
      roomModel.findOne.mockImplementation(
        (_filter: unknown, projection: Record<string, number>) => ({
          lean: () => ({
            exec: () =>
              Promise.resolve(
                'players.$' in projection
                  ? { _id: roomId, code: 'NIEVE', players }
                  : game && { _id: roomId, game },
              ),
          }),
        }),
      );
    const getSongs = (token = playerAuthorization) =>
      request(app.getHttpServer())
        .get('/bingo/app/songs')
        .set('Authorization', token);

    beforeAll(async () => {
      const token = await app
        .get(JwtService)
        .signAsync(
          { sub: playerId.toString(), roomId: roomId.toString() },
          { audience: 'player' },
        );
      playerAuthorization = `Bearer ${token}`;
    });

    it('responde 200 con el número y las canciones del cartón', async () => {
      mockRoom({
        status: 'playing',
        size: 3,
        songs,
        cards: [{ playerId, songs: [8, 7, 6, 5, 4, 3, 2, 1, 0] }],
      });

      const response = await getSongs().expect(200);

      expect(response.body).toEqual({
        number: 1,
        size: 3,
        songs: [8, 7, 6, 5, 4, 3, 2, 1, 0].map((i) => ({
          id: `v${i}`,
          title: `Tema ${i}`,
        })),
      });
    });

    it('responde 409 si la partida todavía no empezó', async () => {
      mockRoom({ status: 'waiting', size: 3 });

      await getSongs().expect(409);
    });

    it('responde 401 sin token', async () => {
      await request(app.getHttpServer()).get('/bingo/app/songs').expect(401);
    });

    it('responde 401 con el token del anfitrión', async () => {
      await getSongs(authorization).expect(401);
    });

    it('responde 401 si el jugador ya no está en la sala', async () => {
      roomModel.findOne.mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve(null) }),
      });

      await getSongs().expect(401);
    });
  });

  describe('WebSocket', () => {
    const roomA = new Types.ObjectId();
    const roomB = new Types.ObjectId();
    const foreignRoom = new Types.ObjectId();
    const sockets: Socket[] = [];

    const url = () => {
      const { port } = app.getHttpServer().address() as AddressInfo;

      return `http://localhost:${port}`;
    };
    const connect = (auth: object) => {
      const socket = io(url(), {
        auth,
        transports: ['websocket'],
        reconnection: false,
        forceNew: true,
      });

      sockets.push(socket);
      return socket;
    };
    const connected = (socket: Socket) =>
      new Promise<void>((resolve, reject) => {
        socket.once('connect', () => resolve());
        socket.once('connect_error', reject);
      });
    const hostSocket = async () => {
      const socket = connect({ token: authorization.slice('Bearer '.length) });

      await connected(socket);
      return socket;
    };
    const playerToken = (roomId: Types.ObjectId, playerId = playerOfA) =>
      app
        .get(JwtService)
        .signAsync(
          { sub: playerId.toString(), roomId: roomId.toString() },
          { audience: 'player' },
        );
    const playerSocket = async (roomId: Types.ObjectId) => {
      const socket = connect({ token: await playerToken(roomId) });

      await connected(socket);
      return socket;
    };
    // El jugador está en la sala A solo cuando el test lo dice.
    let playerInRoomA = false;
    let statusOfA = 'waiting';
    let winnersOfA: Types.ObjectId[] = [];
    const enoughSongs = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    let playedOfA = enoughSongs;
    const songsOfA = [{ videoId: 'v1' }, { videoId: 'v2' }];
    const playerOfA = new Types.ObjectId();
    const join = (socket: Socket, roomId: unknown) =>
      socket.timeout(2000).emitWithAck('join-room', roomId) as Promise<{
        ok: boolean;
      }>;

    beforeEach(() => {
      userModel.findById.mockImplementation((id: unknown) => ({
        lean: () => ({
          exec: () =>
            Promise.resolve(String(id) === user._id.toString() ? user : null),
        }),
      }));
      playerInRoomA = false;
      statusOfA = 'waiting';
      winnersOfA = [];
      playedOfA = enoughSongs;
      // Las salas A y B son del anfitrión; la ajena es de otra persona.
      roomModel.findOne.mockImplementation(
        (
          filter: {
            _id: Types.ObjectId;
            hostId?: Types.ObjectId;
            'players._id'?: Types.ObjectId;
            'game.status'?: string;
          },
          projection?: Record<string, number>,
        ) => {
          let result: object | null = null;

          if (filter['players._id']) {
            // Lo que busca el token de un jugador y, al cantar bingo, la
            // partida en juego.
            const statusMatches =
              !('game.status' in filter) || filter['game.status'] === statusOfA;

            result =
              statusMatches &&
              playerInRoomA &&
              filter._id.equals(roomA) &&
              filter['players._id'].equals(playerOfA)
                ? {
                    _id: roomA,
                    code: 'NIEVE',
                    players: [
                      { _id: playerOfA, name: 'Rosa', cardType: 'physical' },
                    ],
                    game: {
                      size: 3,
                      winners: winnersOfA,
                      playback: {
                        current: 8,
                        phase: 'interval',
                        played: playedOfA,
                      },
                    },
                  }
                : null;
          } else if (projection && 'game.status' in projection) {
            result = filter._id.equals(roomA)
              ? { game: { status: statusOfA, songs: songsOfA } }
              : null;
          } else {
            result =
              [roomA, roomB].some((id) => id.equals(filter._id)) &&
              filter.hostId?.equals(user._id)
                ? { _id: filter._id }
                : null;
          }

          return { lean: () => ({ exec: () => Promise.resolve(result) }) };
        },
      );
    });

    afterEach(() => {
      for (const socket of sockets.splice(0)) {
        socket.close();
      }
    });

    it('rechaza la conexión sin token', async () => {
      await expect(connected(connect({}))).rejects.toThrow('unauthorized');
    });

    it('rechaza la conexión con un token inválido', async () => {
      await expect(
        connected(connect({ token: 'no-es-un-jwt' })),
      ).rejects.toThrow('unauthorized');
    });

    it('rechaza la conexión de un jugador que ya no está en la sala', async () => {
      await expect(
        connected(connect({ token: await playerToken(roomA) })),
      ).rejects.toThrow('unauthorized');
    });

    it('acepta la conexión del anfitrión', async () => {
      const socket = await hostSocket();

      expect(socket.connected).toBe(true);
    });

    it('suma al anfitrión a su sala con ok: true', async () => {
      const socket = await hostSocket();

      await expect(join(socket, roomA.toString())).resolves.toEqual({
        ok: true,
      });
    });

    it.each([
      ['ajena', foreignRoom.toString()],
      ['con un id inválido', 'no-es-un-id'],
      ['con un cuerpo que no es texto', { id: roomA.toString() }],
    ])('responde ok: false si la sala es %s', async (_name, roomId) => {
      const socket = await hostSocket();

      await expect(join(socket, roomId)).resolves.toEqual({ ok: false });
    });

    it('avisa solo a la sala donde se registró el jugador', async () => {
      const inRoomA = await hostSocket();
      const inRoomB = await hostSocket();
      await join(inRoomA, roomA.toString());
      await join(inRoomB, roomB.toString());
      const onA = vi.fn();
      const onB = vi.fn();
      inRoomA.on('player-joined', onA);
      inRoomB.on('player-joined', onB);
      const arrivedA = new Promise((resolve) =>
        inRoomA.once('player-joined', resolve),
      );
      roomModel.findOneAndUpdate.mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve({ _id: roomA }) }),
      });

      const response = await request(app.getHttpServer())
        .post('/auth/app/register')
        .send({ code: 'NIEVE', name: 'Tomi', cardType: 'digital' })
        .expect(201);
      await arrivedA;
      // Los mensajes de un socket llegan en orden: cuando vuelve este ack,
      // si hubiera un aviso para la sala B ya habría llegado.
      await join(inRoomB, roomB.toString());

      expect(onA).toHaveBeenCalledExactlyOnceWith({
        roomId: roomA.toString(),
        player: {
          id: response.body.player.id,
          name: 'Tomi',
          cardType: 'digital',
        },
      });
      expect(onB).not.toHaveBeenCalled();
    });

    it('no avisa a quien no se sumó a la sala', async () => {
      const socket = await hostSocket();
      const onJoined = vi.fn();
      socket.on('player-joined', onJoined);
      roomModel.findOneAndUpdate.mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve({ _id: roomA }) }),
      });

      await request(app.getHttpServer())
        .post('/auth/app/register')
        .send({ code: 'NIEVE', name: 'Tomi', cardType: 'digital' })
        .expect(201);
      await join(socket, roomA.toString());

      expect(onJoined).not.toHaveBeenCalled();
    });

    it('acepta la conexión de un jugador de la sala', async () => {
      playerInRoomA = true;

      const socket = await playerSocket(roomA);

      expect(socket.connected).toBe(true);
    });

    it('no deja que un jugador se sume al grupo del anfitrión', async () => {
      playerInRoomA = true;
      const socket = await playerSocket(roomA);

      await expect(join(socket, roomA.toString())).resolves.toEqual({
        ok: false,
      });
    });

    it('avisa a los jugadores de la sala cuando el anfitrión inicia', async () => {
      playerInRoomA = true;
      const player = await playerSocket(roomA);
      const host = await hostSocket();
      await join(host, roomA.toString());
      const onHost = vi.fn();
      host.on('game-started', onHost);
      const started = new Promise<void>((resolve) =>
        player.once('game-started', () => resolve()),
      );
      // La partida ya está en juego: la API responde 204 sin cambiar nada,
      // pero avisa igual.
      roomModel.findOne.mockImplementationOnce(() => ({
        lean: () => ({
          exec: () =>
            Promise.resolve({
              _id: roomA,
              game: { status: 'playing', playlistId: 'PL1', size: 3 },
              players: [{ _id: playerOfA }],
            }),
        }),
      }));

      await request(app.getHttpServer())
        .post(`/bingo/rooms/${roomA.toString()}/start`)
        .set('Authorization', authorization)
        .expect(204);
      await started;
      await join(host, roomA.toString());

      expect(onHost).not.toHaveBeenCalled();
    });

    it('avisa al conectarse a un jugador que llega con la partida empezada', async () => {
      playerInRoomA = true;
      statusOfA = 'playing';
      const socket = connect({ token: await playerToken(roomA) });
      const started = new Promise<void>((resolve) =>
        socket.once('game-started', () => resolve()),
      );

      await connected(socket);
      await started;
    });

    it('le informa por dónde va al que llega con la partida empezada', async () => {
      playerInRoomA = true;
      statusOfA = 'playing';
      const socket = connect({ token: await playerToken(roomA) });
      const changed = new Promise((resolve) =>
        socket.once('playback-changed', resolve),
      );

      await connected(socket);
      await expect(changed).resolves.toEqual({
        song: 1,
        total: 2,
        phase: 'playing',
        isPaused: false,
      });
    });

    it('avisa a los jugadores, sin la canción, cuando cambia el avance', async () => {
      playerInRoomA = true;
      const player = await playerSocket(roomA);
      const host = await hostSocket();
      await join(host, roomA.toString());
      const onHost = vi.fn();
      host.on('playback-changed', onHost);
      const changed = new Promise((resolve) =>
        player.once('playback-changed', resolve),
      );
      roomModel.findOne.mockImplementationOnce(() => ({
        lean: () => ({
          exec: () =>
            Promise.resolve({
              _id: roomA,
              game: { status: 'playing', songs: songsOfA },
            }),
        }),
      }));
      roomModel.findOneAndUpdate.mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve({ _id: roomA }) }),
      });

      await request(app.getHttpServer())
        .put(`/bingo/rooms/${roomA.toString()}/playback`)
        .set('Authorization', authorization)
        .send({ current: 1, phase: 'interval', isPaused: false, played: [1] })
        .expect(204);

      await expect(changed).resolves.toEqual({
        song: 2,
        total: 2,
        phase: 'interval',
        isPaused: false,
      });
      await join(host, roomA.toString());
      expect(onHost).not.toHaveBeenCalled();
    });

    describe('bingo', () => {
      const call = (socket: Socket, message: string) =>
        socket.timeout(2000).emitWithAck(message) as Promise<{ ok: boolean }>;

      beforeEach(() => {
        playerInRoomA = true;
        statusOfA = 'playing';
        roomModel.findOneAndUpdate.mockReturnValue({
          lean: () => ({ exec: () => Promise.resolve({ _id: roomA }) }),
        });
      });

      it('avisa al anfitrión de la sala cuando un jugador canta bingo', async () => {
        const host = await hostSocket();
        await join(host, roomA.toString());
        const player = await playerSocket(roomA);
        const called = new Promise((resolve) =>
          host.once('bingo-called', resolve),
        );

        await expect(call(player, 'bingo')).resolves.toEqual({ ok: true });
        await expect(called).resolves.toEqual({
          roomId: roomA.toString(),
          player: {
            id: playerOfA.toString(),
            name: 'Rosa',
            cardType: 'physical',
          },
        });
      });

      it('deja pendientes los dos bingos si dos jugadores cantan casi a la vez', async () => {
        const [first, second] = [new Types.ObjectId(), new Types.ObjectId()];
        const players = [first, second].map((_id) => ({
          _id,
          name: 'Rosa',
          cardType: 'physical',
        }));
        const calls: Types.ObjectId[] = [];
        roomModel.findOne.mockImplementation(
          (filter: { 'players._id'?: Types.ObjectId }) => ({
            lean: () => ({
              exec: () =>
                Promise.resolve({
                  _id: roomA,
                  code: 'NIEVE',
                  // La proyección `players.$` trae solo al buscado.
                  players: players.filter(
                    ({ _id }) =>
                      !filter['players._id'] ||
                      filter['players._id'].equals(_id),
                  ),
                  game: {
                    status: 'playing',
                    size: 3,
                    songs: songsOfA,
                    playback: { played: enoughSongs },
                    calls,
                  },
                }),
            }),
          }),
        );
        roomModel.findOneAndUpdate.mockImplementation(
          (
            _filter: object,
            update: { $addToSet: { 'game.calls': Types.ObjectId } },
          ) => ({
            lean: () => ({
              exec: () => {
                calls.push(update.$addToSet['game.calls']);
                return Promise.resolve({ _id: roomA });
              },
            }),
          }),
        );
        const sockets = await Promise.all(
          [first, second].map(async (id) => {
            const socket = connect({ token: await playerToken(roomA, id) });
            await connected(socket);
            return socket;
          }),
        );

        await expect(
          Promise.all(sockets.map((socket) => call(socket, 'bingo'))),
        ).resolves.toEqual([{ ok: true }, { ok: true }]);

        const response = await request(app.getHttpServer())
          .get(`/bingo/${roomA.toString()}/calls`)
          .set('Authorization', authorization)
          .expect(200);

        expect(
          response.body.players.map(({ id }: { id: string }) => id),
        ).toEqual(calls.map(String));
        expect(calls).toHaveLength(2);
      });

      it('rechaza el bingo sin avisar si sonaron pocas canciones', async () => {
        playedOfA = [0, 1, 2];
        const host = await hostSocket();
        await join(host, roomA.toString());
        const onCalled = vi.fn();
        host.on('bingo-called', onCalled);
        const player = await playerSocket(roomA);

        await expect(call(player, 'bingo')).resolves.toEqual({
          ok: false,
          reason: 'too-early',
        });
        // Cuando vuelve este ack, un aviso ya habría llegado.
        await join(host, roomA.toString());
        expect(onCalled).not.toHaveBeenCalled();
        expect(roomModel.findOneAndUpdate).not.toHaveBeenCalled();
      });

      it('responde ok: true sin avisar si el jugador ya ganó', async () => {
        winnersOfA = [playerOfA];
        const host = await hostSocket();
        await join(host, roomA.toString());
        const onCalled = vi.fn();
        host.on('bingo-called', onCalled);
        const player = await playerSocket(roomA);

        await expect(call(player, 'bingo')).resolves.toEqual({ ok: true });
        // Cuando vuelve este ack, un aviso ya habría llegado.
        await join(host, roomA.toString());
        expect(onCalled).not.toHaveBeenCalled();
      });

      it('avisa al anfitrión cuando el jugador cancela su bingo', async () => {
        const host = await hostSocket();
        await join(host, roomA.toString());
        const player = await playerSocket(roomA);
        const cancelled = new Promise((resolve) =>
          host.once('bingo-cancelled', resolve),
        );

        await expect(call(player, 'cancel-bingo')).resolves.toEqual({
          ok: true,
        });
        await expect(cancelled).resolves.toEqual({
          roomId: roomA.toString(),
          playerId: playerOfA.toString(),
        });
      });

      it('responde ok: false y no avisa si la partida no está en juego', async () => {
        statusOfA = 'waiting';
        const host = await hostSocket();
        await join(host, roomA.toString());
        const onCalled = vi.fn();
        host.on('bingo-called', onCalled);
        const player = await playerSocket(roomA);

        await expect(call(player, 'bingo')).resolves.toEqual({ ok: false });
        // Cuando vuelve este ack, un aviso ya habría llegado.
        await join(host, roomA.toString());
        expect(onCalled).not.toHaveBeenCalled();
      });

      it('no deja que el anfitrión cante bingo', async () => {
        const host = await hostSocket();

        await expect(call(host, 'bingo')).resolves.toEqual({ ok: false });
      });
    });

    describe('CORS', () => {
      const handshake = (origin: string) =>
        fetch(`${url()}/socket.io/?EIO=4&transport=polling`, {
          headers: { Origin: origin },
        });

      it('permite el origen configurado', async () => {
        const response = await handshake('http://localhost:5173');

        expect(response.headers.get('access-control-allow-origin')).toBe(
          'http://localhost:5173',
        );
      });

      it('no permite otro origen', async () => {
        const response = await handshake('https://otro.example.test');

        expect(response.headers.get('access-control-allow-origin')).toBeNull();
      });
    });
  });
});
