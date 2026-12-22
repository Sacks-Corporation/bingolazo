import { VerifyMessage, type VerifyMessageAction } from './VerifyMessage';

interface VerifyMessageContainerProps {
  text: string;
  actions: VerifyMessageAction[];
}

export function VerifyMessageContainer(props: VerifyMessageContainerProps) {
  return <VerifyMessage {...props} />;
}
