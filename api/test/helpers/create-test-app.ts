import type { INestApplication, ModuleMetadata } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import mongoose from 'mongoose';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/configure-app';

export interface TestApp {
  app: INestApplication;
  close: () => Promise<void>;
}

/**
 * Crea la aplicación con la misma configuración global que main.ts, sin
 * conexión a MongoDB: la conexión real se reemplaza por una de Mongoose creada
 * sin URI. Las variables MONGODB_* falsas están en vitest.config.e2e.mts.
 * `configure` permite agregar `overrideProvider()` sobre el módulo.
 * `close` cierra la aplicación y restaura las variables recibidas en `env`.
 */
export async function createTestApp(
  metadata: ModuleMetadata = {},
  env: Record<string, string> = {},
  configure: (builder: TestingModuleBuilder) => TestingModuleBuilder = (
    builder,
  ) => builder,
): Promise<TestApp> {
  const originals = new Map<string, string | undefined>(
    Object.keys(env).map((name) => [name, process.env[name]]),
  );
  Object.assign(process.env, env);

  const restoreEnv = () => {
    for (const [name, value] of originals) {
      if (value === undefined) {
        delete process.env[name];
      } else {
        process.env[name] = value;
      }
    }
  };

  try {
    const { imports = [], ...rest } = metadata;
    const builder = Test.createTestingModule({
      ...rest,
      imports: [AppModule, ...imports],
    })
      .overrideProvider(getConnectionToken())
      .useValue(mongoose.createConnection());
    const moduleRef = await configure(builder).compile();

    const app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    return {
      app,
      close: async () => {
        try {
          await app.close();
        } finally {
          restoreEnv();
        }
      },
    };
  } catch (error) {
    restoreEnv();
    throw error;
  }
}
