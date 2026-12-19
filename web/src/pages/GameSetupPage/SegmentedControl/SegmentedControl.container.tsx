import { useId } from 'react';
import { SegmentedControl } from './SegmentedControl';

interface SegmentedControlContainerProps<T extends number> {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

export function SegmentedControlContainer<T extends number>({
  label,
  options,
  value,
  onChange,
}: SegmentedControlContainerProps<T>) {
  const id = useId();

  return (
    <SegmentedControl
      id={id}
      label={label}
      options={options}
      value={value}
      onChange={onChange}
    />
  );
}
