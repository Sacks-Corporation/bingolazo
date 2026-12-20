import { PageMessage } from './PageMessage';

interface PageMessageContainerProps {
  text: string;
  onRetry?: () => void;
}

export function PageMessageContainer(props: PageMessageContainerProps) {
  return <PageMessage {...props} />;
}
