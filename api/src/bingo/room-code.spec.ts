import { describe, expect, it } from 'vitest';
import { generateRoomCode, ROOM_WORDS } from './room-code';

describe('generateRoomCode', () => {
  it('usa palabras fáciles de escribir y sin repetir', () => {
    expect(new Set(ROOM_WORDS).size).toBe(ROOM_WORDS.length);
    for (const word of ROOM_WORDS) {
      expect(word).toMatch(/^[A-Z]{4,10}$/);
    }
  });

  it('devuelve una palabra de la lista', () => {
    expect(ROOM_WORDS).toContain(generateRoomCode(false));
  });

  it('agrega dos cifras si se lo piden', () => {
    expect(generateRoomCode(true)).toMatch(/^[A-Z]+[1-9]\d$/);
  });
});
