interface BoardMessageProps {
  text: string;
  /** Si está, muestra el botón para reintentar. */
  onRetry?: () => void;
}

export function BoardMessage({ text, onRetry }: BoardMessageProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5 p-8 text-center">
      <p
        role="status"
        className="max-w-md text-lg leading-normal text-ink-muted"
      >
        {text}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="h-12 rounded-full bg-danger px-8 text-[17px] font-bold text-white active:bg-danger-dark"
        >
          Reintentar
        </button>
      )}
    </div>
  );
}
