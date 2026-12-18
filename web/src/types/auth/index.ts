export interface User {
  id: string;
  name: string;
}

export interface AuthContextValue {
  user: User | null;
  setUser: (user: User | null) => void;
}
