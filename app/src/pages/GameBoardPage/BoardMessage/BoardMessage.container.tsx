import { BoardMessage } from './BoardMessage';

interface BoardMessageContainerProps {
  text: string;
  onRetry?: () => void;
}

export function BoardMessageContainer(props: BoardMessageContainerProps) {
  return <BoardMessage {...props} />;
}
