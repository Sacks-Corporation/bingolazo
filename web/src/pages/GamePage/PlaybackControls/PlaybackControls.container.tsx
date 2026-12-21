import { PlaybackControls } from './PlaybackControls';

interface PlaybackControlsContainerProps {
  isPaused: boolean;
  isInterval: boolean;
  canGoBack: boolean;
  canGoNext: boolean;
  onTogglePause: () => void;
  onNext: () => void;
  onPrevious: () => void;
}

export function PlaybackControlsContainer({
  isPaused,
  isInterval,
  ...props
}: PlaybackControlsContainerProps) {
  let toggleName = isPaused ? 'Reanudar' : 'Pausar';

  if (isInterval) {
    toggleName += ' la cuenta';
  }

  return (
    <PlaybackControls
      {...props}
      isPaused={isPaused}
      toggleName={toggleName}
      nextName={isInterval ? 'Pasar ya a la siguiente' : 'Canción siguiente'}
    />
  );
}
