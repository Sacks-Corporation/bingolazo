interface SongBannerProps {
  revealed: { name: string; artist?: string } | null;
}

export function SongBanner({ revealed }: SongBannerProps) {
  return (
    // El contenedor va aparte: sus variantes `@2xl` no se aplican a sí mismo.
    <div className="@container w-(--stage) flex-none">
      <div
        role="status"
        className={`flex h-20 min-w-0 items-center rounded-[18px] lg:short:h-16 ${
          revealed
            ? 'gap-3 bg-gold px-4 text-felt-night @2xl:gap-4.5 @2xl:px-7'
            : 'justify-center gap-6 border-2 border-dashed border-gold-dim bg-felt-deep px-4'
        }`}
      >
        {revealed ? (
          <>
            <span className="flex size-10 flex-none items-center justify-center rounded-full bg-felt-night">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="text-gold"
              >
                <path d="M5 12l5 5 9-10" />
              </svg>
            </span>
            <span className="flex-none text-lg font-semibold">Sonó</span>
            {/* En un reproductor angosto el artista va debajo del nombre. */}
            <span className="flex min-w-0 flex-col @2xl:flex-row @2xl:items-center @2xl:gap-4.5">
              <span className="truncate font-display text-[clamp(1.25rem,4.5cqw,2.125rem)] leading-tight font-extrabold">
                {revealed.name}
              </span>
              {revealed.artist && (
                <span className="truncate text-base leading-tight font-medium @2xl:text-lg">
                  {revealed.artist}
                </span>
              )}
            </span>
            <span className="ml-auto flex-none text-sm font-semibold @2xl:text-base">
              ¡Marcala si la tenés!
            </span>
          </>
        ) : (
          <>
            <svg
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="flex-none text-gold"
            >
              <rect x="4" y="11" width="16" height="10" rx="2" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
            <span className="font-display text-[30px] font-bold whitespace-nowrap">
              ¿Qué canción es?
            </span>
            <span className="text-base text-mist-dark">
              El título aparece cuando termina el fragmento
            </span>
          </>
        )}
      </div>
    </div>
  );
}
