import axios from 'axios';
import { useCallback, useEffect, useRef, useState } from 'react';
import { loadGoogleScript } from './loadGoogleScript';
import { useAuth } from './useAuth';

const GOOGLE_CLIENT_ID: string | undefined = import.meta.env
  .VITE_GOOGLE_CLIENT_ID;

// El permiso de YouTube es de solo lectura: la API lista las playlists propias.
const GOOGLE_SCOPE =
  'openid email profile https://www.googleapis.com/auth/youtube.readonly';

type ScriptStatus = 'loading' | 'ready' | 'failed';

const MESSAGES = {
  missingClientId:
    'Falta configurar VITE_GOOGLE_CLIENT_ID: no se puede ingresar con Google.',
  scriptFailed:
    'No pudimos cargar Google. Revisá tu conexión y recargá la página.',
  popupBlocked:
    'Tu navegador bloqueó la ventana de Google. Permití los popups para este sitio y probá de nuevo.',
  rejected: 'Google no aceptó el ingreso. Probá de nuevo.',
  unavailable:
    'No pudimos conectar con Google o con el servidor. Probá de nuevo en unos minutos.',
  unknown: 'No pudimos completar el ingreso. Probá de nuevo.',
} as const;

function exchangeErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;

    if (status === 400 || status === 401) {
      return MESSAGES.rejected;
    }

    // Sin respuesta (red caída) o 5xx, entre ellos el 503 de Google caído.
    if (status === undefined || status >= 500) {
      return MESSAGES.unavailable;
    }
  }

  return MESSAGES.unknown;
}

export function useGoogleLogin() {
  const { login } = useAuth();
  const clientRef = useRef<google.accounts.oauth2.CodeClient | null>(null);
  const [scriptStatus, setScriptStatus] = useState<ScriptStatus>('loading');
  const [isExchanging, setIsExchanging] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) {
      return;
    }

    let cancelled = false;

    loadGoogleScript()
      .then(() => {
        if (cancelled) {
          return;
        }

        clientRef.current = google.accounts.oauth2.initCodeClient({
          client_id: GOOGLE_CLIENT_ID,
          scope: GOOGLE_SCOPE,
          ux_mode: 'popup',
          callback: (response) => {
            // Cancelar en la pantalla de Google no es un error.
            if (response.error === 'access_denied') {
              return;
            }

            if (response.error || !response.code) {
              setRequestError(MESSAGES.unknown);
              return;
            }

            setIsExchanging(true);
            login(response.code)
              .catch((error: unknown) => {
                setRequestError(exchangeErrorMessage(error));
              })
              .finally(() => setIsExchanging(false));
          },
          error_callback: (error) => {
            // Cerrar el popup tampoco es un error.
            if (error.type === 'popup_closed') {
              return;
            }

            setRequestError(
              error.type === 'popup_failed_to_open'
                ? MESSAGES.popupBlocked
                : MESSAGES.unknown,
            );
          },
        });
        setScriptStatus('ready');
      })
      .catch(() => {
        if (!cancelled) {
          setScriptStatus('failed');
        }
      });

    return () => {
      cancelled = true;
      clientRef.current = null;
    };
  }, [login]);

  const signIn = useCallback(() => {
    if (!clientRef.current) {
      return;
    }

    setRequestError(null);
    clientRef.current.requestCode();
  }, []);

  let error = requestError;
  if (!GOOGLE_CLIENT_ID) {
    error = MESSAGES.missingClientId;
  } else if (scriptStatus === 'failed') {
    error = MESSAGES.scriptFailed;
  }

  return {
    signIn,
    isLoading: isExchanging,
    isDisabled: !GOOGLE_CLIENT_ID || scriptStatus !== 'ready' || isExchanging,
    error,
  };
}
