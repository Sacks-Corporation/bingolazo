import { Navigate, Outlet } from 'react-router';

interface AuthRouteProps {
  isLoading: boolean;
  redirectTo: string | null;
}

export function AuthRoute({ isLoading, redirectTo }: AuthRouteProps) {
  if (isLoading) {
    return (
      <main
        role="status"
        className="flex min-h-dvh items-center justify-center bg-stage text-lg text-mist-mid"
      >
        Cargando…
      </main>
    );
  }

  if (redirectTo) {
    return <Navigate to={redirectTo} replace />;
  }

  return <Outlet />;
}
