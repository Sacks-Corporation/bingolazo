interface PlayerHeaderProps {
  name: string;
  roomCode: string;
}

// El diseño muestra a la derecha el número de la canción que suena: queda
// para cuando la API lo informe.
export function PlayerHeader({ name, roomCode }: PlayerHeaderProps) {
  return (
    <header className="flex flex-col gap-0.5 self-stretch">
      <span className="text-xl font-bold wrap-anywhere">{name}</span>
      <span className="text-sm text-ink-muted">
        Cartón físico · sala {roomCode}
      </span>
    </header>
  );
}
