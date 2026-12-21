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

// Lo mínimo que se usa de la IFrame API de YouTube.
// https://developers.google.com/youtube/iframe_api_reference

export interface YoutubePlayer {
  loadVideoById: (options: {
    videoId: string;
    startSeconds: number;
    endSeconds: number;
  }) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  getCurrentTime: () => number;
  /** -1 sin empezar, 0 terminado, 1 reproduciendo, 2 en pausa, 3 cargando. */
  getPlayerState: () => number;
  /** La dirección del video cargado, con su id en `v`. */
  getVideoUrl: () => string;
  getIframe: () => HTMLIFrameElement;
  /** Saca el iframe del DOM. */
  destroy: () => void;
}

export interface YoutubePlayerOptions {
  width: string;
  height: string;
  playerVars: Record<string, number>;
  events: {
    onReady: () => void;
    onStateChange: (event: { data: number }) => void;
    onError: (event: { data: number }) => void;
    onAutoplayBlocked: () => void;
  };
}

export interface YoutubeApi {
  /** Reemplaza `element` por el iframe del reproductor. */
  Player: new (
    element: HTMLElement,
    options: YoutubePlayerOptions,
  ) => YoutubePlayer;
}

declare global {
  interface Window {
    YT?: Partial<YoutubeApi> | undefined;
    onYouTubeIframeAPIReady?: () => void;
  }
}
