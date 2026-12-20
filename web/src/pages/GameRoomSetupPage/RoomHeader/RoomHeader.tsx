import { Logo } from '../../../components/Logo';

interface RoomHeaderProps {
  title: string;
  /** Resto de la línea, que nunca se corta: solo se trunca el título. */
  details: string;
}

export function RoomHeader({ title, details }: RoomHeaderProps) {
  return (
    <header className="flex min-h-[88px] flex-none items-center justify-between gap-x-6 gap-y-3 border-b border-felt-light px-6 py-4 max-sm:flex-wrap sm:px-12 desktop:px-20 2xl:px-28">
      <div className="flex-none">
        <Logo />
      </div>

      <p className="flex max-w-full min-w-0 gap-1.5 text-base text-mist-dark">
        <span className="truncate" title={title}>
          {title}
        </span>
        <span className="flex-none whitespace-nowrap">{details}</span>
      </p>
    </header>
  );
}
