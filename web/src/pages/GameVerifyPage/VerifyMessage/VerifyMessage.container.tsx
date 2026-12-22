import { VerifyMessage } from './VerifyMessage';

interface VerifyMessageContainerProps {
  text: string;
  onRetry?: () => void;
  onBack?: () => void;
}

export function VerifyMessageContainer(props: VerifyMessageContainerProps) {
  return <VerifyMessage {...props} />;
}
