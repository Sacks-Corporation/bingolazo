import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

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
const PAGES_BASE = '/bingolazo/web/';

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? PAGES_BASE : '/',
  plugins: [react(), tailwindcss()],
  server: { port: 5173, strictPort: true, proxy },
  preview: { port: 5173, strictPort: true, proxy },
}));
