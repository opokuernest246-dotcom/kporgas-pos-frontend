import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api } from "../services/api";
import type { AuthUser } from "../types";

interface AuthState {
  user: AuthUser | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<AuthUser | null>;
  setUser: React.Dispatch<React.SetStateAction<AuthUser | null>>;
}

const Ctx = createContext<AuthState | null>(null);
const AUTH_CACHE_KEY = "kporgas-cached-user";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const r = await api.get<{ user: AuthUser }>("/auth/me");
      setUser(r.data.user);
      try { localStorage.setItem(AUTH_CACHE_KEY, JSON.stringify(r.data.user)); } catch {}
      return r.data.user;
    } catch {
      try {
        const cached = localStorage.getItem(AUTH_CACHE_KEY);
        if (cached) {
          const cachedUser = JSON.parse(cached) as AuthUser;
          setUser(cachedUser);
          return cachedUser;
        }
      } catch {}
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const restoreUser = async () => {
      try {
        const r = await api.get<{ user: AuthUser }>("/auth/me");
        if (active) {
          setUser(r.data.user);
          try { localStorage.setItem(AUTH_CACHE_KEY, JSON.stringify(r.data.user)); } catch {}
        }
      } catch {
        if (active) {
          try {
            const cached = localStorage.getItem(AUTH_CACHE_KEY);
            if (cached) setUser(JSON.parse(cached) as AuthUser);
            else setUser(null);
          } catch {
            setUser(null);
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void restoreUser();

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const r = await api.post<{ user: AuthUser }>("/auth/login", { email, password });
    setUser(r.data.user);
    try { localStorage.setItem(AUTH_CACHE_KEY, JSON.stringify(r.data.user)); } catch {}
    return r.data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } finally {
      try { localStorage.removeItem(AUTH_CACHE_KEY); } catch {}
      setUser(null);
    }
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      login,
      logout,
      refreshUser,
      setUser,
    }),
    [user, loading, login, logout, refreshUser]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used inside AuthProvider");
  return v;
}