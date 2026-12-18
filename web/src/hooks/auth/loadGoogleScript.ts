const GOOGLE_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

let scriptPromise: Promise<void> | null = null;

/**
 * Carga el script de Google Identity Services una sola vez. Se llama al montar
 * la pantalla y no en el clic: si el script se carga recién ahí, el navegador
 * puede bloquear el popup por no venir directo del gesto del usuario.
 */
export function loadGoogleScript(): Promise<void> {
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');

    script.src = GOOGLE_SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      // Permite reintentar si la persona vuelve a entrar a la pantalla.
      scriptPromise = null;
      reject(new Error('No se pudo cargar el script de Google.'));
    };
    document.head.appendChild(script);
  });

  return scriptPromise;
}
