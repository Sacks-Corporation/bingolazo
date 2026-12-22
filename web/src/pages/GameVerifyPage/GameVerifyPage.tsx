import type { BingoVerification, Player } from '../../types/bingo';
import { PlayedSongs } from './PlayedSongs';
import { VerifiedCard } from './VerifiedCard';
import { VerifyMessage, type VerifyMessageAction } from './VerifyMessage';
import { VerifyResult } from './VerifyResult';

type GameVerifyPageProps =
  | {
      status: 'message';
      text: string;
      actions: VerifyMessageAction[];
    }
  | {
      status: 'ready';
      verification: BingoVerification;
      winner: Player | null;
      others: Player[];
      canResume: boolean;
      isAccepted: boolean;
      isLocked: boolean;
      isResolving: boolean;
      error: string | null;
      onAccept: () => void;
      onDismiss: () => void;
      onSave: () => void;
      onNewGame: () => void;
    };

export function GameVerifyPage(props: GameVerifyPageProps) {
  if (props.status === 'message') {
    return <VerifyMessage text={props.text} actions={props.actions} />;
  }

  const { verification } = props;

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-10 bg-stage p-6 text-cream scheme-dark sm:p-12 lg:flex-row lg:gap-16 lg:short:py-6 desktop:p-20">
      <VerifyResult
        verification={verification}
        winner={props.winner}
        others={props.others}
        canResume={props.canResume}
        isAccepted={props.isAccepted}
        isLocked={props.isLocked}
        isResolving={props.isResolving}
        error={props.error}
        onAccept={props.onAccept}
        onDismiss={props.onDismiss}
        onSave={props.onSave}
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
