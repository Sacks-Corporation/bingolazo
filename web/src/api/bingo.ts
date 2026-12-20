import type { GameSetup, Player, Room, RoomSummary } from '../types/bingo';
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

export async function startGame(id: string): Promise<void> {
  await api.post(`/bingo/rooms/${encodeURIComponent(id)}/start`);
}

export async function getPlayers(id: string): Promise<Player[]> {
  const { data } = await api.get<Player[]>(
    `/bingo/rooms/${encodeURIComponent(id)}/players`,
  );

  return data;
}
