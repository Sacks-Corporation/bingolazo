interface PlayedSongsProps {
  songs: { number: number; name: string }[];
}

export function PlayedSongs({ songs }: PlayedSongsProps) {
  return (
    <section
      aria-label="Canciones que sonaron"
      className="flex max-h-[70dvh] w-full max-w-[526px] flex-none flex-col gap-4 rounded-3xl bg-cream p-6 text-ink shadow-[0_30px_60px_rgba(0,0,0,0.35)] scheme-light lg:max-h-[calc(100dvh-10rem)] lg:w-[526px]"
    >
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-display text-[28px] font-extrabold text-danger">
          Ya sonaron
        </h2>
        <span className="flex-none text-sm font-semibold text-ink-muted">
          {songs.length === 1 ? '1 canción' : `${songs.length} canciones`}
        </span>
      </div>

      {songs.length === 0 ? (
        <p className="text-base text-ink-muted">Todavía no sonó ninguna.</p>
      ) : (
        // Con foco se puede recorrer con el teclado o el control remoto.
        <ul
          tabIndex={0}
          className="grid min-h-0 grid-cols-2 content-start gap-x-4 overflow-y-auto focus-visible:outline-3 focus-visible:outline-gold"
        >
          {songs.map(({ number, name }) => (
            <li
              key={number}
              className="flex min-w-0 items-baseline gap-2.5 border-t border-line py-2.5"
            >
              <span className="w-7 flex-none text-right text-sm font-bold text-danger">
                {number}
              </span>
              <span className="min-w-0 text-base leading-tight font-semibold wrap-anywhere">
                {name}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
