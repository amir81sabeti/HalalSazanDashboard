import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authService, AuthUser, getAccessToken, LoginPayload, setAccessToken } from './authService';

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (payload: LoginPayload) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // بازیابی دائمی نشست کاربر هنگام بارگذاری یا Refresh صفحه تا زمانی که دکمه خروج زده نشده است
  useEffect(() => {
    let isMounted = true;

    const restoreSession = async () => {
      try {
        const existingToken = getAccessToken();
        if (existingToken) {
          const me = await authService.getMe();
          if (isMounted) {
            setUser(me);
          }
          return;
        }
        const res = await authService.refresh();
        if (isMounted) {
          setUser(res.user);
        }
      } catch {
        // در صورت خطا روی توکن فعلی، یک بار هم از طریق کوکی Refresh تلاش می‌کنیم
        try {
          const res = await authService.refresh();
          if (isMounted) {
            setUser(res.user);
          }
        } catch {
          if (isMounted) {
            setAccessToken(null);
            setUser(null);
          }
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    void restoreSession();

    return () => {
      isMounted = false;
    };
  }, []);

  const login = useCallback(async (payload: LoginPayload) => {
    const res = await authService.login(payload);
    setUser(res.user);
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
};
