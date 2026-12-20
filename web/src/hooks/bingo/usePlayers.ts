import type { Player } from '../../types/bingo';

// PROVISORIO: jugadores de ejemplo del diseño, hasta integrar la API. Cuando
// exista, alcanza con reemplazar `usePlayers` para que lea los reales.
const SAMPLE_PLAYERS: Player[] = [
  { id: '1', name: 'Abuela Rosa', cardType: 'physical' },
  { id: '2', name: 'Tomi', cardType: 'digital' },
  { id: '3', name: 'Lucía', cardType: 'digital' },
  { id: '4', name: 'Tío Martín', cardType: 'physical' },
  { id: '5', name: 'Sofi', cardType: 'digital' },
  { id: '6', name: 'Juan', cardType: 'digital' },
  { id: '7', name: 'Mamá', cardType: 'digital' },
];

/** Jugadores que entraron a la sala. Hoy son de ejemplo. */
export function usePlayers(): Player[] {
  return SAMPLE_PLAYERS;
}
