import { useAuth, useGoogleLogin } from '../../hooks/auth';
import { LoginPage } from './LoginPage';

const SESSION_ERROR_MESSAGE =
  'No pudimos recuperar tu sesión. Revisá tu conexión e ingresá con Google de nuevo.';

export function LoginPageContainer() {
  const { sessionError } = useAuth();
  const { signIn, isLoading, isDisabled, error } = useGoogleLogin();

  return (
    <LoginPage
      isLoading={isLoading}
      isDisabled={isDisabled}
      error={error ?? (sessionError ? SESSION_ERROR_MESSAGE : null)}
      onGoogleClick={signIn}
    />
  );
}
