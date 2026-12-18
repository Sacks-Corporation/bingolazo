import type { MongooseModuleOptions } from '@nestjs/mongoose';
import type { MongoConfig } from '../config/configuration';

// Un fallo de conexión corta el arranque en pocos segundos: hasta 3 intentos
// (el primero más 2 reintentos), cada uno con 5 s para elegir servidor.
export const CONNECTION_RETRY_ATTEMPTS = 2;
export const CONNECTION_RETRY_DELAY_MS = 1000;
export const SERVER_SELECTION_TIMEOUT_MS = 5000;

export function buildMongooseOptions(
  config: MongoConfig,
): MongooseModuleOptions {
  return {
    uri: `mongodb+srv://${config.host}`,
    dbName: config.dbName,
    user: config.username,
    pass: config.password,
    retryAttempts: CONNECTION_RETRY_ATTEMPTS,
    retryDelay: CONNECTION_RETRY_DELAY_MS,
    serverSelectionTimeoutMS: SERVER_SELECTION_TIMEOUT_MS,
  };
}
