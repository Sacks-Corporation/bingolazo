import type {
  GameDuration,
  GameSettings,
  GameSize,
} from '../../../types/bingo';
import { IntervalStepper } from '../IntervalStepper';
import { SegmentedControl } from '../SegmentedControl';

interface SettingsPanelProps {
  settings: GameSettings;
  durationOptions: { value: GameDuration; label: string }[];
  sizeOptions: { value: GameSize; label: string }[];
  canCreate: boolean;
  isCreating: boolean;
  hint: string | null;
  hasError: boolean;
  onIntervalChange: (interval: number) => void;
  onDurationChange: (duration: GameDuration) => void;
  onSizeChange: (size: GameSize) => void;
  onCreate: () => void;
}

export function SettingsPanel({
  settings,
  durationOptions,
  sizeOptions,
  canCreate,
  isCreating,
  hint,
  hasError,
  onIntervalChange,
  onDurationChange,
  onSizeChange,
  onCreate,
}: SettingsPanelProps) {
  return (
    <aside className="flex flex-none flex-col gap-[22px] rounded-3xl bg-felt-deep p-8 lg:w-[440px] lg:short:gap-4 lg:short:p-6">
      {/* Solo scrollean los ajustes: el botón queda siempre a la vista. El
          padding deja lugar al borde de foco, que el scroll recortaría. */}
      <div className="-m-1.5 flex min-h-0 flex-col gap-[22px] p-1.5 lg:overflow-y-auto lg:short:gap-4">
        <h2 className="font-display text-[26px] leading-tight font-bold">
          Ajustes de la ronda
        </h2>

        <SegmentedControl
          label="Duración de cada fragmento"
          options={durationOptions}
          value={settings.duration}
          onChange={onDurationChange}
        />
        <IntervalStepper
          value={settings.interval}
          onChange={onIntervalChange}
        />
        <SegmentedControl
          label="Tamaño del cartón"
          options={sizeOptions}
          value={settings.size}
          onChange={onSizeChange}
        />
      </div>

      <div className="mt-auto flex flex-none flex-col gap-3">
        <p
          role="status"
          className={`text-center text-[15px] leading-normal ${
            hasError ? 'font-semibold text-danger-soft' : 'text-mist-dark'
          }`}
        >
          {hint}
        </p>
        <button
          type="button"
          disabled={!canCreate}
          aria-busy={isCreating}
          onClick={onCreate}
          className="flex h-16 flex-none cursor-pointer items-center justify-center gap-3 rounded-full bg-danger-light px-6 text-xl font-bold text-white transition-colors hover:bg-danger focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-gold disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-danger-light"
        >
          {isCreating ? 'Creando la sala…' : 'Crear sala y generar QR'}
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="flex-none"
            aria-hidden="true"
          >
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
      </div>
    </aside>
  );
}
