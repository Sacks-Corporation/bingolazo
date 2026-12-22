import type { BingoVerification } from '../../types/bingo';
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
      onBack: () => void;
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

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-10 bg-stage p-6 text-cream scheme-dark sm:p-12 lg:flex-row lg:gap-16 lg:short:py-6 desktop:p-20">
      <VerifyResult verification={props.verification} onBack={props.onBack} />
      <VerifiedCard verification={props.verification} />
    </main>
  );
}
