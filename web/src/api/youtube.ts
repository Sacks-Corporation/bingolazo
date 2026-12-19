import type { Playlist } from '../types/youtube';
import { api } from './client';

export async function getPlaylists(): Promise<Playlist[]> {
  const { data } = await api.get<Playlist[]>('/youtube/playlists');

  return data;
}
