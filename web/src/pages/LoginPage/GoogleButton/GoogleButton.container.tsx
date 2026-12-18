import { GoogleButton } from './GoogleButton';

interface GoogleButtonContainerProps {
  isLoading: boolean;
  disabled: boolean;
  onClick: () => void;
}

export function GoogleButtonContainer({
  isLoading,
  disabled,
  onClick,
}: GoogleButtonContainerProps) {
  return (
    <GoogleButton isLoading={isLoading} disabled={disabled} onClick={onClick} />
  );
}
