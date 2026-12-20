import { useState, type FormEvent } from 'react';
import { useRegister } from '../../../hooks/auth';
import type { RegisterError } from '../../../hooks/auth/useRegister';
import { RegisterForm } from './RegisterForm';

const ERROR_MESSAGES: Record<RegisterError, string> = {
  roomNotFound:
    'No encontramos esa sala: puede que haya vencido. Fijate el código en la TV.',
  unavailable: 'No pudimos conectarnos. Revisá tu conexión y probá de nuevo.',
  unknown: 'No pudimos sumarte a la sala. Probá de nuevo.',
};

interface RegisterFormContainerProps {
  /** Código que trae el QR, o vacío. */
  code: string;
}

export function RegisterFormContainer({
  code: initialCode,
}: RegisterFormContainerProps) {
  const { isRegistering, error, register } = useRegister();
  const [code, setCode] = useState(initialCode);
  const [name, setName] = useState('');
  const [isPhysical, setIsPhysical] = useState(false);
  // Una vez que aparece el campo del código, queda: no se saca mientras se usa.
  const [showCode, setShowCode] = useState(!initialCode);

  if (error === 'roomNotFound' && !showCode) {
    setShowCode(true);
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void register({
      code: code.trim(),
      name: name.trim(),
      cardType: isPhysical ? 'physical' : 'digital',
    });
  };

  let submitLabel = isPhysical ? 'Entrar' : 'Entrar y ver mi cartón';
  if (isRegistering) {
    submitLabel = 'Entrando…';
  }

  return (
    <RegisterForm
      code={code}
      showCode={showCode}
      name={name}
      isPhysical={isPhysical}
      errorMessage={error && ERROR_MESSAGES[error]}
      submitLabel={submitLabel}
      isDisabled={isRegistering || !code.trim() || !name.trim()}
      onCodeChange={(value) => setCode(value.toUpperCase())}
      onNameChange={setName}
      onPhysicalChange={setIsPhysical}
      onSubmit={handleSubmit}
    />
  );
}
