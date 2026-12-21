/** Entre qué partes del video arranca un fragmento, para saltear la intro. */
export const FRAGMENT_WINDOW = { from: 0.25, to: 0.6 };
/** Segundos del final del video que un fragmento no toca. */
export const END_MARGIN = 10;

/**
 * El segundo desde el que suena una canción: uno al azar entre el 25 % y el
 * 60 % del video, sin pasar nunca de donde el fragmento de `duration` segundos
 * ya pisaría el final. Sin la duración del video (`length`) arranca en 0.
 */
export function pickFragmentStart(
  length: number | undefined,
  duration: number,
  random: () => number = Math.random,
): number {
  if (length === undefined) {
    return 0;
  }

  const limit = length - duration - END_MARGIN;

  if (limit <= 0) {
    return 0;
  }

  const from = Math.ceil(length * FRAGMENT_WINDOW.from);
  const to = Math.floor(Math.min(length * FRAGMENT_WINDOW.to, limit));

  // El video es corto para la ventana: se arranca lo más tarde que entra.
  if (to < from) {
    return to;
  }

  return from + Math.floor(random() * (to - from + 1));
}
