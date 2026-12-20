import {
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
  type INestApplication,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { getModelToken } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import request from 'supertest';
import {
  afterAll,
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
  const roomModel = { create: vi.fn(), findOne: vi.fn() };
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
});
