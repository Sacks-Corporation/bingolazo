import { describe, expect, it } from 'vitest';
import {
  CONNECTION_RETRY_ATTEMPTS,
  SERVER_SELECTION_TIMEOUT_MS,
  buildMongooseOptions,
} from './mongoose-options';

const config = {
  host: 'cluster.example.test',
  dbName: 'fake-db',
  username: 'fake-user',
  password: 'fake-pass',
};

describe('buildMongooseOptions', () => {
  it('arma la uri solo con el host, sin credenciales', () => {
    const options = buildMongooseOptions(config);

    expect(options.uri).toBe('mongodb+srv://cluster.example.test');
    expect(options.uri).not.toContain('fake-user');
    expect(options.uri).not.toContain('fake-pass');
  });

  it('pasa dbName, user y pass como opciones', () => {
    expect(buildMongooseOptions(config)).toMatchObject({
      dbName: 'fake-db',
      user: 'fake-user',
      pass: 'fake-pass',
    });
  });

  it('limita los reintentos y el tiempo de selección de servidor', () => {
    expect(buildMongooseOptions(config)).toMatchObject({
      retryAttempts: CONNECTION_RETRY_ATTEMPTS,
      serverSelectionTimeoutMS: SERVER_SELECTION_TIMEOUT_MS,
    });
  });
});
