// El formato de `contentDetails.duration`: `PT3M45S`, `PT1H2M3S`, `P1DT2H`.
const ISO_DURATION = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/;

/**
 * Segundos de una duración ISO 8601 de YouTube, o `undefined` si está vacía, es
 * inválida o es de cero (`P0D`, lo que informan los vivos).
 */
export function parseIsoDuration(
  value: string | undefined,
): number | undefined {
  const match = ISO_DURATION.exec(value ?? '');

  if (!match) {
    return undefined;
  }

  const [days, hours, minutes, seconds] = match
    .slice(1)
    .map((part) => Number(part ?? 0));
  const total = days * 86400 + hours * 3600 + minutes * 60 + seconds;

  return total > 0 ? total : undefined;
}
