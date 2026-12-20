import type { FormEvent } from 'react';

// El mismo máximo que valida la API.
const MAX_NAME_LENGTH = 20;

const INPUT_CLASS =
  'h-14.5 w-full rounded-[14px] border-[1.5px] border-sand-dark bg-white px-4.5 text-lg placeholder:text-ink-muted focus:border-danger focus:outline-2 focus:outline-danger-ring';

interface RegisterFormProps {
  code: string;
  showCode: boolean;
  name: string;
  isPhysical: boolean;
  errorMessage: string | null;
  submitLabel: string;
  isDisabled: boolean;
  onCodeChange: (code: string) => void;
  onNameChange: (name: string) => void;
  onPhysicalChange: (isPhysical: boolean) => void;
  onSubmit: (event: FormEvent) => void;
}

export function RegisterForm({
  code,
  showCode,
  name,
  isPhysical,
  errorMessage,
  submitLabel,
  isDisabled,
  onCodeChange,
  onNameChange,
  onPhysicalChange,
  onSubmit,
}: RegisterFormProps) {
  return (
    <form onSubmit={onSubmit} className="flex flex-1 flex-col gap-6">
      {showCode && (
        <div className="flex flex-col gap-2">
          <label htmlFor="code" className="font-semibold">
            Código de la sala
          </label>
          <input
            id="code"
            type="text"
            autoComplete="off"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            placeholder="El que se ve en la TV"
            value={code}
            onChange={(event) => onCodeChange(event.target.value)}
            className={INPUT_CLASS}
          />
        </div>
      )}

      <div className="flex flex-col gap-2">
        <label htmlFor="name" className="font-semibold">
          Tu nombre
        </label>
        <input
          id="name"
          type="text"
          autoComplete="given-name"
          placeholder="Cómo te ven los demás"
          maxLength={MAX_NAME_LENGTH}
          value={name}
          onChange={(event) => onNameChange(event.target.value)}
          className={INPUT_CLASS}
        />
      </div>

      <label className="flex items-start gap-3.5 rounded-2xl border-2 border-line bg-white p-4.5 has-checked:border-danger">
        <input
          type="checkbox"
          checked={isPhysical}
          onChange={(event) => onPhysicalChange(event.target.checked)}
          className="mt-0.5 size-6.5 flex-none accent-danger"
        />
        <span className="flex flex-col gap-1">
          <span className="text-[17px] font-bold">Uso cartón físico</span>
          <span className="text-[15px] leading-[1.45] text-ink-muted">
            Marcalo si tenés el cartón impreso. En el celu vas a tener solo el
            botón de BINGO.
          </span>
        </span>
      </label>

      {!isPhysical && (
        <p className="flex items-center gap-3 rounded-[14px] bg-sand px-4 py-3.5 text-[15px] leading-[1.4] text-felt">
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="flex-none"
          >
            <rect x="2" y="6" width="20" height="12" rx="2" />
            <path d="M18 12h.01" />
          </svg>
          Te damos un cartón digital. Se juega con el celu en horizontal.
        </p>
      )}

      <div className="mt-auto flex flex-col gap-4">
        {errorMessage && (
          <p role="alert" className="font-semibold text-danger">
            {errorMessage}
          </p>
        )}
        <button
          type="submit"
          disabled={isDisabled}
          className="h-15 flex-none rounded-full bg-danger text-[19px] font-bold text-white active:bg-danger-dark disabled:opacity-50"
        >
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
