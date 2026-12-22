interface SegmentedControlProps<T extends number> {
  id: string;
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

export function SegmentedControl<T extends number>({
  id,
  label,
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-labelledby={`${id}-label`}
      className="flex flex-col gap-2.5"
    >
      <span id={`${id}-label`} className="text-[15px] font-semibold text-mist">
        {label}
      </span>
      <div className="grid auto-cols-fr grid-flow-col gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className={`relative flex h-[52px] cursor-pointer items-center justify-center rounded-xl text-[17px] font-semibold transition-colors has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-cream ${
              option.value === value
                ? 'bg-gold text-felt-night'
                : 'bg-felt-mid hover:bg-felt-light'
            }`}
          >
            <input
              type="radio"
              name={id}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </div>
    </div>
  );
}
