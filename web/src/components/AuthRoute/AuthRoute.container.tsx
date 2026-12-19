import { useAuth } from '../../hooks/auth';
import { PATHS } from '../../router/paths';
import { AuthRoute } from './AuthRoute';

interface AuthRouteContainerProps {
  /** true: exige sesión (sin ella va al login). false: solo sin sesión (con ella va a los ajustes). */
  requireSession: boolean;
}

export function AuthRouteContainer({
  requireSession,
}: AuthRouteContainerProps) {
  const { user, isLoading } = useAuth();

  let redirectTo: string | null = null;
  if (requireSession && !user) {
    redirectTo = PATHS.login;
  } else if (!requireSession && user) {
    redirectTo = PATHS.gameSetup;
  }

  return <AuthRoute isLoading={isLoading} redirectTo={redirectTo} />;
}
