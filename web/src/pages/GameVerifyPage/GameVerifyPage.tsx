import type { BingoVerification } from '../../types/bingo';
import { PlayedSongs } from './PlayedSongs';
import { VerifiedCard } from './VerifiedCard';
import { VerifyMessage } from './VerifyMessage';
import { VerifyResult } from './VerifyResult';

type GameVerifyPageProps =
  | {
      status: 'message';
      text: string;
      onRetry?: () => void;
      onBack?: () => void;
    }
  | {
      status: 'ready';
      verification: BingoVerification;
      isAccepted: boolean;
      isLocked: boolean;
      isSaving: boolean;
      saveError: string | null;
      onAccept: () => void;
      onBack: () => void;
      onContinue: () => void;
      onNewGame: () => void;
    };

export function GameVerifyPage(props: GameVerifyPageProps) {
  if (props.status === 'message') {
    return (
      <VerifyMessage
        text={props.text}
        onRetry={props.onRetry}
        onBack={props.onBack}
      />
    );
  }

  const { verification } = props;

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-10 bg-stage p-6 text-cream scheme-dark sm:p-12 lg:flex-row lg:gap-16 lg:short:py-6 desktop:p-20">
      <VerifyResult
        verification={verification}
        isAccepted={props.isAccepted}
        isLocked={props.isLocked}
        isSaving={props.isSaving}
        saveError={props.saveError}
        onAccept={props.onAccept}
        onBack={props.onBack}
        onContinue={props.onContinue}
        onNewGame={props.onNewGame}
      />
      {verification.cardType === 'digital' ? (
        <VerifiedCard verification={verification} />
      ) : (
        <PlayedSongs songs={verification.songs} />
      )}
    </main>
  );
}
