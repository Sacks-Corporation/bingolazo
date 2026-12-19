import { createHashRouter } from 'react-router';
import { AuthRoute } from '../components/AuthRoute';
import { GameSetupPage } from '../pages/GameSetupPage';
import { LoginPage } from '../pages/LoginPage';
import { NotFound } from '../pages/NotFound';

// Rutas con `#`: GitHub Pages no reenvía las rutas profundas a index.html, y
// web y app comparten dominio, así que un 404.html compartido no serviría.
export const router = createHashRouter([
  {
    element: <AuthRoute requireSession />,
    children: [{ path: '/', element: <GameSetupPage /> }],
  },
  {
    element: <AuthRoute requireSession={false} />,
    children: [{ path: '/login', element: <LoginPage /> }],
  },
  { path: '*', element: <NotFound /> },
]);
