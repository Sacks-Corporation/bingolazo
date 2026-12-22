import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { GameSongs, Playback } from '../../types/bingo';
import { createFragmentPlayer } from './fragmentPlayer';

/**
 * Reproduce la partida desde donde la dejó la API. `game` y `save` se toman al
 * montar. El reproductor se crea dentro del elemento de `playerRef`, que tiene
 * que estar montado mientras se use el hook.
 */
export function useFragmentPlayer(
  game: GameSongs,
  save: (playback: Playback) => void,
) {
  const [player] = useState(() => createFragmentPlayer(game, save));
  const state = useSyncExternalStore(player.subscribe, player.getState);
  const playerRef = useRef<HTMLDivElement>(null);

  useEffect(() => player.attach(playerRef.current!), [player]);

  const canGoBack =
    state.phase === 'interval' ||
    ((state.phase === 'loading' || state.phase === 'playing') &&
      state.played.some((position) => position < state.current));

  return {
    ...state,
    playerRef,
    canGoBack,
    canGoNext: state.isPlayerReady,
    togglePause: player.togglePause,
    pause: player.pause,
    resume: player.resume,
    next: player.next,
    previous: player.previous,
    retry: player.retry,
  };
}
