import { useNavigate, useParams } from 'react-router';
import { appUrl, usePlayers, useRoom, useStartGame } from '../../hooks/bingo';
import { gamePath } from '../../router/paths';
import { GameRoomSetupPage } from './GameRoomSetupPage';
import { RoomMessage } from './RoomMessage';

export function GameRoomSetupPageContainer() {
  const { id = '' } = useParams();
  const { state, reload } = useRoom(id);
  const { players, isLoading: isLoadingPlayers } = usePlayers(id);
  const { isStarting, error, startGame } = useStartGame(id);
  const navigate = useNavigate();

  if (state.status !== 'ready') {
    return <RoomMessage status={state.status} onReload={reload} />;
  }

  const { code, playlistTitle, videoCount, duration } = state.room;

  const handleStart = () => {
    void startGame().then((started) => {
      if (started) {
        void navigate(gamePath(id));
      }
    });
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
      canStart={players.length > 0 && !isStarting}
      isStarting={isStarting}
      startError={error}
      onStart={handleStart}
    />
  );
}
