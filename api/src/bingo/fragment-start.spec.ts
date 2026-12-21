import { describe, expect, it } from 'vitest';
import { pickFragmentStart } from './fragment-start';

const lowest = () => 0;
const highest = () => 0.999999;

describe('pickFragmentStart', () => {
  it('elige entre el 25 % y el 60 % del video', () => {
    expect(pickFragmentStart(200, 45, lowest)).toBe(50);
    expect(pickFragmentStart(200, 45, highest)).toBe(120);
  });

  it('usa Math.random por defecto y devuelve un entero de la ventana', () => {
    const start = pickFragmentStart(201, 30);

    expect(Number.isInteger(start)).toBe(true);
    expect(start).toBeGreaterThanOrEqual(51);
    expect(start).toBeLessThanOrEqual(120);
  });

  it('no deja que el fragmento pise el final del video', () => {
    // 100 - 45 - 10 = 45, antes del 60 %.
    expect(pickFragmentStart(100, 45, highest)).toBe(45);
  });

  it('usa el límite si queda antes del 25 %', () => {
    // 75.5 - 60 - 10 = 5.5
    expect(pickFragmentStart(75.5, 60, highest)).toBe(5);
    expect(pickFragmentStart(75.5, 60, lowest)).toBe(5);
  });

  it.each([
    ['no se sabe la duración', undefined],
    ['el video dura justo el fragmento y el margen', 55],
    ['el video es más corto que el fragmento', 20],
  ])('arranca en 0 si %s', (_name, length) => {
    expect(pickFragmentStart(length, 45, highest)).toBe(0);
  });
});
