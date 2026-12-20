import { BingoOverlay } from './BingoOverlay';

interface BingoOverlayContainerProps {
  name: string;
  onDismiss: () => void;
}

export function BingoOverlayContainer(props: BingoOverlayContainerProps) {
  return <BingoOverlay {...props} />;
}
