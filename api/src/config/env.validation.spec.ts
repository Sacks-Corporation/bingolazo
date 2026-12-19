import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PORT,
  GOOGLE_VARIABLES,
  JWT_SECRET_MIN_LENGTH,
  MONGODB_VARIABLES,
  parseGoogleTokenKey,
  parseJwtSecret,
  parseMongoHost,
  parsePort,
  requireEnv,
  validateEnv,
} from './env.validation';

const fakeMongoEnv = {
  MONGODB_HOST: 'cluster.example.test',
  MONGODB_DB_NAME: 'fake-db',
  MONGODB_USERNAME: 'fake-user',
  MONGODB_PASSWORD: 'fake-pass',
};

const fakeAuthEnv = {
  GOOGLE_CLIENT_ID: 'fake-client-id',
  GOOGLE_CLIENT_SECRET: 'fake-client-secret',
  GOOGLE_TOKEN_KEY: 'a'.repeat(64),
  JWT_SECRET: 'fake-jwt-secret-0123456789-abcdefghij',
};

describe('parsePort', () => {
  it('usa 3000 sin valor o vacío', () => {
    expect(parsePort(undefined)).toBe(DEFAULT_PORT);
    expect(parsePort('')).toBe(DEFAULT_PORT);
    expect(parsePort('  ')).toBe(DEFAULT_PORT);
  });

  it.each([
    ['1', 1],
    ['3000', 3000],
    ['65535', 65535],
  ])('acepta "%s"', (value, expected) => {
    expect(parsePort(value)).toBe(expected);
  });

  it.each(['abc', '0', '-1', '3000abc', '99999', '1.5', '65536'])(
    'rechaza "%s" con un mensaje claro',
    (value) => {
      expect(() => parsePort(value)).toThrow(/PORT inválida/);
    },
  );
});

describe('requireEnv', () => {
  it('devuelve el valor si existe', () => {
    expect(requireEnv('X', 'valor')).toBe('valor');
  });

  it.each([undefined, '', '   '])(
    'falla nombrando la variable si el valor es %j',
    (value) => {
      expect(() => requireEnv('MONGODB_DB_NAME', value)).toThrow(
        'MONGODB_DB_NAME',
      );
    },
  );
});

describe('parseMongoHost', () => {
  it('acepta un host', () => {
    expect(parseMongoHost('cluster.example.test')).toBe('cluster.example.test');
  });

  it('exige el valor', () => {
    expect(() => parseMongoHost('')).toThrow('MONGODB_HOST');
    expect(() => parseMongoHost(undefined)).toThrow('MONGODB_HOST');
  });

  it.each([
    'mongodb+srv://cluster.example.test',
    'user:fake-secret@cluster.example.test',
    'cluster.example.test/fake-db',
  ])('rechaza "%s" sin repetir el valor en el error', (value) => {
    let message = '';
    try {
      parseMongoHost(value);
    } catch (error) {
      message = (error as Error).message;
    }

    expect(message).toContain('MONGODB_HOST');
    expect(message).not.toContain('fake-secret');
    expect(message).not.toContain(value);
  });
});

describe('validateEnv', () => {
  it('devuelve el entorno si es válido', () => {
    const env = { PORT: '4000', ...fakeMongoEnv, ...fakeAuthEnv };
    expect(validateEnv(env)).toBe(env);
    expect(validateEnv({ ...fakeMongoEnv, ...fakeAuthEnv })).toEqual({
      ...fakeMongoEnv,
      ...fakeAuthEnv,
    });
  });

  it('falla si PORT es inválido', () => {
    expect(() =>
      validateEnv({ ...fakeMongoEnv, ...fakeAuthEnv, PORT: 'abc' }),
    ).toThrow(/PORT inválida/);
  });

  it.each(MONGODB_VARIABLES)('falla nombrando %s si falta', (name) => {
    const env: Record<string, unknown> = { ...fakeMongoEnv, ...fakeAuthEnv };
    delete env[name];

    expect(() => validateEnv(env)).toThrow(name);
  });

  it.each(MONGODB_VARIABLES)('falla nombrando %s si está vacía', (name) => {
    expect(() =>
      validateEnv({ ...fakeMongoEnv, ...fakeAuthEnv, [name]: '' }),
    ).toThrow(name);
  });

  it('no incluye los valores en el mensaje de error', () => {
    const env = {
      ...fakeMongoEnv,
      ...fakeAuthEnv,
      MONGODB_HOST: 'u:fake-secret@host',
    };

    expect(() => validateEnv(env)).toThrow(/MONGODB_HOST/);
    expect(() => validateEnv(env)).not.toThrow(/fake-secret/);
  });

  it.each(GOOGLE_VARIABLES)('falla nombrando %s si falta', (name) => {
    const env: Record<string, unknown> = { ...fakeMongoEnv, ...fakeAuthEnv };
    delete env[name];

    expect(() => validateEnv(env)).toThrow(name);
  });

  it('falla nombrando JWT_SECRET si falta o es corto, sin repetir el valor', () => {
    const base = { ...fakeMongoEnv, ...fakeAuthEnv };
    const withoutSecret: Record<string, unknown> = { ...base };
    delete withoutSecret.JWT_SECRET;

    expect(() => validateEnv(withoutSecret)).toThrow('JWT_SECRET');
    expect(() => validateEnv({ ...base, JWT_SECRET: 'corto-secreto' })).toThrow(
      /JWT_SECRET/,
    );
    expect(() =>
      validateEnv({ ...base, JWT_SECRET: 'corto-secreto' }),
    ).not.toThrow(/corto-secreto/);
  });
});

describe('parseGoogleTokenKey', () => {
  it('acepta 32 bytes en hexadecimal', () => {
    expect(parseGoogleTokenKey('0aF'.repeat(21) + '1')).toHaveLength(64);
  });

  it.each([undefined, '', 'a'.repeat(63), 'z'.repeat(64)])(
    'rechaza %j nombrando la variable',
    (value) => {
      expect(() => parseGoogleTokenKey(value)).toThrow('GOOGLE_TOKEN_KEY');
    },
  );

  it('se valida al arrancar, sin repetir el valor', () => {
    const env = {
      ...fakeMongoEnv,
      ...fakeAuthEnv,
      GOOGLE_TOKEN_KEY: 'corta-secreta',
    };

    expect(() => validateEnv(env)).toThrow('GOOGLE_TOKEN_KEY');
    expect(() => validateEnv(env)).not.toThrow(/corta-secreta/);
  });
});

describe('parseJwtSecret', () => {
  it('acepta un secreto con el largo mínimo', () => {
    const secret = 'a'.repeat(JWT_SECRET_MIN_LENGTH);
    expect(parseJwtSecret(secret)).toBe(secret);
  });

  it('rechaza un secreto más corto', () => {
    expect(() => parseJwtSecret('a'.repeat(JWT_SECRET_MIN_LENGTH - 1))).toThrow(
      'JWT_SECRET',
    );
  });
});
