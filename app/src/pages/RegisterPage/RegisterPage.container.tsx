import { useSearchParams } from 'react-router';
import { useAuth } from '../../hooks/auth';
import { RegisterPage } from './RegisterPage';

export function RegisterPageContainer() {
  const [searchParams] = useSearchParams();
  const { player, isLoading, sessionError, retry } = useAuth();

  // El QR trae el código; quien escribe la dirección a mano llega sin él.
  const code = searchParams.get('code')?.trim().toUpperCase() ?? '';
  // Con el QR de otra sala se vuelve a registrar; con el de la suya, no.
  const currentPlayer =
    player && (!code || code === player.roomCode) ? player : null;

  return (
    <RegisterPage
      code={code}
      player={currentPlayer}
      isLoading={isLoading}
      sessionError={sessionError}
      onRetry={retry}
    />
  );
}
