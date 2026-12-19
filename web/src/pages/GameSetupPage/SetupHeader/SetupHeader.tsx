import { Logo } from '../../../components/Logo';

interface SetupHeaderProps {
  userName: string;
  picture?: string;
  statusLabel: string;
  statusDotClassName: string;
  onPictureError: () => void;
}

export function SetupHeader({
  userName,
  picture,
  statusLabel,
  statusDotClassName,
  onPictureError,
}: SetupHeaderProps) {
  return (
    <header className="flex min-h-[88px] flex-none flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-felt-light px-6 py-4 sm:px-12 desktop:px-20 2xl:px-28">
      <Logo />

      <div className="flex min-w-0 items-center gap-3 rounded-full bg-felt-deep py-2 pr-4 pl-2 text-[15px]">
        <span className="flex size-9 flex-none items-center justify-center overflow-hidden rounded-full bg-felt-light">
          {picture ? (
            <img
              src={picture}
              alt=""
              // Las fotos de Google fallan si reciben el origen de la página.
              referrerPolicy="no-referrer"
              onError={onPictureError}
              className="size-full object-cover"
            />
          ) : (
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
            </svg>
          )}
        </span>
        <span className="max-w-60 truncate text-mist">{userName}</span>
        <span
          aria-hidden="true"
          className={`size-2 flex-none rounded-full ${statusDotClassName}`}
        />
        <span className="flex-none text-mist-dark">{statusLabel}</span>
      </div>
    </header>
  );
}
