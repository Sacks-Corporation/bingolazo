import { DURATIONS, SIZES } from '../../../hooks/bingo';
import type { GameSettings } from '../../../types/bingo';
import { SettingsPanel } from './SettingsPanel';

const DURATION_OPTIONS = DURATIONS.map((value) => ({
  value,
  label: `${value} s`,
}));

const SIZE_OPTIONS = SIZES.map((value) => ({
  value,
  label: `${value} × ${value}`,
}));

interface SettingsPanelContainerProps {
  settings: GameSettings;
  canCreate: boolean;
  isCreating: boolean;
  hint: string | null;
  hasError: boolean;
  onChange: (changes: Partial<GameSettings>) => void;
  onCreate: () => void;
}

export function SettingsPanelContainer({
  settings,
  canCreate,
  isCreating,
  hint,
  hasError,
  onChange,
  onCreate,
}: SettingsPanelContainerProps) {
  return (
    <SettingsPanel
      settings={settings}
      durationOptions={DURATION_OPTIONS}
      sizeOptions={SIZE_OPTIONS}
      canCreate={canCreate}
      isCreating={isCreating}
      hint={hint}
      hasError={hasError}
      onIntervalChange={(interval) => onChange({ interval })}
      onDurationChange={(duration) => onChange({ duration })}
      onSizeChange={(size) => onChange({ size })}
      onCreate={onCreate}
    />
  );
}
