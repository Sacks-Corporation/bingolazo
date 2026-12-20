import { useState } from 'react';
import { Navigate } from 'react-router';
import { useAuth } from '../../hooks/auth';
import { getSongName, useCard, useMarkedSongs } from '../../hooks/bingo';
import { PATHS } from '../../router/paths';
import { GameBoardPage } from './GameBoardPage';

export function GameBoardPageContainer() {
  const { player, isLoading } = useAuth();
  const isDigital = player?.cardType === 'digital';
  const { state, retry } = useCard(isDigital ? player.id : null);
  const { markedIds, toggle } = useMarkedSongs(player?.id ?? null);
  // Cerrar el aviso de BINGO dura hasta que se vuelve a tocar el cartón.
  const [isWinDismissed, setIsWinDismissed] = useState(false);

  if (isLoading) {
    return <GameBoardPage status="loading" />;
  }

  // Sin jugador, con cartón físico o sin partida empezada, el lugar es el
  // registro: ahí se ve el formulario, el error de sesión o la espera.
  if (!player || !isDigital || state.status === 'notStarted') {
    return <Navigate to={PATHS.register} replace />;
  }

  if (state.status !== 'ready') {
    return <GameBoardPage status={state.status} onRetry={retry} />;
  }

  const { card } = state;
  const marked = new Set(markedIds);
  const tiles = card.songs.map(({ id, title }) => ({
    id,
    // Solo el nombre de la canción: el artista y "(Official Video)" ocupan
    // lugar y empujan el nombre fuera del casillero.
    title: getSongName(title),
    isMarked: marked.has(id),
  }));
  const markedCount = tiles.filter(({ isMarked }) => isMarked).length;

  return (
    <GameBoardPage
      status="ready"
      name={player.name}
      cardNumber={card.number}
      size={card.size}
      tiles={tiles}
      markedCount={markedCount}
      isWon={markedCount === tiles.length && !isWinDismissed}
      onToggle={(songId) => {
        toggle(songId);
        setIsWinDismissed(false);
      }}
      onDismissWin={() => setIsWinDismissed(true)}
    />
  );
}
