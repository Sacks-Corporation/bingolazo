import { useSearchParams } from 'react-router';
import { useAuth } from '../../hooks/auth';
import { Register } from './Register';

export function RegisterContainer() {
  const [searchParams] = useSearchParams();
  const { player, isLoading, sessionError, retry } = useAuth();

  // El QR trae el código; quien escribe la dirección a mano llega sin él.
  const code = searchParams.get('code')?.trim().toUpperCase() ?? '';
  // Con el QR de otra sala se vuelve a registrar; con el de la suya, no.
  const currentPlayer =
    player && (!code || code === player.roomCode) ? player : null;

  return (
    <Register
      code={code}
      player={currentPlayer}
      isLoading={isLoading}
      sessionError={sessionError}
      onRetry={retry}
    />
  );
}
