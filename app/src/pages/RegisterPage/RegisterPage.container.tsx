import { Navigate, useSearchParams } from 'react-router';
import { useAuth } from '../../hooks/auth';
import { useSocket } from '../../hooks/socket';
import { PATHS } from '../../router/paths';
import { RegisterPage } from './RegisterPage';

export function RegisterPageContainer() {
  const [searchParams] = useSearchParams();
  const { player, isLoading, sessionError, retry } = useAuth();
  const { isGameStarted } = useSocket();

  // El QR trae el código; quien escribe la dirección a mano llega sin él.
  const code = searchParams.get('code')?.trim().toUpperCase() ?? '';
  // Con el QR de otra sala se vuelve a registrar; con el de la suya, no.
  const currentPlayer =
    player && (!code || code === player.roomCode) ? player : null;

  // Con la partida empezada, el cartón digital sale de la sala de espera. El
  // físico se queda hasta que exista su pantalla (#17).
  if (currentPlayer?.cardType === 'digital' && isGameStarted) {
    return <Navigate to={PATHS.gameBoard} replace />;
  }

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
