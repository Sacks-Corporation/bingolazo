import { Logo } from '../../components/Logo';
import { BingoCard } from './BingoCard';
import { GoogleButton } from './GoogleButton';

interface LoginPageProps {
  isLoading: boolean;
  isDisabled: boolean;
  error: string | null;
  onGoogleClick: () => void;
}

const STEPS = ['Elegí la playlist', 'Compartí el QR', 'Tocá Iniciar y a jugar'];

export function LoginPage({
  isLoading,
  isDisabled,
  error,
  onGoogleClick,
}: LoginPageProps) {
  return (
    <main className="flex min-h-dvh overflow-hidden bg-stage text-cream">
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-12 px-6 py-10 sm:px-12 desktop:px-20 desktop:py-[72px] 2xl:px-28 2xl:py-20">
        <Logo />

        <div className="flex max-w-[640px] flex-col gap-6 2xl:max-w-[760px]">
          <span className="text-base font-semibold tracking-[2px] text-gold uppercase">
            Navidad 2026 · en familia
          </span>
          <h1 className="font-display text-5xl leading-[1.02] font-extrabold tracking-[-1.5px] break-words sm:text-7xl desktop:text-[88px] 2xl:text-[104px]">
            Bingolazo
          </h1>
          <p className="text-lg leading-normal text-mist-mid desktop:text-[22px] 2xl:text-2xl">
            El bingo musical de las fiestas. Conectá tu cuenta de Google para
            elegir una playlist de YouTube. La música suena sola y cada uno
            juega desde su celular o con su cartón impreso.
          </p>
          <div className="mt-4 flex flex-col gap-4">
            <GoogleButton
              isLoading={isLoading}
              disabled={isDisabled}
              onClick={onGoogleClick}
            />
            {error && (
              <p
                role="alert"
                className="text-[15px] leading-normal font-semibold text-danger-soft"
              >
                {error}
              </p>
            )}
            <p className="text-[15px] leading-normal text-mist-dark">
              Usamos tu nombre, tu email y tu foto para identificarte, y solo
              pedimos permiso para leer tus playlists de YouTube. No publicamos
              nada en tu cuenta.
            </p>
          </div>
        </div>

        <ol className="flex flex-wrap gap-x-6 gap-y-4">
          {STEPS.map((step, index) => (
            <li key={step} className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-full bg-felt-dark font-bold text-gold">
                {index + 1}
              </span>
              <span className="text-[17px] text-mist">{step}</span>
            </li>
          ))}
        </ol>
      </div>

      <aside
        aria-hidden="true"
        className="hidden flex-none items-center justify-center bg-felt-deep lg:flex lg:w-[480px] desktop:w-[620px] 2xl:w-[760px]"
      >
        <BingoCard />
      </aside>
    </main>
  );
}
