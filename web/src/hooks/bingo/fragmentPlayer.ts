import type {
  FragmentState,
  GameSongs,
  Playback,
  PlaybackPhase,
} from '../../types/bingo';
import type { YoutubePlayer } from '../../types/youtube';
import { loadYoutubeApi } from '../youtube';

const TICK_MS = 100;
/** Lo que puede retroceder el video hasta el keyframe anterior a donde arranca. */
const EARLY_TOLERANCE_S = 3;
/** Recién pedido un video, el reproductor puede seguir informando el anterior. */
const SETTLE_MS = 500;
const MAX_FAILURES = 3;
/** Lo máximo que se espera a que una canción empiece a sonar. */
const LOADING_TIMEOUT_MS = 20_000;

// Los valores de `YT.PlayerState` que se usan.
const ENDED = 0;
const PLAYING = 1;

/**
 * Hace sonar un fragmento de cada canción, con un intervalo entre una y otra.
 * El estado vive acá y no en React porque lo cambian los eventos del
 * reproductor y los timers, que necesitan siempre el último.
 */
export function createFragmentPlayer(
  { songs, duration, interval, playback }: GameSongs,
  save: (playback: Playback) => void,
) {
  // Desde qué segundo del fragmento suena la canción actual: no es 0 si se
  // retoma una que se había cortado. Al menos le queda uno: si no, el video
  // arrancaría ya terminado.
  let resumeAt =
    playback.phase === 'playing' ? Math.min(playback.elapsed, duration - 1) : 0;
  let state: FragmentState = {
    current: playback.current,
    phase: playback.phase === 'playing' ? 'loading' : playback.phase,
    isPaused: playback.isPaused,
    isAutoplayBlocked: false,
    isPlayerReady: false,
    played: playback.played,
    remaining: Math.ceil(duration - resumeAt),
    intervalLeft:
      playback.phase === 'interval'
        ? Math.max(0, interval - playback.elapsed) * 1000
        : interval * 1000,
  };
  // Lo último que se guardó como canción actual: una que todavía no sonó, o que
  // falla, no se guarda.
  let confirmed = {
    current: playback.current,
    phase: playback.phase,
    elapsed: playback.elapsed,
  };
  const listeners = new Set<() => void>();

  let container: HTMLElement | null = null;
  // Cambia al desmontar: lo que llegue de un reproductor anterior se ignora.
  let generation = 0;
  let instance: YoutubePlayer | null = null;
  /** El reproductor, una vez que está listo. */
  let player: YoutubePlayer | null = null;
  /** Si ya se le pidió la canción actual. */
  let isLoaded = false;
  let loadedAt = 0;
  let lastTick = 0;
  let failures = 0;
  let firstFailed = 0;
  // Hasta esta posición ya se reintentó: si vuelve a fallar, se saltea. Así cada
  // Reintentar avanza y unos videos rotos no traban la partida.
  let retriedUpTo = -1;
  let loadingFor = 0;
  /** Lo que hace Reintentar, según qué falló. */
  let resume: () => void = () => undefined;

  const set = (changes: Partial<FragmentState>) => {
    state = { ...state, ...changes };
    listeners.forEach((listener) => listener());
  };

  // Mientras carga una canción vale lo último que se guardó.
  const getElapsed = () => {
    let elapsed = confirmed.elapsed;

    if (state.phase === 'interval') {
      elapsed = interval - state.intervalLeft / 1000;
    } else if (state.phase === 'playing' && player) {
      elapsed = player.getCurrentTime() - songs[state.current].start;
    }

    return Math.round(Math.min(Math.max(elapsed, 0), duration) * 10) / 10;
  };

  const persist = (phase?: PlaybackPhase) => {
    if (phase === 'finished') {
      confirmed = { ...confirmed, phase, elapsed: 0 };
    } else if (phase) {
      confirmed = { current: state.current, phase, elapsed: getElapsed() };
    } else {
      confirmed = { ...confirmed, elapsed: getElapsed() };
    }

    save({ ...confirmed, isPaused: state.isPaused, played: state.played });
  };

  const isFragment = () =>
    state.phase === 'loading' || state.phase === 'playing';

  // En pausa no se pide: se escucharía un instante.
  const load = () => {
    if (!player || isLoaded || state.isPaused || !isFragment()) {
      return;
    }

    const { id, start } = songs[state.current];

    player.loadVideoById({
      videoId: id,
      startSeconds: start + resumeAt,
      // Solo de respaldo: el fragmento se corta por la posición del video.
      endSeconds: start + duration + 2,
    });
    isLoaded = true;
    loadedAt = performance.now();
  };

  const stop = () => {
    player?.stopVideo();
    isLoaded = false;
  };

  const goTo = (current: number) => {
    stop();
    loadingFor = 0;
    resumeAt = 0;
    set({
      current,
      phase: 'loading',
      remaining: duration,
      isAutoplayBlocked: false,
    });
    load();
  };

  const showError = (onRetry: () => void) => {
    stop();
    resume = onRetry;
    set({ phase: 'error', isAutoplayBlocked: false });
  };

  const retryFailed = () => {
    retriedUpTo = state.current;
    failures = 0;
    goTo(firstFailed);
  };

  const finish = () => {
    // Las últimas fallaron: se avisa y se reintentan antes de dar por
    // terminada la partida.
    if (failures > 0) {
      showError(retryFailed);
      return;
    }

    stop();
    set({ phase: 'finished', isAutoplayBlocked: false });
    persist('finished');
  };

  const advance = () => {
    if (state.current + 1 < songs.length) {
      goTo(state.current + 1);
    } else {
      finish();
    }
  };

  const reveal = () => {
    stop();
    set({
      phase: 'interval',
      intervalLeft: interval * 1000,
      remaining: 0,
      isAutoplayBlocked: false,
      played: state.played.includes(state.current)
        ? state.played
        : [...state.played, state.current],
    });
    persist('interval');
  };

  const fail = () => {
    if (!isFragment()) {
      return;
    }

    if (state.current <= retriedUpTo) {
      advance();
      return;
    }

    if (failures === 0) {
      firstFailed = state.current;
    }

    failures++;

    const isLast = state.current + 1 === songs.length;

    // Varias seguidas es un problema general: no hay que gastar la playlist.
    // En la última lo resuelve `finish`.
    if (failures >= MAX_FAILURES && !isLast) {
      showError(retryFailed);
    } else {
      advance();
    }
  };

  // El error de un video anterior puede llegar después de pedir el siguiente:
  // el reproductor todavía informa el anterior. Si no informa ninguno, cuenta.
  const isFromAnotherVideo = (source: YoutubePlayer) => {
    const videoId = /[?&]v=([^&]+)/.exec(source.getVideoUrl())?.[1];

    return videoId !== undefined && videoId !== songs[state.current].id;
  };

  const followVideo = () => {
    if (!player || !isLoaded || !isFragment()) {
      return;
    }

    if (performance.now() - loadedAt < SETTLE_MS) {
      return;
    }

    const playerState = player.getPlayerState();

    if (state.isPaused) {
      // La pausa puede haber llegado antes de que el video arrancara.
      if (playerState === PLAYING) {
        player.pauseVideo();
      }

      return;
    }

    const { start } = songs[state.current];
    const position = player.getCurrentTime();

    // Muy antes de donde arranca es un anuncio o el video anterior.
    if (position < start + resumeAt - EARLY_TOLERANCE_S) {
      return;
    }

    if (state.phase === 'loading') {
      if (playerState !== PLAYING || position >= start + duration) {
        return;
      }

      failures = 0;
      set({ phase: 'playing' });
      persist('playing');
    }

    if (position >= start + duration) {
      reveal();
      return;
    }

    const remaining = Math.min(
      duration,
      Math.ceil(start + duration - position),
    );

    if (remaining !== state.remaining) {
      set({ remaining });
    }
  };

  // Un video que no arranca ni informa un error dejaría la TV cargando. Con el
  // reproductor en PLAYING no está trabado: puede ser un anuncio largo.
  const watchLoading = (elapsed: number) => {
    if (
      state.phase !== 'loading' ||
      state.isPaused ||
      (isLoaded && player?.getPlayerState() === PLAYING)
    ) {
      loadingFor = 0;
      return;
    }

    loadingFor += elapsed;

    if (loadingFor >= LOADING_TIMEOUT_MS) {
      const { current } = state;

      // Sin reproductor el problema no es de la canción: no se saltea.
      if (player && current <= retriedUpTo) {
        fail();
        return;
      }

      showError(() => {
        if (player) {
          retriedUpTo = current;
        }

        goTo(current);
      });
    }
  };

  const tick = () => {
    const now = performance.now();
    const elapsed = now - lastTick;
    lastTick = now;

    // YouTube le pone al iframe el título del video, que delata la canción.
    if (player) {
      player.getIframe().title = 'Reproductor de YouTube';
    }

    if (state.phase !== 'interval') {
      followVideo();
      watchLoading(elapsed);
    } else if (!state.isPaused) {
      const intervalLeft = state.intervalLeft - elapsed;

      if (intervalLeft <= 0) {
        advance();
      } else {
        set({ intervalLeft });
      }
    }
  };

  const connect = () => {
    const ownGeneration = generation;
    const isStale = () => ownGeneration !== generation;

    loadYoutubeApi()
      .then((api) => {
        if (isStale() || !container) {
          return;
        }

        // `destroy()` saca el iframe del DOM: el nodo se crea a mano para que
        // React no lo maneje.
        const node = document.createElement('div');
        container.replaceChildren(node);

        const created = new api.Player(node, {
          width: '100%',
          height: '100%',
          playerVars: { controls: 0, disablekb: 1, rel: 0, playsinline: 1 },
          events: {
            onReady: () => {
              if (!isStale()) {
                player = created;
                created.getIframe().tabIndex = -1;
                set({ isPlayerReady: true });
                load();
              }
            },
            onStateChange: ({ data }) => {
              if (
                !isStale() &&
                data === ENDED &&
                state.phase === 'playing' &&
                performance.now() - loadedAt >= SETTLE_MS
              ) {
                reveal();
              }
            },
            onError: () => {
              if (!isStale() && isLoaded && !isFromAnotherVideo(created)) {
                fail();
              }
            },
            onAutoplayBlocked: () => {
              if (!isStale() && isFragment() && !state.isPaused) {
                set({ isPaused: true, isAutoplayBlocked: true });
                persist();
              }
            },
          },
        });
        instance = created;
      })
      .catch(() => {
        if (
          isStale() ||
          state.phase === 'finished' ||
          state.phase === 'error'
        ) {
          return;
        }

        const { current, phase } = state;

        // En un intervalo la canción ya se reveló: no tiene que volver a sonar.
        showError(
          phase === 'interval'
            ? () => {
                loadingFor = 0;
                set({ phase: 'interval' });
              }
            : () => goTo(current),
        );
      });
  };

  const disconnect = () => {
    generation++;
    instance?.destroy();
    instance = null;
    player = null;
    isLoaded = false;
    container?.replaceChildren();
    set({ isPlayerReady: false });
  };

  const togglePause = () => {
    if (state.phase === 'finished' || state.phase === 'error') {
      return;
    }

    const isPaused = !state.isPaused;
    set({ isPaused, isAutoplayBlocked: false });

    if (isFragment()) {
      if (isPaused) {
        player?.pauseVideo();
      } else if (isLoaded) {
        // En el mismo clic: así vale como gesto para que arranque el audio.
        player?.playVideo();
      } else {
        load();
      }
    }

    persist();
  };

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },

    getState: () => state,

    /** Crea el reproductor dentro de `element`. Devuelve cómo desarmarlo. */
    attach(element: HTMLElement) {
      container = element;
      lastTick = performance.now();
      const timer = setInterval(tick, TICK_MS);
      connect();

      return () => {
        clearInterval(timer);
        disconnect();
        container = null;

        if (state.phase === 'playing') {
          set({ phase: 'loading', remaining: Math.ceil(duration - resumeAt) });
        }
      };
    },

    togglePause,

    /** Pausa la partida. Si ya estaba detenida no cambia nada. */
    pause() {
      if (!state.isPaused) {
        togglePause();
      }
    },

    /** Saca la pausa. Si no estaba en pausa no cambia nada. */
    resume() {
      if (state.isPaused) {
        togglePause();
      }
    },

    next() {
      // Sin reproductor se pasarían canciones que no pueden sonar.
      if (!player) {
        return;
      }

      if (state.phase === 'playing') {
        reveal();
      } else if (state.phase === 'interval' || state.phase === 'loading') {
        advance();
      }
    },

    previous() {
      if (state.phase === 'interval') {
        goTo(state.current);
      } else if (isFragment()) {
        // La anterior que sonó: así no se vuelve a una que falló.
        const before = state.played.filter((i) => i < state.current);

        if (before.length > 0) {
          goTo(Math.max(...before));
        }
      }
    },

    retry() {
      if (state.phase !== 'error') {
        return;
      }

      set({ isPaused: false });
      resume();

      // La API de YouTube no cargó, o el reproductor nunca quedó listo.
      if (!player) {
        disconnect();
        connect();
      }
    },
  };
}
