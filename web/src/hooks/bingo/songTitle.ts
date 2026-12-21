// Copia de app/src/hooks/bingo/songTitle.ts, que suma el artista: la TV tiene
// que mostrar el mismo nombre que ve el jugador en su cartón. Hay que cambiar
// los dos archivos juntos.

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
 * El nombre de la canción y el artista a partir del título del video de
 * YouTube, que suele venir como "Artista - Canción (Official Video)". Del
 * nombre saca el artista, lo que va entre paréntesis o corchetes si es del
 * video (o un "feat."), y los "ft." del final. Si no queda nada, devuelve el
 * título como venía. El artista es la parte anterior al separador, si la hay.
 */
export function getSongTitle(title: string): {
  name: string;
  artist?: string;
} {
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

  if (!name) {
    return { name: title.trim() };
  }

  const artist =
    parts.length > 1
      ? parts[0].replace(FEATURING, '').replace(/\s+/g, ' ').trim()
      : '';

  return artist ? { name, artist } : { name };
}
