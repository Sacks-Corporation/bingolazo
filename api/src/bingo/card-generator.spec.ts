import { describe, expect, it } from 'vitest';
import { generateCards, type CardSongs } from './card-generator';

// Generador con semilla (mulberry32): los tests no dependen de la suerte.
function seeded(seed: number): () => number {
  let state = seed;

  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const keyOf = (card: CardSongs) => [...card].sort((a, b) => a - b).join(',');

function overlap(a: CardSongs, b: CardSongs): number {
  const set = new Set(a);

  return b.filter((song) => set.has(song)).length;
}

function maxOverlap(cards: CardSongs[]): number {
  let max = 0;

  for (let i = 0; i < cards.length; i++) {
    for (let j = i + 1; j < cards.length; j++) {
      max = Math.max(max, overlap(cards[i], cards[j]));
    }
  }

  return max;
}

describe('generateCards', () => {
  it.each([
    [9, 3],
    [41, 16],
    [100, 25],
  ])(
    'con %i canciones arma cartones de %i canciones distintas y válidas',
    (songCount, cardSize) => {
      const cards = generateCards(songCount, cardSize, 8, [], seeded(1));

      expect(cards).toHaveLength(8);

      for (const card of cards) {
        expect(card).toHaveLength(cardSize);
        expect(new Set(card).size).toBe(cardSize);
        expect(
          card.every((song) => Number.isInteger(song) && song < songCount),
        ).toBe(true);
      }
    },
  );

  it('no repite canciones entre cartones mientras alcancen', () => {
    // 4 cartones de 16 entran justo en 64 canciones.
    const cards = generateCards(64, 16, 4, [], seeded(2));

    expect(maxOverlap(cards)).toBe(0);
    expect(new Set(cards.flat()).size).toBe(64);
  });

  it('reparte las coincidencias cuando ya no alcanzan', () => {
    // 41 canciones y 10 cartones de 16: alguna coincidencia es inevitable.
    // Con cartones al azar es común que dos compartan 10 o más.
    const cards = generateCards(41, 16, 10, [], seeded(3));

    expect(maxOverlap(cards)).toBeLessThanOrEqual(8);
  });

  it('usa todas las canciones antes de repetir alguna', () => {
    const cards = generateCards(20, 9, 3, [], seeded(4));
    const uses = new Map<number, number>();

    for (const song of cards.flat()) {
      uses.set(song, (uses.get(song) ?? 0) + 1);
    }

    // 27 lugares para 20 canciones: todas una vez y 7 dos veces.
    expect(uses.size).toBe(20);
    expect(Math.max(...uses.values())).toBe(2);
  });

  it('no repite un cartón mientras queden combinaciones libres', () => {
    // Con 17 canciones hay justo 17 cartones posibles de 16.
    const cards = generateCards(17, 16, 17, [], seeded(5));

    expect(new Set(cards.map(keyOf)).size).toBe(17);
  });

  it('tiene en cuenta los cartones que ya existen', () => {
    const existing = generateCards(32, 16, 1, [], seeded(6));
    const [card] = generateCards(32, 16, 1, existing, seeded(7));

    expect(overlap(card, existing[0])).toBe(0);
  });

  it('cambia el orden de las canciones de cada cartón', () => {
    const [card] = generateCards(9, 9, 1, [], seeded(8));

    expect(card).not.toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('da los mismos cartones con la misma secuencia al azar', () => {
    expect(generateCards(41, 16, 5, [], seeded(9))).toEqual(
      generateCards(41, 16, 5, [], seeded(9)),
    );
  });

  it('repite el cartón si la playlist tiene justo las canciones de uno', () => {
    const cards = generateCards(9, 9, 2, [], seeded(10));

    expect(keyOf(cards[0])).toBe(keyOf(cards[1]));
  });

  it('falla si no hay canciones suficientes para un cartón', () => {
    expect(() => generateCards(8, 9, 1)).toThrow(RangeError);
  });
});
