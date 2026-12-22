import { useSearchParams } from 'react-router';
import { ROOM_PARAM } from '../../router/paths';

/** El id de la sala que va en la dirección, o `''` si falta. */
export function useRoomId(): string {
  const [searchParams] = useSearchParams();

  return searchParams.get(ROOM_PARAM) ?? '';
}
