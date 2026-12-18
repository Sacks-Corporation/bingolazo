import { createHashRouter } from 'react-router';
import { Home } from '../pages/Home';
import { NotFound } from '../pages/NotFound';

// Rutas con `#`: GitHub Pages no reenvía las rutas profundas a index.html, y
// web y app comparten dominio, así que un 404.html compartido no serviría.
export const router = createHashRouter([
  { path: '/', element: <Home /> },
  { path: '*', element: <NotFound /> },
]);
