interface VerifyMessageProps {
  text: string;
  onRetry?: () => void;
  onBack?: () => void;
}

const BUTTON =
  'h-[52px] cursor-pointer rounded-full px-6 text-[17px] font-semibold transition-colors focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-gold';

export function VerifyMessage({ text, onRetry, onBack }: VerifyMessageProps) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-stage p-6 text-center text-cream scheme-dark">
      <p
        role="status"
        className="max-w-3xl font-display text-[32px] leading-tight font-bold wrap-anywhere"
      >
        {text}
      </p>
      <div className="flex flex-wrap justify-center gap-4">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className={`${BUTTON} bg-cream text-felt-night hover:bg-paper`}
          >
            Reintentar
          </button>
        )}
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className={`${BUTTON} border-2 border-felt-border hover:bg-felt-deep`}
          >
            Volver al juego
          </button>
        )}
      </div>
    </main>
  );
}
