import { describe, expect, it } from 'vitest';
import { parseIsoDuration } from './parse-iso-duration';

describe('parseIsoDuration', () => {
  it.each([
    ['PT3M45S', 225],
    ['PT1H2M3S', 3723],
    ['P1DT2H', 93600],
    ['PT45S', 45],
    ['PT2M', 120],
  ])('lee %s', (value, seconds) => {
    expect(parseIsoDuration(value)).toBe(seconds);
  });

  it.each(['P0D', '', 'P', 'PT', '3:45', 'PT3X', undefined])(
    'no informa duración para %j',
    (value) => {
      expect(parseIsoDuration(value)).toBeUndefined();
    },
  );
});
