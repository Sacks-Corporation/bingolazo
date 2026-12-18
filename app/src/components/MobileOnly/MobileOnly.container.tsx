import { useSyncExternalStore, type ReactNode } from 'react';
import { MobileOnly } from './MobileOnly';

// Se detecta por tipo de puntero y no por ancho: el cartón digital se usa con
// el celular en horizontal y supera los 800 px.
const QUERY = '(pointer: coarse)';

function subscribe(onChange: () => void) {
  const mediaQuery = window.matchMedia(QUERY);
  mediaQuery.addEventListener('change', onChange);
  return () => mediaQuery.removeEventListener('change', onChange);
}

function getSnapshot() {
  return window.matchMedia(QUERY).matches;
}

interface MobileOnlyContainerProps {
  children: ReactNode;
}

export function MobileOnlyContainer({ children }: MobileOnlyContainerProps) {
  const isMobile = useSyncExternalStore(subscribe, getSnapshot);

  return <MobileOnly isMobile={isMobile}>{children}</MobileOnly>;
}
