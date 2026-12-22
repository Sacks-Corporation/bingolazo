import { createHashRouter, Navigate } from 'react-router';
import { AuthRoute } from '../components/AuthRoute';
import { GamePage } from '../pages/GamePage';
import { GameRoomSetupPage } from '../pages/GameRoomSetupPage';
import { GameSetupPage } from '../pages/GameSetupPage';
import { GameVerifyPage } from '../pages/GameVerifyPage';
import { LoginPage } from '../pages/LoginPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { PATHS } from './paths';

// Rutas con `#`: GitHub Pages no reenvía las rutas profundas a index.html, y
// web y app comparten dominio, así que un 404.html compartido no serviría.
export const router = createHashRouter([
  { path: PATHS.home, element: <Navigate to={PATHS.gameSetup} replace /> },
  {
    element: <AuthRoute requireSession />,
    children: [
      { path: PATHS.gameSetup, element: <GameSetupPage /> },
      { path: PATHS.gameRoomSetup, element: <GameRoomSetupPage /> },
      { path: PATHS.game, element: <GamePage /> },
      { path: PATHS.gameVerify, element: <GameVerifyPage /> },
    ],
  },
  {
    element: <AuthRoute requireSession={false} />,
    children: [{ path: PATHS.login, element: <LoginPage /> }],
  },
  { path: '*', element: <NotFoundPage /> },
]);
