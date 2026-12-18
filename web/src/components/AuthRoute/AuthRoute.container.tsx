import { useAuth } from '../../hooks/auth';
import { AuthRoute } from './AuthRoute';

interface AuthRouteContainerProps {
  /** true: exige sesión (sin ella va a /login). false: solo sin sesión (con ella va a /). */
  requireSession: boolean;
}

export function AuthRouteContainer({
  requireSession,
}: AuthRouteContainerProps) {
  const { user, isLoading } = useAuth();

  let redirectTo: string | null = null;
  if (requireSession && !user) {
    redirectTo = '/login';
  } else if (!requireSession && user) {
    redirectTo = '/';
  }

  return <AuthRoute isLoading={isLoading} redirectTo={redirectTo} />;
}
