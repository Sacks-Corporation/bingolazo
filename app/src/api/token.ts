// web y app comparten origen en GitHub Pages, por eso la clave lleva el cliente.
const TOKEN_KEY = 'bingolazo.app.token';

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string): void {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Sin almacenamiento disponible el jugador dura hasta recargar la página.
  }
}

export function clearToken(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Nada que borrar.
  }
}
