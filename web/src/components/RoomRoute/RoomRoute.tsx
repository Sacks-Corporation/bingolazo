import { Navigate, Outlet } from 'react-router';

interface RoomRouteProps {
  redirectTo: string | null;
}

export function RoomRoute({ redirectTo }: RoomRouteProps) {
  return redirectTo ? <Navigate to={redirectTo} replace /> : <Outlet />;
}
