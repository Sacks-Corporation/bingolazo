// web/src/hooks/bingo/songTitle.ts es una copia de este archivo: la TV tiene
// que mostrar el mismo nombre que el cartón. Hay que cambiar los dos juntos.

// Separadores entre artista y canción. Con espacios alrededor, para no cortar
// nombres con guion como "Jay-Z".
const SEPARATOR = /\s+[-–—]\s+/;

// Lo que agregan los canales al título y no es parte del nombre de la canción.
const NOISE =
  /\b(official|oficial|v[ií]deo|videoclip|clip|audio|lyrics?|letra|visualizer|remaster(ed)?|hd|4k|mv|live|en vivo|version|versi[oó]n)\b/i;

// "ft. Otro" o "feat. Otro" al final.
const FEATURING = /\s+(ft|feat|featuring)\.?\s+.*$/i;

// Comillas que envuelven el título: Artista - "Canción".
const QUOTES = /^["'“”‘’«]+|["'“”‘’»]+$/g;

/**
 * El nombre de la canción a partir del título del video de YouTube, que suele
 * venir como "Artista - Canción (Official Video)". Saca el artista, lo que va
 * entre paréntesis o corchetes si es del video (o un "feat."), y los "ft." del
 * final. Si no queda nada, devuelve el título como venía.
 */
export function getSongName(title: string): string {
  const withoutBrackets = title.replace(
    /\s*[([]([^)\]]*)[)\]]/g,
    (group: string, content: string) =>
      NOISE.test(content) || /^(ft|feat|featuring)\b/i.test(content)
        ? ''
        : group,
  );

  // Las partes que son del video ("- Remastered 2011", "- Live") se sacan.
  // De lo que queda, la primera es el artista si hay más de una.
  const parts = withoutBrackets
    .split(SEPARATOR)
    .filter((part, index) => index === 0 || !NOISE.test(part));
  const songParts = parts.length > 1 ? parts.slice(1) : parts;

  const name = songParts
    .join(' - ')
    .replace(FEATURING, '')
    .replace(QUOTES, '')
    .replace(/\s+/g, ' ')
    .trim();

  return name || title.trim();
}
