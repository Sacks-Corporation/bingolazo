interface PageMessageProps {
  text: string;
  /** Si está, muestra el botón para reintentar. */
  onRetry?: () => void;
}

export function PageMessage({ text, onRetry }: PageMessageProps) {
  return (
    <>
      <p
        role="status"
        className="self-stretch text-lg leading-normal text-ink-muted"
      >
        {text}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-auto h-15 flex-none self-stretch rounded-full bg-danger text-[19px] font-bold text-white active:bg-danger-dark"
        >
          Reintentar
        </button>
      )}
    </>
  );
}
