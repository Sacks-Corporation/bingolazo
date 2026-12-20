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
  const youtube = { getPlaylist: vi.fn() };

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

    it('responde 204 y pasa la partida a playing', async () => {
      roomModel.findOneAndUpdate.mockReturnValue(query({ _id: roomId }));

      const response = await startGame(roomId.toString()).expect(204);

      expect(response.body).toEqual({});
      expect(roomModel.findOneAndUpdate).toHaveBeenCalledWith(
        expect.objectContaining({ _id: roomId, hostId: user._id }),
        { $set: { 'game.status': 'playing' } },
        expect.anything(),
      );
    });

    it.each([
      [204, 'ya estaba en juego', 'playing'],
      [409, 'no tiene jugadores', 'waiting'],
      [409, 'ya terminó', 'finished'],
    ])('responde %i si la partida %s', async (code, _name, status) => {
      roomModel.findOneAndUpdate.mockReturnValue(query(null));
      roomModel.findOne.mockReturnValue(query({ game: { status } }));

      await startGame(roomId.toString()).expect(code);
    });

    it('responde 401 sin sesión', async () => {
      await request(app.getHttpServer())
        .post(`/bingo/rooms/${roomId.toString()}/start`)
        .expect(401);
      expect(roomModel.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it('responde 404 si no existe o es de otra persona', async () => {
      roomModel.findOneAndUpdate.mockReturnValue(query(null));
      roomModel.findOne.mockReturnValue(query(null));

      await startGame(roomId.toString()).expect(404);
    });

    it('responde 404 si el id no es válido', async () => {
      await startGame('no-es-un-id').expect(404);
      expect(roomModel.findOneAndUpdate).not.toHaveBeenCalled();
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
      // Las salas A y B son del anfitrión; la ajena es de otra persona.
      roomModel.findOne.mockImplementation(
        (filter: { _id: Types.ObjectId; hostId: Types.ObjectId }) => ({
          lean: () => ({
            exec: () =>
              Promise.resolve(
                [roomA, roomB].some((id) => id.equals(filter._id)) &&
                  filter.hostId.equals(user._id)
                  ? { _id: filter._id }
                  : null,
              ),
          }),
        }),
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

    it('rechaza la conexión con el token de un jugador', async () => {
      const token = await app
        .get(JwtService)
        .signAsync(
          { sub: new Types.ObjectId().toString(), roomId: roomA.toString() },
          { audience: 'player' },
        );

      await expect(connected(connect({ token }))).rejects.toThrow(
        'unauthorized',
      );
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
