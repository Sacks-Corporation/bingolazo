export const DEFAULT_CORS_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:5174',
  // GitHub Pages de web y app (un origen no lleva ruta).
  'https://sacks-corporation.github.io',
];

/**
 * Convierte el valor de CORS_ORIGINS (lista separada por comas) en un arreglo
 * de orígenes. Si no hay ninguno, devuelve los orígenes por defecto: los locales de web y app y GitHub Pages.
 */
export function parseCorsOrigins(value?: string): string[] {
  const origins = (value ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  return origins.length > 0 ? origins : [...DEFAULT_CORS_ORIGINS];
}
