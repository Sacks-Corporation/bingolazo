interface PlayerItem {
  id: string;
  name: string;
  initial: string;
  cardLabel: string;
}

interface PlayerListProps {
  players: PlayerItem[];
  totalLabel: string;
  digitalLabel: string;
  physicalLabel: string;
}

export function PlayerList({
  players,
  totalLabel,
  digitalLabel,
  physicalLabel,
}: PlayerListProps) {
  return (
    <div className="flex min-h-0 flex-col gap-6 lg:flex-1 lg:short:gap-4">
      <ul className="flex flex-none flex-wrap gap-3 text-base">
        <li className="rounded-full bg-felt-deep px-4 py-2 font-semibold">
          {totalLabel}
        </li>
        <li className="rounded-full bg-felt-deep px-4 py-2 text-mist">
          {digitalLabel}
        </li>
        <li className="rounded-full bg-felt-deep px-4 py-2 text-mist">
          {physicalLabel}
        </li>
      </ul>

      {players.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-felt-border px-6 py-8 text-center text-lg text-mist-dark">
          Todavía no entró nadie. Los jugadores van a aparecer acá.
        </p>
      ) : (
        // Si hay muchos, scrollea solo la lista. El padding deja lugar al
        // borde de foco de lo que haya adentro.
        <ul className="-m-1.5 grid min-h-0 grid-cols-1 content-start gap-2.5 p-1.5 sm:grid-cols-2 lg:flex-1 lg:grid-cols-1 lg:overflow-y-auto xl:grid-cols-2">
          {players.map(({ id, name, initial, cardLabel }) => (
            <li
              key={id}
              className="flex h-16 items-center gap-3.5 rounded-2xl bg-felt-deep pr-4 pl-3"
            >
              <span
                aria-hidden="true"
                className="flex size-10 flex-none items-center justify-center rounded-full bg-felt-mid text-[17px] font-bold text-gold"
              >
                {initial}
              </span>
              <span className="min-w-0 flex-1 truncate text-lg font-semibold">
                {name}
              </span>
              <span className="flex-none text-sm text-mist-dark">
                {cardLabel}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
