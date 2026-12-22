import type { Playlist, Video } from './youtube.service';

// SOLO DEMO LOCAL: no subir a main. Una playlist fija de 10 canciones que no
// existe en YouTube. `web/` la muestra desde src/hooks/youtube/demoPlaylist.ts.
export const DEMO_VIDEOS: Video[] = [
  { id: 'djV11Xbc914', title: 'a-ha - Take On Me (Official Video)' },
  { id: 'fJ9rUzIMcZQ', title: 'Queen - Bohemian Rhapsody (Official Video)' },
  { id: 'hTWKbfoikeg', title: 'Nirvana - Smells Like Teen Spirit' },
  { id: '9jK-NcRmVcw', title: 'Europe - The Final Countdown' },
  { id: 'Zi_XLOBDo_Y', title: 'Michael Jackson - Billie Jean' },
  { id: 'kJQP7kiw5Fk', title: 'Luis Fonsi - Despacito ft. Daddy Yankee' },
  { id: '4NRXx6U8ABQ', title: 'The Weeknd - Blinding Lights' },
  { id: 'OPf0YbXqDm0', title: 'Mark Ronson - Uptown Funk ft. Bruno Mars' },
  { id: 'JGwWNGJdvx8', title: 'Ed Sheeran - Shape of You' },
  { id: 'pRpeEdMmmQ0', title: 'Shakira - Waka Waka' },
];

export const DEMO_PLAYLIST: Playlist = {
  id: 'DEMO_BINGOLAZO',
  title: 'Demo Bingolazo (10 canciones)',
  videoCount: DEMO_VIDEOS.length,
  privacy: 'unlisted',
};
