import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useLocation, useNavigate } from 'react-router';
import { apiClient, getStoredToken, setStoredToken, setUnauthorizedHandler } from './api.ts';
import type { AuthResponse, AuthUser } from './types.ts';

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthResponse>;
  register: (name: string, email: string, password: string) => Promise<AuthResponse>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [user, setUser] = useState<AuthUser | null>(null);
  const [hydratedToken, setHydratedToken] = useState<string | null>(null);
  const navigate = useNavigate();
  const location = useLocation();

  const clearSession = useCallback(() => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
    setHydratedToken(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSession();
      const target = `${location.pathname}${location.search}`;
      const isAuthRoute = location.pathname === '/login' || location.pathname === '/register';
      void navigate(isAuthRoute ? '/login' : `/login?returnTo=${encodeURIComponent(target)}`, {
        replace: true,
      });
    });
    return () => {
      setUnauthorizedHandler(null);
    };
  }, [clearSession, location.pathname, location.search, navigate]);

  useEffect(() => {
    if (!token || user !== null || hydratedToken === token) {
      return;
    }
    let active = true;
    apiClient
      .me()
      .then((res) => {
        if (active) {
          setUser(res.user);
          setHydratedToken(token);
        }
      })
      .catch(() => {
        if (active) clearSession();
      });
    return () => {
      active = false;
    };
  }, [token, user, hydratedToken, clearSession]);

  const applyAuth = useCallback((res: AuthResponse) => {
    setStoredToken(res.token);
    setToken(res.token);
    setUser(res.user);
    setHydratedToken(res.token);
    return res;
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiClient.login({ email, password });
      return applyAuth(res);
    },
    [applyAuth],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const res = await apiClient.register({ name, email, password });
      return applyAuth(res);
    },
    [applyAuth],
  );

  const logout = useCallback(() => {
    clearSession();
    void navigate('/login', { replace: true });
  }, [clearSession, navigate]);

  const loading = Boolean(token && user === null && hydratedToken !== token);

  const value = useMemo<AuthContextValue>(
    () => ({ user, token, loading, login, register, logout }),
    [user, token, loading, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
