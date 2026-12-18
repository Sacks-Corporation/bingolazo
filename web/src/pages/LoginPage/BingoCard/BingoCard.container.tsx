import { BingoCard } from './BingoCard';

// Cartón decorativo: los temas y las casillas marcadas son fijos.
const TILE_NAMES = [
  'Noche de Paz',
  'Jingle Bells',
  'Feliz Navidad',
  'Last Christmas',
  'Blanca Navidad',
  'Rodolfo el Reno',
  'Mi Burrito Sabanero',
  'Campana sobre Campana',
  'Los Peces en el Río',
  'Let It Snow',
  'Santa Claus Llegó a la Ciudad',
  'El Tamborilero',
  "Rockin' Around the Christmas Tree",
  'Holly Jolly Christmas',
  'Ven a Cantar',
  'Navidad, Navidad',
];

const MARKED_INDEXES = new Set([0, 2, 5, 7, 10, 15]);

const TILES = TILE_NAMES.map((name, index) => ({
  name,
  marked: MARKED_INDEXES.has(index),
}));

export function BingoCardContainer() {
  return <BingoCard cardNumber="07" tiles={TILES} />;
}
