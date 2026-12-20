// No está en el diseño: el cartón está pensado para el celular en horizontal y
// en vertical no entra. Solo se ve en vertical, tapando el cartón.
export function RotateHint() {
  return (
    <div className="pad-safe absolute inset-0 hidden flex-col items-center justify-center gap-4 bg-cream p-8 text-center portrait:flex">
      <svg
        width="56"
        height="56"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="text-danger"
      >
        <rect x="2" y="6" width="20" height="12" rx="2" />
        <path d="M18 12h.01" />
      </svg>
      <p className="font-display text-2xl font-bold">Girá el celu</p>
      <p className="max-w-xs text-lg leading-normal text-ink-muted">
        Tu cartón se juega con el teléfono en horizontal.
      </p>
    </div>
  );
}
