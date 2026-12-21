interface GameHeaderProps {
  number: number;
  total: number;
  /** Porcentaje de canciones por el que va la partida. */
  progress: number;
  isPaused: boolean;
  details: string;
}

export function GameHeader({
  number,
  total,
  progress,
  isPaused,
  details,
}: GameHeaderProps) {
  return (
    <header className="flex min-h-[88px] flex-none flex-wrap items-center gap-x-8 gap-y-3 border-b border-felt-light px-6 py-4 sm:px-12 lg:flex-nowrap lg:short:min-h-16 lg:short:py-2 desktop:px-20">
      <h1 className="font-display text-[30px] font-extrabold whitespace-nowrap">
        Canción {number}{' '}
        <span className="font-semibold text-mist-dark">de {total}</span>
      </h1>
      <div
        aria-hidden="true"
        className="h-2 min-w-24 flex-1 overflow-hidden rounded-full bg-felt-mid"
      >
        <div className="h-full bg-gold" style={{ width: `${progress}%` }} />
      </div>
      <span className="flex items-center gap-2 rounded-full bg-felt-deep px-4 py-2 text-base font-semibold whitespace-nowrap">
        <span
          aria-hidden="true"
          className={`size-2 rounded-full ${isPaused ? 'bg-gold' : 'bg-success'}`}
        />
        {isPaused ? 'En pausa' : 'Automático'}
      </span>
      <span className="text-base whitespace-nowrap text-mist-dark">
        {details}
      </span>
    </header>
  );
}
