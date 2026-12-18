import { createContext, useState, type ReactNode } from 'react';
import type { AuthContextValue, User } from '../types/auth';

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);

  return <AuthContext value={{ user, setUser }}>{children}</AuthContext>;
}
