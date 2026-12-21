import type { YoutubeApi } from '../../types/youtube';

const YOUTUBE_API_URL = 'https://www.youtube.com/iframe_api';
// El script carga a su vez otro que no avisa si falla.
const TIMEOUT_MS = 15_000;

let apiPromise: Promise<YoutubeApi> | null = null;

/** Carga la IFrame API de YouTube una sola vez. Si falla se puede reintentar. */
export function loadYoutubeApi(): Promise<YoutubeApi> {
  apiPromise ??= new Promise<YoutubeApi>((resolve, reject) => {
    const script = document.createElement('script');

    const fail = () => {
      clearTimeout(timer);
      script.remove();
      apiPromise = null;
      reject(new Error('No se pudo cargar la API de YouTube.'));
      // Si quedara `YT`, el script creería que ya está cargando. Lo declara con
      // `var`, así que no se puede borrar con `delete`.
      window.YT = undefined;
    };
    const timer = setTimeout(fail, TIMEOUT_MS);

    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(timer);
      resolve(window.YT as YoutubeApi);
    };
    script.src = YOUTUBE_API_URL;
    script.async = true;
    script.onerror = fail;
    document.head.appendChild(script);
  });

  return apiPromise;
}
