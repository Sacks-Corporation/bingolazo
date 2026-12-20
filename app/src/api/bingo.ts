import type { PlayerCard } from '../types/bingo';
import { api } from './client';

export async function getCard(): Promise<PlayerCard> {
  const { data } = await api.get<PlayerCard>('/bingo/app/songs');

  return data;
}
