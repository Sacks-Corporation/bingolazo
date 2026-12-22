import { createBrowserRouter, Navigate } from 'react-router';
import { AuthRoute } from '../components/AuthRoute';
import { RoomRoute } from '../components/RoomRoute';
import { GamePage } from '../pages/GamePage';
import { GameRoomSetupPage } from '../pages/GameRoomSetupPage';
import { GameSetupPage } from '../pages/GameSetupPage';
import { GameVerifyPage } from '../pages/GameVerifyPage';
import { LoginPage } from '../pages/LoginPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { PATHS } from './paths';

export const router = createBrowserRouter(
  [
    { path: PATHS.home, element: <Navigate to={PATHS.gameSetup} replace /> },
    {
      element: <AuthRoute requireSession />,
      children: [
        { path: PATHS.gameSetup, element: <GameSetupPage /> },
        {
          element: <RoomRoute />,
          children: [
            { path: PATHS.gameRoomSetup, element: <GameRoomSetupPage /> },
            { path: PATHS.game, element: <GamePage /> },
            { path: PATHS.gameVerify, element: <GameVerifyPage /> },
          ],
        },
      ],
    },
    {
      element: <AuthRoute requireSession={false} />,
      children: [{ path: PATHS.login, element: <LoginPage /> }],
    },
    { path: '*', element: <NotFoundPage /> },
  ],
  { basename: import.meta.env.BASE_URL },
);
