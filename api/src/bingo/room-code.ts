import { randomInt } from 'node:crypto';

// Sin tildes, eñes ni espacios, para escribirlas fácil desde el celular.
export const ROOM_WORDS = [
  'ABETO',
  'ADORNO',
  'ANGEL',
  'ARBOL',
  'BASTON',
  'BELEN',
  'BENGALA',
  'BOTA',
  'BRINDIS',
  'BUDIN',
  'CAMPANA',
  'CANELA',
  'CARTA',
  'CENA',
  'COMETA',
  'CORONA',
  'DESEO',
  'DUENDE',
  'ESTRELLA',
  'FAMILIA',
  'FIESTA',
  'GALLETA',
  'GORRO',
  'GUIRNALDA',
  'LUCES',
  'MAGIA',
  'MELCHOR',
  'MUERDAGO',
  'NARANJA',
  'NIEVE',
  'NOEL',
  'NUEZ',
  'PAPANOEL',
  'PAVO',
  'PESEBRE',
  'PINO',
  'POSTRE',
  'REGALO',
  'RENO',
  'REYES',
  'RODOLFO',
  'SIDRA',
  'TRINEO',
  'TURRON',
  'VELA',
  'VILLANCICO',
];

/**
 * Una palabra navideña al azar, por ejemplo `NIEVE`. `withNumber` le agrega dos
 * cifras (`NIEVE27`), para cuando las palabras solas están en uso.
 */
export function generateRoomCode(withNumber: boolean): string {
  const word = ROOM_WORDS[randomInt(ROOM_WORDS.length)];

  return withNumber ? `${word}${randomInt(10, 100)}` : word;
}
