import type { GameSetup, Room } from '../types/bingo';
import { api } from './client';

export async function createRoom(setup: GameSetup): Promise<Room> {
  const { data } = await api.post<Room>('/bingo/rooms', setup);

  return data;
}
