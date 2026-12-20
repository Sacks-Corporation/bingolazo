import type { Player } from '../../types/auth';
import { RegisterForm } from './RegisterForm';
import { RegisterMessage } from './RegisterMessage';
import { WaitingRoom } from './WaitingRoom';

interface RegisterPageProps {
  /** Código que trae el QR, o vacío. */
  code: string;
  /** El jugador, si ya entró a esta sala. */
  player: Player | null;
  isLoading: boolean;
  sessionError: boolean;
  onRetry: () => void;
}

export function RegisterPage({
  code,
  player,
  isLoading,
  sessionError,
  onRetry,
}: RegisterPageProps) {
  const roomCode = player?.roomCode ?? code;

  return (
    // El rojo del encabezado es parte del fondo de la página: así llega a los
    // bordes de la pantalla también en las áreas seguras.
    <main className="pad-safe flex flex-1 flex-col bg-[linear-gradient(var(--color-danger)_calc(env(safe-area-inset-top)+12.5rem),var(--color-cream)_0)]">
      <header className="flex h-50 flex-none flex-col justify-end gap-1.5 p-6 text-paper">
        <p className="flex items-center gap-2 text-sm font-semibold tracking-[1.5px] uppercase">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="flex-none"
          >
            <path d="M9 18V5l12-2v13" />
            <circle cx="6" cy="18" r="3" />
            <circle cx="18" cy="16" r="3" />
          </svg>
          <span className="min-w-0 truncate">
            Bingolazo{roomCode && ` · Sala ${roomCode}`}
          </span>
        </p>
        <h1 className="font-display text-[38px] leading-[1.05] font-extrabold">
          {player ? '¡Ya estás adentro!' : '¡Sumate al bingo!'}
        </h1>
      </header>

      <div className="flex flex-1 flex-col px-6 pt-7 pb-8">
        {isLoading ? (
          <RegisterMessage text="Cargando…" />
        ) : sessionError ? (
          <RegisterMessage
            text="No pudimos conectarnos con la sala. Revisá tu conexión y probá de nuevo."
            onRetry={onRetry}
          />
        ) : player ? (
          <WaitingRoom player={player} />
        ) : (
          <RegisterForm key={code} code={code} />
        )}
      </div>
    </main>
  );
}
