import {
  ServiceUnavailableException,
  UnauthorizedException,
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
import { GoogleAuthService } from '../src/auth/google-auth.service';
import { Room } from '../src/bingo/schemas/room.schema';
import { User } from '../src/users/schemas/user.schema';
import { createTestApp, type TestApp } from './helpers/create-test-app';

const record = {
  _id: new Types.ObjectId(),
  googleId: 'google-sub-1',
  email: 'ana@example.test',
  name: 'Ana',
  picture: 'https://example.test/ana.png',
  __v: 0,
};

const profile = {
  googleId: record.googleId,
  email: record.email,
  name: record.name,
  picture: record.picture,
};

function query(result: unknown) {
  return { lean: () => ({ exec: () => Promise.resolve(result) }) };
}

describe('Auth (e2e)', () => {
  let testApp: TestApp;
  let app: INestApplication;
  let jwt: JwtService;
  const googleAuth = { exchangeCode: vi.fn() };
  const roomModel = { findOne: vi.fn(), findOneAndUpdate: vi.fn() };
  const userModel = { findOneAndUpdate: vi.fn(), findById: vi.fn() };

  beforeAll(async () => {
    testApp = await createTestApp({}, {}, (builder) =>
      builder
        .overrideProvider(GoogleAuthService)
        .useValue(googleAuth)
        .overrideProvider(getModelToken(User.name))
        .useValue(userModel)
        .overrideProvider(getModelToken(Room.name))
        .useValue(roomModel),
    );
    app = testApp.app;
    jwt = app.get(JwtService);
  });

  afterAll(async () => {
    await testApp.close();
  });

  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe('POST /auth/google', () => {
    it('responde 200 con el token y el usuario público', async () => {
      googleAuth.exchangeCode.mockResolvedValue({
        profile,
        youtubeRefreshToken: 'fake-refresh',
      });
      userModel.findOneAndUpdate.mockReturnValue(query(record));

      const response = await request(app.getHttpServer())
        .post('/auth/google')
        .send({ code: 'fake-code' })
        .expect(200);

      expect(googleAuth.exchangeCode).toHaveBeenCalledWith('fake-code');
      expect(JSON.stringify(userModel.findOneAndUpdate.mock.calls)).toContain(
        'youtubeRefreshToken',
      );
      expect(
        JSON.stringify(userModel.findOneAndUpdate.mock.calls),
      ).not.toContain('fake-refresh');
      expect(response.body.user).toEqual({
        id: record._id.toString(),
        name: 'Ana',
        email: 'ana@example.test',
        picture: 'https://example.test/ana.png',
      });

      const payload = await jwt.verifyAsync<{
        sub: string;
        iat: number;
        exp: number;
      }>(response.body.token, { algorithms: ['HS256'] });
      expect(payload.sub).toBe(record._id.toString());
      expect(payload.exp - payload.iat).toBe(7 * 24 * 60 * 60);
    });

    it('responde 400 sin código', async () => {
      await request(app.getHttpServer())
        .post('/auth/google')
        .send({})
        .expect(400);
      expect(googleAuth.exchangeCode).not.toHaveBeenCalled();
    });

    it('responde 400 con un código vacío', async () => {
      await request(app.getHttpServer())
        .post('/auth/google')
        .send({ code: '' })
        .expect(400);
    });

    it('responde 400 con una propiedad extra', async () => {
      await request(app.getHttpServer())
        .post('/auth/google')
        .send({ code: 'fake-code', extra: true })
        .expect(400);
      expect(googleAuth.exchangeCode).not.toHaveBeenCalled();
    });

    it('responde 401 si Google rechaza el código', async () => {
      googleAuth.exchangeCode.mockRejectedValue(new UnauthorizedException());

      await request(app.getHttpServer())
        .post('/auth/google')
        .send({ code: 'fake-code' })
        .expect(401);
      expect(userModel.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it('responde 503 si Google no está disponible', async () => {
      googleAuth.exchangeCode.mockRejectedValue(
        new ServiceUnavailableException(),
      );

      await request(app.getHttpServer())
        .post('/auth/google')
        .send({ code: 'fake-code' })
        .expect(503);
    });
  });

  describe('GET /auth/me', () => {
    const sign = (sub: string = record._id.toString()) =>
      jwt.signAsync({ sub });

    it('responde 200 con el usuario público', async () => {
      userModel.findById.mockReturnValue(query(record));

      const response = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${await sign()}`)
        .expect(200);

      expect(response.body).toEqual({
        id: record._id.toString(),
        name: 'Ana',
        email: 'ana@example.test',
        picture: 'https://example.test/ana.png',
      });
    });

    it('responde 401 sin token', async () => {
      await request(app.getHttpServer()).get('/auth/me').expect(401);
    });

    it('responde 401 con un token inválido', async () => {
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', 'Bearer no-es-un-jwt')
        .expect(401);
    });

    it('responde 401 con un token firmado con otra clave', async () => {
      const other = new JwtService({
        secret: 'otra-clave-distinta-0123456789-abcdef',
      });
      const token = await other.signAsync({ sub: record._id.toString() });

      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(401);
    });

    it('responde 401 con un token firmado con otro algoritmo', async () => {
      const token = await jwt.signAsync(
        { sub: record._id.toString() },
        { algorithm: 'HS512' },
      );

      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(401);
    });

    it('responde 401 con un token vencido', async () => {
      const token = await jwt.signAsync(
        { sub: record._id.toString() },
        { expiresIn: -10 },
      );

      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(401);
    });

    it('responde 401 si el usuario ya no existe', async () => {
      userModel.findById.mockReturnValue(query(null));

      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${await sign()}`)
        .expect(401);
    });

    it('responde 401 si el sub del token no es un id válido', async () => {
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${await sign('no-es-un-id')}`)
        .expect(401);
      expect(userModel.findById).not.toHaveBeenCalled();
    });
  });

  describe('POST /auth/app/register', () => {
    const roomId = new Types.ObjectId();
    const player = { code: 'NIEVE', name: 'Tomi', cardType: 'digital' };
    const register = (payload: object) =>
      request(app.getHttpServer()).post('/auth/app/register').send(payload);
    const updateRoom = (room: object | null) =>
      roomModel.findOneAndUpdate.mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve(room) }),
      });

    it('responde 201 con el token y el jugador, sin pedir sesión', async () => {
      updateRoom({ _id: roomId });

      const response = await register(player).expect(201);

      expect(response.body).toEqual({
        token: expect.any(String),
        player: {
          id: expect.stringMatching(/^[0-9a-f]{24}$/),
          name: 'Tomi',
          cardType: 'digital',
          roomCode: 'NIEVE',
        },
      });
    });

    it('acepta el código en minúsculas y recorta los espacios', async () => {
      updateRoom({ _id: roomId });

      const response = await register({
        ...player,
        code: ' nieve ',
        name: ' Tomi ',
      }).expect(201);

      expect(response.body.player.name).toBe('Tomi');
      expect(roomModel.findOneAndUpdate.mock.calls[0][0]).toEqual({
        code: 'NIEVE',
      });
    });

    it.each([
      ['sin code', { code: undefined }],
      ['con un code que no es texto', { code: { $ne: null } }],
      ['sin name', { name: undefined }],
      ['con name en blanco', { name: '   ' }],
      ['con name de más de 20 caracteres', { name: 'a'.repeat(21) }],
      ['con un cardType que no existe', { cardType: 'otro' }],
      ['con una propiedad extra', { roomId: 'otra' }],
    ])('responde 400 %s', async (_name, changes) => {
      await register({ ...player, ...changes }).expect(400);
      expect(roomModel.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it('responde 404 si no hay una sala con ese código', async () => {
      updateRoom(null);

      await register(player).expect(404);
    });
  });

  describe('GET /auth/app/me', () => {
    const roomId = new Types.ObjectId();
    const playerId = new Types.ObjectId();
    const me = (token: string) =>
      request(app.getHttpServer())
        .get('/auth/app/me')
        .set('Authorization', `Bearer ${token}`);
    const signPlayer = (options: object = {}) =>
      jwt.signAsync(
        { sub: playerId.toString(), roomId: roomId.toString() },
        { audience: 'player', ...options },
      );

    it('responde 200 con el jugador y el código de su sala', async () => {
      roomModel.findOne.mockReturnValue(
        query({
          _id: roomId,
          code: 'NIEVE',
          players: [{ _id: playerId, name: 'Tomi', cardType: 'digital' }],
        }),
      );

      const response = await me(await signPlayer()).expect(200);

      expect(response.body).toEqual({
        id: playerId.toString(),
        name: 'Tomi',
        cardType: 'digital',
        roomCode: 'NIEVE',
      });
    });

    it('acepta el token que entrega el registro', async () => {
      roomModel.findOneAndUpdate.mockReturnValue(query({ _id: roomId }));
      const { body } = await request(app.getHttpServer())
        .post('/auth/app/register')
        .send({ code: 'NIEVE', name: 'Tomi', cardType: 'digital' })
        .expect(201);
      const id = new Types.ObjectId(body.player.id as string);
      roomModel.findOne.mockReturnValue(
        query({
          _id: roomId,
          code: 'NIEVE',
          players: [{ _id: id, name: 'Tomi', cardType: 'digital' }],
        }),
      );

      const response = await me(body.token as string).expect(200);

      expect(response.body).toEqual(body.player);
      expect(roomModel.findOne.mock.calls[0][0]).toEqual({
        _id: roomId,
        'players._id': id,
      });
    });

    it('responde 401 sin token', async () => {
      await request(app.getHttpServer()).get('/auth/app/me').expect(401);
    });

    it('responde 401 con el token del anfitrión', async () => {
      await me(await jwt.signAsync({ sub: record._id.toString() })).expect(401);
      expect(roomModel.findOne).not.toHaveBeenCalled();
    });

    it('responde 401 con un token vencido', async () => {
      await me(await signPlayer({ expiresIn: -10 })).expect(401);
    });

    it('responde 401 si la sala venció o el jugador ya no está', async () => {
      roomModel.findOne.mockReturnValue(query(null));

      await me(await signPlayer()).expect(401);
    });
  });
});
