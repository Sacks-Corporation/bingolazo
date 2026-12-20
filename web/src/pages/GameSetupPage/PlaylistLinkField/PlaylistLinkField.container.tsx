import { useId, useState, type ChangeEvent } from 'react';
import type { Playlist } from '../../../types/youtube';
import { PlaylistLinkField } from './PlaylistLinkField';

// Lo pegado se busca solo; lo escrito a mano, recién con Enter.
const PASTE_INPUT_TYPES = ['insertFromPaste', 'insertFromDrop'];

interface PlaylistLinkFieldContainerProps {
  isDisabled: boolean;
  isSearching: boolean;
  error: string | null;
  /** Devuelve la playlist elegida, o null si el link no sirvió. */
  onSearch: (link: string) => Promise<Playlist | null>;
  onClear: () => void;
}

export function PlaylistLinkFieldContainer({
  isDisabled,
  isSearching,
  error,
  onSearch,
  onClear,
}: PlaylistLinkFieldContainerProps) {
  const id = useId();
  const [link, setLink] = useState('');
  const [chosenTitle, setChosenTitle] = useState<string | null>(null);

  const search = async (value: string) => {
    if (!value.trim()) {
      return;
    }

    const playlist = await onSearch(value);

    if (playlist) {
      setLink('');
      setChosenTitle(playlist.title);
    }
  };

  const changeLink = (event: ChangeEvent<HTMLInputElement>) => {
    const { value } = event.target;
    const { inputType } = event.nativeEvent as InputEvent;

    setLink(value);
    setChosenTitle(null);
    onClear();

    if (PASTE_INPUT_TYPES.includes(inputType)) {
      void search(value);
    }
  };

  let message: string | null = null;
  if (isSearching) {
    message = 'Buscando la playlist…';
  } else if (error) {
    message = error;
  } else if (link.trim()) {
    message = 'Apretá Enter para agregarla.';
  } else if (chosenTitle) {
    message = `Listo: elegimos “${chosenTitle}”.`;
  }

  return (
    <PlaylistLinkField
      id={id}
      link={link}
      message={message}
      hasError={error !== null}
      isDisabled={isDisabled}
      isSearching={isSearching}
      onLinkChange={changeLink}
      onSubmit={(event) => {
        event.preventDefault();
        if (!isSearching) {
          void search(link);
        }
      }}
    />
  );
}
