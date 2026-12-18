import axios from 'axios';
import { getToken } from './token';

export const AUTH_GOOGLE_PATH = '/auth/google';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
});

let onUnauthorized: (() => void) | null = null;

/** El AuthContext registra acá cómo cerrar la sesión ante un 401. */
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

api.interceptors.request.use((config) => {
  const token = getToken();

  // El login nunca lleva token: un 401 ahí es un error de login, no una
  // sesión vencida.
  if (token && config.url !== AUTH_GOOGLE_PATH) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }

  return config;
});

api.interceptors.response.use(undefined, (error: unknown) => {
  if (
    axios.isAxiosError(error) &&
    error.response?.status === 401 &&
    error.config?.headers.has('Authorization')
  ) {
    onUnauthorized?.();
  }

  return Promise.reject(error);
});
