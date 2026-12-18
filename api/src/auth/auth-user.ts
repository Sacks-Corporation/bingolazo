import type { UserRecord } from '../users/users.service';

/** Lo único del usuario que sale por la API. */
export interface AuthUser {
  id: string;
  name: string;
  email: string;
  picture?: string;
}

export function toAuthUser(user: UserRecord): AuthUser {
  const authUser: AuthUser = {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
  };

  if (user.picture) {
    authUser.picture = user.picture;
  }

  return authUser;
}
