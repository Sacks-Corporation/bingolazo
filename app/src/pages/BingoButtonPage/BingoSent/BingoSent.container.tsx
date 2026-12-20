import { BingoSent } from './BingoSent';

interface BingoSentContainerProps {
  cardNumber: number;
  isPending: boolean;
  hasError: boolean;
  onCancel: () => void;
}

export function BingoSentContainer(props: BingoSentContainerProps) {
  return <BingoSent {...props} />;
}
