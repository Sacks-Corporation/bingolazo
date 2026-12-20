import { useParams } from 'react-router';
import { appUrl, usePlayers, useRoom } from '../../hooks/bingo';
import { GameRoomSetupPage } from './GameRoomSetupPage';
import { RoomMessage } from './RoomMessage';

export function GameRoomSetupPageContainer() {
  const { id = '' } = useParams();
  const { state, reload } = useRoom(id);
  const { players, isLoading: isLoadingPlayers } = usePlayers(id);

  if (state.status !== 'ready') {
    return <RoomMessage status={state.status} onReload={reload} />;
  }

  const { code, playlistTitle, videoCount, duration } = state.room;

  const handleStart = () => {
    // Sin efecto por ahora: falta el endpoint para iniciar la partida.
  };

  return (
    <GameRoomSetupPage
      title={playlistTitle}
      videoCount={videoCount}
      duration={duration}
      code={code}
      appUrl={appUrl}
      players={players}
      isLoadingPlayers={isLoadingPlayers}
      canStart={players.length > 0}
      onStart={handleStart}
    />
  );
}
