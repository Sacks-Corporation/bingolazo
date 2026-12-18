export const DEFAULT_PORT = 3000;

/**
 * Valida PORT: un entero entre 1 y 65535. Sin valor o vacío, usa 3000.
 * Lanza un error con un mensaje claro si el valor no es válido.
 */
export function parsePort(value?: string): number {
  const raw = (value ?? '').trim();

  if (raw === '') {
    return DEFAULT_PORT;
  }

  const port = Number(raw);

  if (!/^\d+$/.test(raw) || port < 1 || port > 65535) {
    throw new Error(
      `Variable de entorno PORT inválida: "${raw}". Debe ser un entero entre 1 y 65535.`,
    );
  }

  return port;
}

export const MONGODB_VARIABLES = [
  'MONGODB_HOST',
  'MONGODB_DB_NAME',
  'MONGODB_USERNAME',
  'MONGODB_PASSWORD',
] as const;

export const GOOGLE_VARIABLES = [
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
] as const;

/**
 * Devuelve el valor de una variable obligatoria. El error nombra la variable,
 * nunca su valor.
 */
export function requireEnv(name: string, value?: string): string {
  if (value === undefined || value.trim() === '') {
    throw new Error(`Falta la variable de entorno ${name}.`);
  }

  return value;
}

/**
 * MONGODB_HOST es solo el host (por ejemplo cluster0.xxxx.mongodb.net): sin
 * esquema, credenciales ni rutas. El error no repite el valor porque podría
 * incluir una contraseña.
 */
export function parseMongoHost(value?: string): string {
  const host = requireEnv('MONGODB_HOST', value).trim();

  if (host.includes('://') || host.includes('@') || host.includes('/')) {
    throw new Error(
      'MONGODB_HOST debe ser solo el host, sin esquema, credenciales ni rutas.',
    );
  }

  return host;
}

export const JWT_SECRET_MIN_LENGTH = 32;

/**
 * JWT_SECRET firma los tokens de sesión: exige un mínimo de caracteres. El
 * error nombra la variable pero nunca repite su valor.
 */
export function parseJwtSecret(value?: string): string {
  const secret = requireEnv('JWT_SECRET', value);

  if (secret.length < JWT_SECRET_MIN_LENGTH) {
    throw new Error(
      `JWT_SECRET debe tener al menos ${JWT_SECRET_MIN_LENGTH} caracteres.`,
    );
  }

  return secret;
}

/**
 * Se usa como `validate` de ConfigModule: corta el arranque si alguna
 * variable de entorno no es válida.
 */
export function validateEnv(
  env: Record<string, unknown>,
): Record<string, unknown> {
  const read = (name: string) =>
    typeof env[name] === 'string' ? (env[name] as string) : undefined;

  parsePort(read('PORT'));
  parseMongoHost(read('MONGODB_HOST'));
  for (const name of MONGODB_VARIABLES) {
    requireEnv(name, read(name));
  }

  for (const name of GOOGLE_VARIABLES) {
    requireEnv(name, read(name));
  }
  parseJwtSecret(read('JWT_SECRET'));

  return env;
}
