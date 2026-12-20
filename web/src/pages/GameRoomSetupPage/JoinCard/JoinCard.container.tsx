import type { AppUrl } from '../../../hooks/bingo/appUrl';
import { JoinCard } from './JoinCard';

// Los códigos van de `NIEVE` a `VILLANCICO27`: el tamaño baja para que los
// largos entren en la tarjeta.
function getCodeClassName(code: string): string {
  if (code.length <= 8) {
    return 'text-[52px] tracking-[8px] short:text-[44px]';
  }

  if (code.length <= 10) {
    return 'text-[44px] tracking-[6px] short:text-[40px]';
  }

  return 'text-4xl tracking-[4px] short:text-[32px]';
}

interface JoinCardContainerProps {
  code: string;
  appUrl: AppUrl | null;
}

export function JoinCardContainer({ code, appUrl }: JoinCardContainerProps) {
  return (
    <JoinCard
      code={code}
      codeClassName={getCodeClassName(code)}
      qrValue={appUrl?.registerUrl(code) ?? null}
      address={appUrl?.display ?? null}
    />
  );
}
