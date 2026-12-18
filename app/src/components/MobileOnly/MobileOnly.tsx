import type { ReactNode } from 'react';

interface MobileOnlyProps {
  isMobile: boolean;
  children: ReactNode;
}

export function MobileOnly({ isMobile, children }: MobileOnlyProps) {
  if (isMobile) {
    return children;
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-felt-deep p-8 text-center text-cream">
      <h1 className="font-display text-4xl font-bold text-gold">Bingolazo</h1>
      <p className="text-xl font-semibold">
        Bingolazo está disponible solo para celular
      </p>
      <p className="max-w-md text-mist">
        Abrí esta página desde tu teléfono para jugar.
      </p>
    </main>
  );
}
