import { RouterProvider } from 'react-router/dom';
import { MobileOnly } from './components/MobileOnly';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { router } from './router';

export function App() {
  return (
    <MobileOnly>
      <AuthProvider>
        <SocketProvider>
          <RouterProvider router={router} />
        </SocketProvider>
      </AuthProvider>
    </MobileOnly>
  );
}
