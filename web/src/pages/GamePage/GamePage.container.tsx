import { useNavigate } from 'react-router';
import { useGameSongs, useRoomId } from '../../hooks/bingo';
import { gameRoomSetupPath, PATHS } from '../../router/paths';
import { GamePage } from './GamePage';

export function GamePageContainer() {
  const id = useRoomId();
  const { state, reload } = useGameSongs(id);
  const navigate = useNavigate();

  if (state.status === 'ready') {
    return <GamePage status="ready" roomId={id} game={state.game} />;
  }

  return (
    <GamePage
      status={state.status}
      onReload={reload}
      onGoToRoom={() => void navigate(gameRoomSetupPath(id))}
      onNewRoom={() => void navigate(PATHS.gameSetup, { replace: true })}
    />
  );
}
