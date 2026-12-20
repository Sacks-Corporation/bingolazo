interface WaitingRoomProps {
  name: string;
  cardLabel: string;
}

export function WaitingRoom({ name, cardLabel }: WaitingRoomProps) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-2xl font-bold wrap-anywhere">Hola, {name}</p>
      <p className="text-lg leading-normal text-ink-muted">
        {cardLabel} Esperá a que empiece la partida.
      </p>
    </div>
  );
}
