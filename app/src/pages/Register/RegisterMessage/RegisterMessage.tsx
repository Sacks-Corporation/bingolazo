interface RegisterMessageProps {
  text: string;
  /** Si está, muestra el botón para reintentar. */
  onRetry?: () => void;
}

export function RegisterMessage({ text, onRetry }: RegisterMessageProps) {
  return (
    <>
      <p role="status" className="text-lg leading-normal text-ink-muted">
        {text}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-auto h-15 flex-none rounded-full bg-danger text-[19px] font-bold text-white active:bg-danger-dark"
        >
          Reintentar
        </button>
      )}
    </>
  );
}
