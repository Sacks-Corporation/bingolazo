export type PlaylistPrivacy = 'public' | 'unlisted' | 'private';

export interface Playlist {
  id: string;
  title: string;
  thumbnail?: string;
  videoCount: number;
  privacy: PlaylistPrivacy;
}

/**
 * `disconnected`: la API no tiene permiso para leer YouTube y hay que volver a
 * ingresar. `error`: YouTube o la API no responden; se puede reintentar.
 */
export type PlaylistsStatus = 'loading' | 'ready' | 'disconnected' | 'error';
