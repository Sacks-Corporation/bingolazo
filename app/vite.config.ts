import { copyFile } from 'node:fs/promises';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { PATHS } from './src/router/paths.ts';

// Las llamadas a /api se reenvían a la API local sin el prefijo /api, así el
// navegador (también el de un celular en la misma red) solo habla con Vite.
const proxy = {
  '/api': {
    target: 'http://localhost:3000',
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/api/, ''),
  },
  // Socket.IO (WebSocket y polling) va sin prefijo ni rewrite.
  '/socket.io': {
    target: 'http://localhost:3000',
    changeOrigin: true,
    ws: true,
  },
};

// Base de GitHub Pages al compilar y en `vite preview`; en desarrollo, la raíz.
const PAGES_BASE = '/bingolazo/app/';

/**
 * GitHub Pages no reenvía las rutas a index.html, pero responde `/register` con
 * `register.html` si existe: se copia index.html con el nombre de cada ruta.
 */
function pagesRoutes(): Plugin {
  return {
    name: 'pages-routes',
    apply: 'build',
    async writeBundle({ dir = 'dist' }) {
      const routes = Object.values(PATHS).filter((path) => path !== PATHS.home);

      await Promise.all(
        routes.map((path) =>
          copyFile(join(dir, 'index.html'), join(dir, `${path}.html`)),
        ),
      );
    },
  };
}

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? PAGES_BASE : '/',
  plugins: [react(), tailwindcss(), pagesRoutes()],
  server: { port: 5174, strictPort: true, proxy },
  preview: { port: 5174, strictPort: true, proxy },
}));
