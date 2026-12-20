import type { AppUrl } from '../../hooks/bingo/appUrl';
import type { GameDuration, Player } from '../../types/bingo';
import { JoinCard } from './JoinCard';
import { PlayerList } from './PlayerList';
import { RoomHeader } from './RoomHeader';

interface GameRoomSetupPageProps {
  title: string;
  videoCount: number;
  duration: GameDuration;
  code: string;
  appUrl: AppUrl | null;
  players: Player[];
  isLoadingPlayers: boolean;
  canStart: boolean;
  isStarting: boolean;
  startError: string | null;
  onStart: () => void;
}

export function GameRoomSetupPage({
  title,
  videoCount,
  duration,
  code,
  appUrl,
  players,
  isLoadingPlayers,
  canStart,
  isStarting,
  startError,
  onStart,
}: GameRoomSetupPageProps) {
  return (
    <div className="flex min-h-dvh flex-col bg-stage text-cream scheme-dark lg:h-dvh">
      <RoomHeader title={title} videoCount={videoCount} duration={duration} />

      <main className="flex min-h-0 flex-1 flex-col gap-10 px-6 py-10 sm:px-12 lg:flex-row lg:gap-12 lg:short:py-6 desktop:gap-16 desktop:px-20 2xl:px-28">
        <JoinCard code={code} appUrl={appUrl} />

        <section className="flex min-h-0 min-w-0 flex-1 flex-col gap-6 lg:short:gap-4">
          <div className="flex flex-none flex-col gap-2">
            <h1 className="font-display text-4xl leading-[1.1] font-extrabold desktop:text-5xl">
              La sala está abierta
            </h1>
            <p className="text-lg text-mist-dark desktop:text-[19px]">
              Cada jugador aparece acá cuando escanea el QR y pone su nombre.
            </p>
          </div>

          <PlayerList players={players} isLoading={isLoadingPlayers} />

          <div className="mt-auto flex flex-none flex-col gap-3.5 lg:short:gap-2">
            <button
              type="button"
              disabled={!canStart}
              aria-busy={isStarting}
              onClick={onStart}
              className="flex h-[84px] flex-none cursor-pointer items-center justify-center gap-4 rounded-full bg-danger-light px-6 font-display text-[32px] font-extrabold text-white transition-colors hover:bg-danger focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-gold disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-danger-light lg:short:h-16"
            >
              <svg
                width="30"
                height="30"
                viewBox="0 0 24 24"
                fill="currentColor"
                className="flex-none"
                aria-hidden="true"
              >
                <path d="M7 4.5v15l12-7.5z" />
              </svg>
              {isStarting ? 'Iniciando…' : 'Iniciar'}
            </button>
            <p
              aria-live="polite"
              className={`text-center text-base ${
                startError ? 'font-semibold text-danger-soft' : 'text-mist-dark'
              }`}
            >
              {startError ??
                'Un clic y el juego corre solo. Podés pausar cuando quieras.'}
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
