import { BingoCall } from './BingoCall';

interface BingoCallContainerProps {
  isPending: boolean;
  hasError: boolean;
  onCall: () => void;
}

export function BingoCallContainer(props: BingoCallContainerProps) {
  return <BingoCall {...props} />;
}
