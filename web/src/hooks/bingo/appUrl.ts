const APP_URL: string | undefined = import.meta.env.VITE_APP_URL;

export interface AppUrl {
  /** Dirección para escribir a mano, sin protocolo ni barra final. */
  display: string;
  /** Dirección que lleva el QR, con el código de la sala. */
  registerUrl: (code: string) => string;
}

/**
 * Dirección de `app/` desde `VITE_APP_URL`, o `null` si falta o no es una URL
 * http(s) válida. Se arma con `#` porque `app/` usa rutas con hash.
 */
function parseAppUrl(value: string | undefined): AppUrl | null {
  if (!value) {
    return null;
  }

  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return null;
  }

  const path = url.pathname.replace(/\/+$/, '');
  const base = `${url.origin}${path}`;

  return {
    display: `${url.host}${path}`,
    registerUrl: (code) =>
      `${base}/#/register?code=${encodeURIComponent(code)}`,
  };
}

export const appUrl = parseAppUrl(APP_URL);
