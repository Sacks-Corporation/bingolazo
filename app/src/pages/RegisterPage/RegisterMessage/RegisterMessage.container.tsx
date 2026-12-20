import { RegisterMessage } from './RegisterMessage';

interface RegisterMessageContainerProps {
  text: string;
  onRetry?: () => void;
}

export function RegisterMessageContainer(props: RegisterMessageContainerProps) {
  return <RegisterMessage {...props} />;
}
