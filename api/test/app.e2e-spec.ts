import {
  Body,
  Controller,
  Injectable,
  Post,
  type INestApplication,
} from '@nestjs/common';
import { IsInt, IsString } from 'class-validator';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from './helpers/create-test-app';

class CreateItemDto {
  @IsString()
  name!: string;

  @IsInt()
  quantity!: number;
}

@Injectable()
class ItemsService {
  create(dto: CreateItemDto) {
    return { ...dto, isDtoInstance: dto instanceof CreateItemDto };
  }
}

@Controller('test-items')
class ItemsController {
  // Si la metadata de decoradores no se emite, `items` llega undefined.
  constructor(private readonly items: ItemsService) {}

  @Post()
  create(@Body() dto: CreateItemDto) {
    return this.items.create(dto);
  }
}

describe('Configuración global de la API (e2e)', () => {
  let testApp: TestApp;
  let app: INestApplication;

  beforeAll(async () => {
    testApp = await createTestApp(
      { controllers: [ItemsController], providers: [ItemsService] },
      { CORS_ORIGINS: 'https://bingolazo.test' },
    );
    app = testApp.app;
  });

  afterAll(async () => {
    await testApp.close();
  });

  it('responde 404 en una ruta inexistente', async () => {
    await request(app.getHttpServer()).get('/no-existe').expect(404);
  });

  it('GET /health responde 200 con { status: "ok" }', async () => {
    const response = await request(app.getHttpServer())
      .get('/health')
      .expect(200);

    expect(response.body).toEqual({ status: 'ok' });
  });

  describe('CORS', () => {
    it('acepta un origen configurado', async () => {
      const response = await request(app.getHttpServer())
        .get('/no-existe')
        .set('Origin', 'https://bingolazo.test');

      expect(response.headers['access-control-allow-origin']).toBe(
        'https://bingolazo.test',
      );
    });

    it('no autoriza un origen que no está configurado', async () => {
      const response = await request(app.getHttpServer())
        .get('/no-existe')
        .set('Origin', 'http://localhost:5173');

      expect(response.headers['access-control-allow-origin']).toBeUndefined();
    });
  });

  describe('ValidationPipe', () => {
    it('acepta un body válido, lo transforma a instancia del DTO e inyecta el service', async () => {
      const response = await request(app.getHttpServer())
        .post('/test-items')
        .send({ name: 'cartón', quantity: 2 })
        .expect(201);

      expect(response.body).toEqual({
        name: 'cartón',
        quantity: 2,
        isDtoInstance: true,
      });
    });

    it('rechaza una propiedad desconocida con 400', async () => {
      await request(app.getHttpServer())
        .post('/test-items')
        .send({ name: 'cartón', quantity: 2, extra: true })
        .expect(400);
    });

    it('rechaza un tipo inválido con 400', async () => {
      await request(app.getHttpServer())
        .post('/test-items')
        .send({ name: 'cartón', quantity: 'dos' })
        .expect(400);
    });
  });
});
