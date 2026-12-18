import { RouterProvider } from 'react-router/dom';
import { MobileOnly } from './components/MobileOnly';
import { AuthProvider } from './context/AuthContext';
import { router } from './router';

export function App() {
  return (
    <MobileOnly>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </MobileOnly>
  );
}
