import type {
  BingoVerification,
  GameSetup,
  GameSongs,
  PendingBingos,
  Playback,
  Player,
  Room,
  RoomSummary,
} from '../types/bingo';
import { api } from './client';

// Los avances se mandan de a uno: un pedido colgado frenaría a los siguientes,
// o dejaría trabado el botón para seguir jugando.
const SAVE_TIMEOUT_MS = 10_000;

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

export async function getGameSongs(id: string): Promise<GameSongs> {
  const { data } = await api.get<GameSongs>(
    `/bingo/rooms/${encodeURIComponent(id)}/songs`,
  );

  return data;
}

export async function verifyBingo(
  id: string,
  playerId: string,
): Promise<BingoVerification> {
  const { data } = await api.post<BingoVerification>(
    `/bingo/${encodeURIComponent(id)}/verify`,
    { playerId },
  );

  return data;
}

export async function saveWinner(id: string, playerId: string): Promise<void> {
  await api.post(
    `/bingo/${encodeURIComponent(id)}/winners`,
    { playerId },
    { timeout: SAVE_TIMEOUT_MS },
  );
}

export async function getPendingBingos(id: string): Promise<PendingBingos> {
  const { data } = await api.get<PendingBingos>(
    `/bingo/${encodeURIComponent(id)}/calls`,
    { timeout: SAVE_TIMEOUT_MS },
  );

  return data;
}

export async function dismissBingo(
  id: string,
  playerId: string,
): Promise<void> {
  await api.delete(
    `/bingo/${encodeURIComponent(id)}/calls/${encodeURIComponent(playerId)}`,
    { timeout: SAVE_TIMEOUT_MS },
  );
}

export async function savePlayback(
  id: string,
  playback: Playback,
): Promise<void> {
  await api.put(`/bingo/rooms/${encodeURIComponent(id)}/playback`, playback, {
    timeout: SAVE_TIMEOUT_MS,
  });
}
