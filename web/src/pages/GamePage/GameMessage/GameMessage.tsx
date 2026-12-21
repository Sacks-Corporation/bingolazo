interface GameMessageProps {
  text: string;
  action?: { label: string; onClick: () => void };
}

export function GameMessage({ text, action }: GameMessageProps) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-stage p-6 text-center text-cream scheme-dark">
      <p role={action ? 'alert' : 'status'} className="text-lg text-mist-mid">
        {text}
      </p>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="h-[52px] cursor-pointer rounded-full bg-cream px-6 text-[17px] font-semibold text-felt-night transition-colors hover:bg-paper focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-gold"
        >
          {action.label}
        </button>
      )}
    </main>
  );
}
