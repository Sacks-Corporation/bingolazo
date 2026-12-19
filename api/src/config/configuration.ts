import { parseCorsOrigins } from './cors-origins';
import {
  parseGoogleTokenKey,
  parseJwtSecret,
  parseMongoHost,
  parsePort,
  requireEnv,
} from './env.validation';

export interface MongoConfig {
  host: string;
  dbName: string;
  username: string;
  password: string;
}

export interface GoogleConfig {
  clientId: string;
  clientSecret: string;
  /** Clave en hexadecimal que cifra los refresh tokens guardados. */
  tokenKey: string;
}

export interface JwtConfig {
  secret: string;
}

export interface AppConfig {
  port: number;
  corsOrigins: string[];
  mongodb: MongoConfig;
  google: GoogleConfig;
  jwt: JwtConfig;
}

export function configuration(): AppConfig {
  return {
    port: parsePort(process.env.PORT),
    corsOrigins: parseCorsOrigins(process.env.CORS_ORIGINS),
    mongodb: {
      host: parseMongoHost(process.env.MONGODB_HOST),
      dbName: requireEnv('MONGODB_DB_NAME', process.env.MONGODB_DB_NAME),
      username: requireEnv('MONGODB_USERNAME', process.env.MONGODB_USERNAME),
      password: requireEnv('MONGODB_PASSWORD', process.env.MONGODB_PASSWORD),
    },
    google: {
      clientId: requireEnv('GOOGLE_CLIENT_ID', process.env.GOOGLE_CLIENT_ID),
      clientSecret: requireEnv(
        'GOOGLE_CLIENT_SECRET',
        process.env.GOOGLE_CLIENT_SECRET,
      ),
      tokenKey: parseGoogleTokenKey(process.env.GOOGLE_TOKEN_KEY),
    },
    jwt: {
      secret: parseJwtSecret(process.env.JWT_SECRET),
    },
  };
}
