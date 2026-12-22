import type { Playlist } from '../../types/youtube';

// SOLO DEMO LOCAL: no subir a main. Las canciones están en la API, en
// api/src/youtube/demo-playlist.ts.
export const DEMO_PLAYLIST: Playlist = {
  id: 'DEMO_BINGOLAZO',
  title: 'Demo Bingolazo (10 canciones)',
  thumbnail: 'https://i.ytimg.com/vi/djV11Xbc914/mqdefault.jpg',
  videoCount: 10,
  privacy: 'unlisted',
};
