import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppConfig } from './config/configuration';
import { CorsIoAdapter } from './cors-io-adapter';

/**
 * Configuración global compartida entre main.ts y los tests e2e.
 */
export function configureApp(app: INestApplication): void {
  const config = app.get<ConfigService<AppConfig, true>>(ConfigService);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  const corsOrigins = config.get('corsOrigins', { infer: true });

  app.enableCors({ origin: corsOrigins });
  app.useWebSocketAdapter(new CorsIoAdapter(app, corsOrigins));
}
