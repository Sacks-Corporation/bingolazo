const DUPLICATE_KEY_ERROR = 11000;

/** Un valor que ya existe en un índice único (E11000). */
export function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === DUPLICATE_KEY_ERROR
  );
}
