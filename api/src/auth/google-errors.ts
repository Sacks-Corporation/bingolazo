// Por intento (la librería reintenta). Sin límite, un pedido colgado dejaría a
// la persona esperando en vez de dar 503.
export const GOOGLE_TIMEOUT_MS = 5_000;

export function readField(error: unknown, ...path: string[]): unknown {
  let current: unknown = error;

  for (const key of path) {
    if (typeof current !== 'object' || current === null) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[key];
  }

  return current;
}

/** El código o el refresh token vencieron, se revocaron o no son válidos. */
export function isInvalidGrant(error: unknown): boolean {
  return (
    readField(error, 'response', 'data', 'error') === 'invalid_grant' ||
    readField(error, 'message') === 'invalid_grant'
  );
}

/** Solo datos no sensibles: el error completo puede traer el código o secretos. */
export function describeError(error: unknown): string {
  const name = error instanceof Error ? error.name : typeof error;
  const status = readField(error, 'response', 'status');
  const code = readField(error, 'code');

  return [name, status, code]
    .filter((part) => typeof part === 'string' || typeof part === 'number')
    .join(' ');
}
