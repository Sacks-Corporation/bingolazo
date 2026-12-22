import { useRoomId } from '../../hooks/bingo';
import { PATHS } from '../../router/paths';
import { RoomRoute } from './RoomRoute';

/** Las páginas de una sala necesitan su id: sin él va a los ajustes. */
export function RoomRouteContainer() {
  const roomId = useRoomId();

  return <RoomRoute redirectTo={roomId ? null : PATHS.gameSetup} />;
}
