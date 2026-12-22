export interface VerifyMessageAction {
  label: string;
  isPrimary?: boolean;
  isDisabled?: boolean;
  onClick: () => void;
}

interface VerifyMessageProps {
  text: string;
  actions: VerifyMessageAction[];
}

const BUTTON =
  'min-h-[52px] max-w-full cursor-pointer rounded-full px-6 py-2 text-[17px] font-semibold wrap-anywhere transition-colors focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-gold disabled:cursor-not-allowed disabled:opacity-50';

export function VerifyMessage({ text, actions }: VerifyMessageProps) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-stage p-6 text-center text-cream scheme-dark">
      <p
        role="status"
        className="max-w-3xl font-display text-[32px] leading-tight font-bold wrap-anywhere"
      >
        {text}
      </p>
      <div className="flex max-w-full flex-wrap justify-center gap-4">
        {actions.map(({ label, isPrimary, isDisabled, onClick }) => (
          <button
            key={label}
            type="button"
            onClick={onClick}
            disabled={isDisabled}
            className={`${BUTTON} ${
              isPrimary
                ? 'bg-cream text-felt-night enabled:hover:bg-paper'
                : 'border-2 border-felt-border enabled:hover:bg-felt-deep'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </main>
  );
}
