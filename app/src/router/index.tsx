import { createBrowserRouter, Navigate } from 'react-router';
import { MobileLayout } from '../components/MobileLayout';
import { BingoButtonPage } from '../pages/BingoButtonPage';
import { GameBoardPage } from '../pages/GameBoardPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { RegisterPage } from '../pages/RegisterPage';
import { PATHS } from './paths';

export const router = createBrowserRouter(
  [
    {
      element: <MobileLayout />,
      children: [
        // Es la dirección que se escribe a mano: el registro pide el código.
        { path: PATHS.home, element: <Navigate to={PATHS.register} replace /> },
        { path: PATHS.register, element: <RegisterPage /> },
        { path: PATHS.gameBoard, element: <GameBoardPage /> },
        { path: PATHS.bingoButton, element: <BingoButtonPage /> },
        { path: '*', element: <NotFoundPage /> },
      ],
    },
  ],
  { basename: import.meta.env.BASE_URL },
);
