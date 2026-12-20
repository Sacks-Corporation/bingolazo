import type { Player, RegisterResponse, Registration } from '../types/auth';
import { api } from './client';

export async function registerPlayer(
  registration: Registration,
): Promise<RegisterResponse> {
  const { data } = await api.post<RegisterResponse>(
    '/auth/app/register',
    registration,
  );

  return data;
}

export async function getMe(): Promise<Player> {
  const { data } = await api.get<Player>('/auth/app/me');

  return data;
}
