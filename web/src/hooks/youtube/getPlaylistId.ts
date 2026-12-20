const YOUTUBE_HOSTS = [
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
];

/**
 * El id de la playlist de un link de YouTube, o null si no tiene una. También
 * sirve el link de un video abierto dentro de una playlist.
 */
export function getPlaylistId(link: string): string | null {
  const text = link.trim();

  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    const id = url.searchParams.get('list');

    return YOUTUBE_HOSTS.includes(url.hostname) && id && /^[\w-]+$/.test(id)
      ? id
      : null;
  } catch {
    return null;
  }
}
