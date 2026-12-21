interface PlayedListProps {
  /** La más nueva primero. */
  songs: { number: number; name: string; isNew: boolean }[];
}

export function PlayedList({ songs }: PlayedListProps) {
  return (
    <aside className="flex min-h-0 flex-none flex-col gap-4 rounded-3xl bg-felt-deep p-6 lg:w-80">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-2xl font-bold">Ya sonaron</h2>
        <span className="text-[15px] text-mist-dark">{songs.length}</span>
      </div>

      {songs.length === 0 ? (
        <p className="text-[15px] text-mist-dark">
          Las canciones van a aparecer acá.
        </p>
      ) : (
        <ul className="-mx-2.5 min-h-0 flex-1 overflow-y-auto">
          {songs.map(({ number, name, isNew }) => (
            <li
              key={number}
              className={`flex h-[50px] items-center gap-3 px-2.5 ${
                isNew
                  ? 'rounded-xl bg-felt-light'
                  : 'border-t border-felt-light'
              }`}
            >
              <span className="w-7 flex-none text-right text-[15px] font-bold text-gold">
                {number}
              </span>
              <span
                className={`min-w-0 flex-1 truncate text-base ${
                  isNew ? 'font-semibold' : 'text-mist'
                }`}
              >
                {name}
              </span>
              {isNew && (
                <span className="flex-none text-[13px] font-semibold text-gold">
                  Nueva
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
