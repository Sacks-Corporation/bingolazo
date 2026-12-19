import { MAX_INTERVAL, MIN_INTERVAL } from '../../../hooks/bingo';
import { IntervalStepper } from './IntervalStepper';

interface IntervalStepperContainerProps {
  value: number;
  onChange: (value: number) => void;
}

export function IntervalStepperContainer({
  value,
  onChange,
}: IntervalStepperContainerProps) {
  return (
    <IntervalStepper
      value={value}
      canDecrease={value > MIN_INTERVAL}
      canIncrease={value < MAX_INTERVAL}
      onDecrease={() => onChange(Math.max(MIN_INTERVAL, value - 1))}
      onIncrease={() => onChange(Math.min(MAX_INTERVAL, value + 1))}
    />
  );
}
