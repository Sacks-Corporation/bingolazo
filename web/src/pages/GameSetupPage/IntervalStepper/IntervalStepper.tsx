interface IntervalStepperProps {
  value: number;
  canDecrease: boolean;
  canIncrease: boolean;
  onDecrease: () => void;
  onIncrease: () => void;
}

const BUTTON_CLASS_NAME =
  'size-12 cursor-pointer rounded-xl bg-felt-mid text-[22px] transition-colors hover:bg-felt-light focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cream disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-felt-mid';

export function IntervalStepper({
  value,
  canDecrease,
  canIncrease,
  onDecrease,
  onIncrease,
}: IntervalStepperProps) {
  return (
    <div
      role="group"
      aria-label="Pausa entre temas"
      className="flex items-center justify-between gap-4"
    >
      <span className="text-[15px] font-semibold text-mist">
        Pausa entre temas
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Menos pausa"
          disabled={!canDecrease}
          onClick={onDecrease}
          className={BUTTON_CLASS_NAME}
        >
          −
        </button>
        <output className="w-16 text-center text-xl font-bold">
          {value} s
        </output>
        <button
          type="button"
          aria-label="Más pausa"
          disabled={!canIncrease}
          onClick={onIncrease}
          className={BUTTON_CLASS_NAME}
        >
          +
        </button>
      </div>
    </div>
  );
}
