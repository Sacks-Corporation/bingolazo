import type { AuthResponse, User } from '../types/auth';
import { api, AUTH_GOOGLE_PATH } from './client';

export async function loginWithGoogle(code: string): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>(AUTH_GOOGLE_PATH, { code });

  return data;
}

export async function getMe(): Promise<User> {
  const { data } = await api.get<User>('/auth/me');

  return data;
}
