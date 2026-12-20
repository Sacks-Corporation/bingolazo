import { BingoOverlay, type BingoCallStatus } from './BingoOverlay';

const MESSAGES: Record<BingoCallStatus, string> = {
  pending: 'Avisando a la pantalla…',
  sent: 'Paramos la música y avisamos a todos en la pantalla.',
  error: 'No pudimos avisar a la pantalla. Revisá tu conexión.',
};

interface BingoOverlayContainerProps {
  name: string;
  status: BingoCallStatus;
  onRetry: () => void;
  onDismiss: () => void;
}

export function BingoOverlayContainer({
  status,
  onRetry,
  ...props
}: BingoOverlayContainerProps) {
  return (
    <BingoOverlay
      {...props}
      message={MESSAGES[status]}
      onRetry={status === 'error' ? onRetry : undefined}
    />
  );
}
