interface PlaylistOption {
  id: string;
  title: string;
  thumbnail?: string;
  description: string;
  isSelected: boolean;
}

export interface PickerMessage {
  text: string;
  help?: { text: string; linkLabel: string; href: string };
  isError: boolean;
  action: string;
  onAction: () => void;
}

interface PlaylistPickerProps {
  isLoading: boolean;
  message: PickerMessage | null;
  options: PlaylistOption[];
  onChange: (playlistId: string) => void;
  onThumbnailError: (playlistId: string) => void;
}

export function PlaylistPicker({
  isLoading,
  message,
  options,
  onChange,
  onThumbnailError,
}: PlaylistPickerProps) {
  if (isLoading) {
    return (
      <div role="status" className="flex flex-col gap-3">
        <span className="sr-only">Cargando tus playlists…</span>
        {[0, 1, 2].map((row) => (
          <div
            key={row}
            className="h-[88px] animate-pulse rounded-[18px] bg-felt-deep"
          />
        ))}
      </div>
    );
  }

  if (message) {
    return (
      <div
        role={message.isError ? 'alert' : 'status'}
        className="flex flex-col items-start gap-5 rounded-[18px] bg-felt-deep p-6"
      >
        <p className="text-lg leading-normal text-mist">{message.text}</p>
        {message.help && (
          <p className="text-[15px] leading-normal text-mist-dark">
            {message.help.text}{' '}
            <a
              href={message.help.href}
              target="_blank"
              rel="noreferrer"
              className="text-gold underline hover:text-gold-light focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cream"
            >
              {message.help.linkLabel}
            </a>
          </p>
        )}
        <button
          type="button"
          onClick={message.onAction}
          className="h-[52px] cursor-pointer rounded-full bg-cream px-6 text-[17px] font-semibold text-felt-night transition-colors hover:bg-paper focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-gold"
        >
          {message.action}
        </button>
      </div>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label="Playlists"
      // El padding deja lugar al borde de foco, que el scroll recortaría.
      className="-m-1.5 flex min-h-0 flex-col gap-3 p-1.5 lg:overflow-y-auto"
    >
      {options.map(({ id, title, thumbnail, description, isSelected }) => (
        <label
          key={id}
          className={`relative flex h-[88px] flex-none cursor-pointer items-center gap-5 rounded-[18px] border-2 bg-felt-deep py-3 pr-5 pl-3 transition-colors has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-cream ${
            isSelected
              ? 'border-gold'
              : 'border-felt-deep hover:border-felt-border'
          }`}
        >
          <input
            type="radio"
            name="playlist"
            value={id}
            checked={isSelected}
            onChange={() => onChange(id)}
            className="sr-only"
          />
          <span className="flex h-16 w-24 flex-none items-center justify-center overflow-hidden rounded-xl bg-felt-mid text-gold">
            {thumbnail ? (
              <img
                src={thumbnail}
                alt=""
                loading="lazy"
                onError={() => onThumbnailError(id)}
                className="size-full object-cover"
              />
            ) : (
              <svg
                width="28"
                height="28"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 6h13M3 12h13M3 18h8" />
                <path d="M17 15l5 3-5 3z" />
              </svg>
            )}
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="truncate text-xl leading-tight font-semibold">
              {title}
            </span>
            <span className="text-[15px] text-mist-dark">{description}</span>
          </span>
          {isSelected && (
            <span className="flex size-8 flex-none items-center justify-center rounded-full bg-gold text-felt-night">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 12l5 5 9-10" />
              </svg>
            </span>
          )}
        </label>
      ))}
    </div>
  );
}
