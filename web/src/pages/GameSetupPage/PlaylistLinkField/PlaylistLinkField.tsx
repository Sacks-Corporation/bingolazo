import type { ChangeEvent, SubmitEvent } from 'react';

interface PlaylistLinkFieldProps {
  id: string;
  link: string;
  message: string | null;
  hasError: boolean;
  isDisabled: boolean;
  isSearching: boolean;
  onLinkChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
}

export function PlaylistLinkField({
  id,
  link,
  message,
  hasError,
  isDisabled,
  isSearching,
  onLinkChange,
  onSubmit,
}: PlaylistLinkFieldProps) {
  return (
    <form
      noValidate
      onSubmit={onSubmit}
      className="flex flex-none flex-col gap-2.5"
    >
      <label htmlFor={id} className="text-[15px] font-semibold text-mist">
        O pegá el link de una playlist pública o no listada
      </label>
      <input
        id={id}
        type="url"
        value={link}
        placeholder="https://www.youtube.com/playlist?list=…"
        autoComplete="off"
        disabled={isDisabled}
        readOnly={isSearching}
        aria-busy={isSearching}
        aria-invalid={hasError}
        aria-describedby={`${id}-message`}
        onChange={onLinkChange}
        className={`h-[60px] rounded-[14px] border-[1.5px] bg-field px-5 text-[17px] text-cream placeholder:text-mist-faint focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cream disabled:cursor-not-allowed disabled:opacity-60 ${
          hasError ? 'border-danger-soft' : 'border-felt-border'
        }`}
      />
      {/* Altura fija para que la lista no salte al aparecer un mensaje. */}
      <p
        id={`${id}-message`}
        role="status"
        className={`min-h-[22px] text-[15px] leading-[22px] ${
          hasError ? 'font-semibold text-danger-soft' : 'text-mist-dark'
        }`}
      >
        {message}
      </p>
    </form>
  );
}
