/** Un cartón: posiciones en la lista de canciones de la partida, en orden. */
export type CardSongs = number[];

function keyOf(songs: Iterable<number>): string {
  return [...songs].sort((a, b) => a - b).join(',');
}

function pickRandom<T>(items: T[], random: () => number): T {
  return items[Math.floor(random() * items.length)];
}

export function shuffle<T>(items: T[], random: () => number): T[] {
  const shuffled = [...items];

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return shuffled;
}

/**
 * Arma cartones nuevos que se parezcan lo menos posible entre sí y a los que ya
 * existen. Cada cartón lleva `cardSize` canciones distintas de las `songCount`
 * de la partida, en un orden al azar.
 *
 * Las canciones se eligen de a una. Cada una cuesta lo que suma a la suma de
 * los cuadrados de las coincidencias con cada cartón existente (pasar de `o` a
 * `o + 1` coincidencias cuesta `2o + 1`), y se elige la más barata, al azar
 * entre las empatadas. El cuadrado reparte las coincidencias: prefiere
 * compartir una canción con dos cartones distintos antes que dos canciones con
 * el mismo. Así, mientras alcancen las canciones, no se repite ninguna, y
 * después se usan primero las que están en menos cartones.
 *
 * Si igual sale un cartón idéntico a otro, se cambia una canción por otra.
 * Solo se repite un cartón cuando ya no hay combinaciones libres, por ejemplo
 * si la playlist tiene justo las canciones de un cartón.
 */
export function generateCards(
  songCount: number,
  cardSize: number,
  count: number,
  existing: CardSongs[] = [],
  random: () => number = Math.random,
): CardSongs[] {
  if (cardSize > songCount) {
    throw new RangeError(
      `Un cartón de ${cardSize} canciones necesita al menos ${cardSize} y hay ${songCount}.`,
    );
  }

  // Los cartones que contienen cada canción.
  const cardsBySong: number[][] = Array.from({ length: songCount }, () => []);
  const takenKeys = new Set<string>();
  let cardCount = 0;

  const register = (songs: CardSongs) => {
    for (const song of songs) {
      cardsBySong[song].push(cardCount);
    }

    takenKeys.add(keyOf(songs));
    cardCount++;
  };

  existing.forEach(register);

  const created: CardSongs[] = [];

  for (let n = 0; n < count; n++) {
    const card = buildCard(songCount, cardSize, cardsBySong, cardCount, random);

    if (takenKeys.has(keyOf(card))) {
      swapToFreeCard(card, songCount, cardsBySong, cardCount, takenKeys);
    }

    const ordered = shuffle([...card], random);

    register(ordered);
    created.push(ordered);
  }

  return created;
}

function buildCard(
  songCount: number,
  cardSize: number,
  cardsBySong: number[][],
  cardCount: number,
  random: () => number,
): Set<number> {
  const card = new Set<number>();
  // Coincidencias del cartón en armado con cada cartón existente.
  const overlaps = new Array<number>(cardCount).fill(0);

  while (card.size < cardSize) {
    let bestCost = Infinity;
    let best: number[] = [];

    for (let song = 0; song < songCount; song++) {
      if (card.has(song)) {
        continue;
      }

      let cost = 0;

      for (const other of cardsBySong[song]) {
        cost += 2 * overlaps[other] + 1;
      }

      if (cost < bestCost) {
        bestCost = cost;
        best = [song];
      } else if (cost === bestCost) {
        best.push(song);
      }
    }

    const chosen = pickRandom(best, random);

    card.add(chosen);

    for (const other of cardsBySong[chosen]) {
      overlaps[other]++;
    }
  }

  return card;
}

/**
 * Cambia una canción del cartón por una que no tiene, eligiendo el cambio que
 * deja menos coincidencias y da un cartón que no existe. Si no hay ninguno, lo
 * deja como está.
 */
function swapToFreeCard(
  card: Set<number>,
  songCount: number,
  cardsBySong: number[][],
  cardCount: number,
  takenKeys: Set<string>,
): void {
  const overlaps = new Array<number>(cardCount).fill(0);

  for (const song of card) {
    for (const other of cardsBySong[song]) {
      overlaps[other]++;
    }
  }

  const songs = [...card];
  let best: { out: number; in: number; cost: number } | null = null;

  for (const out of songs) {
    const rest = songs.filter((song) => song !== out);

    // Lo que se ahorra al sacar `out` (de `o` a `o - 1` es `2o - 1`).
    let saved = 0;

    for (const other of cardsBySong[out]) {
      saved += 2 * overlaps[other] - 1;
    }

    for (let song = 0; song < songCount; song++) {
      if (card.has(song)) {
        continue;
      }

      let cost = -saved;

      for (const other of cardsBySong[song]) {
        // Si `out` también estaba en ese cartón, la coincidencia ya bajó.
        const current =
          overlaps[other] - (cardsBySong[out].includes(other) ? 1 : 0);
        cost += 2 * current + 1;
      }

      if (
        (best === null || cost < best.cost) &&
        !takenKeys.has(keyOf([...rest, song]))
      ) {
        best = { out, in: song, cost };
      }
    }
  }

  if (best) {
    card.delete(best.out);
    card.add(best.in);
  }
}
