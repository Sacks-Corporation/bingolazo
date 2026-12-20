import type { GameSetup, Room, RoomSummary } from '../types/bingo';
import { api } from './client';

export async function createRoom(setup: GameSetup): Promise<Room> {
  const { data } = await api.post<Room>('/bingo/rooms', setup);

  return data;
}

export async function getRoom(id: string): Promise<RoomSummary> {
  const { data } = await api.get<RoomSummary>(
    `/bingo/rooms/${encodeURIComponent(id)}`,
  );

  return data;
}
