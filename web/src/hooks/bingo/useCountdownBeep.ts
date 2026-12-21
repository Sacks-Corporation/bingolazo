import { useEffect, useRef } from 'react';

// El tono de las cuentas regresivas de cine: 1 kHz, corto y seco.
const FREQUENCY_HZ = 1000;
const LENGTH_S = 0.09;
const VOLUME = 0.2;
/** Subida y bajada del volumen: sin esto se escucha un clic. */
const FADE_S = 0.005;
/** Pasado este tiempo el pitido ya no coincide con el número. */
const MAX_DELAY_MS = 200;

function playBeep(context: AudioContext) {
  const start = context.currentTime;
  const end = start + LENGTH_S;
  const gain = context.createGain();
  const oscillator = context.createOscillator();

  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(VOLUME, start + FADE_S);
  gain.gain.setValueAtTime(VOLUME, end - FADE_S);
  gain.gain.linearRampToValueAtTime(0, end);

  oscillator.frequency.value = FREQUENCY_HZ;
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(end);
}

/**
 * Hace un pitido con cada número de la cuenta regresiva. `seconds` en `null`
 * es que no hay cuenta. En pausa no suena, ni repite el número al reanudar.
 */
export function useCountdownBeep(seconds: number | null, isPaused: boolean) {
  const contextRef = useRef<AudioContext | null>(null);
  const lastRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      void contextRef.current?.close();
      contextRef.current = null;
    },
    [],
  );

  useEffect(() => {
    if (seconds === null) {
      lastRef.current = null;
      return;
    }

    if (isPaused || seconds === lastRef.current) {
      return;
    }

    lastRef.current = seconds;

    const context = (contextRef.current ??= new AudioContext());
    const requestedAt = performance.now();

    // Al recargar, el navegador no deja sonar nada hasta el primer clic: los
    // pitidos que quedaron esperando no tienen que salir todos juntos.
    context.resume().then(
      () => {
        if (performance.now() - requestedAt < MAX_DELAY_MS) {
          playBeep(context);
        }
      },
      () => undefined,
    );
  }, [seconds, isPaused]);
}
