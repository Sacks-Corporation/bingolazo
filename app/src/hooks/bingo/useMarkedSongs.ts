import { useState } from 'react';

// web y app comparten origen en GitHub Pages, por eso la clave lleva el cliente.
// Va por jugador: un jugador nuevo (otra sala u otra partida) empieza de cero.
const storageKey = (playerId: string) => `bingolazo.app.marks.${playerId}`;

function readMarks(playerId: string): string[] {
  try {
    const stored: unknown = JSON.parse(
      localStorage.getItem(storageKey(playerId)) ?? '[]',
    );

    return Array.isArray(stored)
      ? stored.filter((id): id is string => typeof id === 'string')
      : [];
  } catch {
    // Sin almacenamiento o con un valor roto se empieza sin marcas.
    return [];
  }
}

function writeMarks(playerId: string, ids: string[]): void {
  try {
    localStorage.setItem(storageKey(playerId), JSON.stringify(ids));
  } catch {
    // Sin almacenamiento las marcas duran hasta recargar la página.
  }
}

interface MarksState {
  playerId: string | null;
  ids: string[];
}

/**
 * Las canciones que el jugador marcó en su cartón, por id de video. Se marcan
 * solo en el celular: se guardan en `localStorage` para no perderlas al
 * recargar la página.
 */
export function useMarkedSongs(playerId: string | null) {
  const [state, setState] = useState<MarksState>(() => ({
    playerId,
    ids: playerId ? readMarks(playerId) : [],
  }));

  // Si cambia el jugador se leen sus marcas en el mismo render.
  let current = state;

  if (state.playerId !== playerId) {
    current = { playerId, ids: playerId ? readMarks(playerId) : [] };
    setState(current);
  }

  const toggle = (songId: string) => {
    if (playerId === null) {
      return;
    }

    setState((previous) => {
      const ids = previous.ids.includes(songId)
        ? previous.ids.filter((id) => id !== songId)
        : [...previous.ids, songId];

      writeMarks(playerId, ids);

      return { playerId, ids };
    });
  };

  return { markedIds: current.ids, toggle };
}
