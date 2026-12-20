// vite.config.ts también lee estas rutas: al compilar genera un .html por cada
// una, para que GitHub Pages las encuentre. Por eso no llevan parámetros (la
// sala sale del token) y este archivo no importa nada del navegador.
export const PATHS = {
  home: '/',
  register: '/register',
  gameBoard: '/game-board',
  bingoButton: '/bingo-button',
} as const;
