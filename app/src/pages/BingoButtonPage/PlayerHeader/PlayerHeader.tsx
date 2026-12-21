interface PlayerHeaderProps {
  name: string;
  roomCode: string;
  songNumber?: number;
}

export function PlayerHeader({
  name,
  roomCode,
  songNumber,
}: PlayerHeaderProps) {
  return (
    <header className="flex items-center justify-between gap-3 self-stretch">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-xl font-bold wrap-anywhere">{name}</span>
        <span className="text-sm text-ink-muted">
          Cartón físico · sala {roomCode}
        </span>
      </div>
      {songNumber !== undefined && (
        <span className="flex flex-none items-center gap-1.5 rounded-full bg-sand px-3 py-1.5 text-[13px] font-semibold text-felt">
          <span aria-hidden="true" className="size-2 rounded-full bg-felt" />
          Canción {songNumber}
        </span>
      )}
    </header>
  );
}
