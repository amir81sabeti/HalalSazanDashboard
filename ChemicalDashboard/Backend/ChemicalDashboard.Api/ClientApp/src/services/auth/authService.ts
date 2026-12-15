import axios from 'axios';

export interface AuthUser {
  id: number;
  username: string;
  fullName: string;
  role: string;
  isActive: boolean;
  lastLoginAt?: string | null;
}

export interface AuthResponse {
  accessToken: string;
  expiresAt: string;
  user: AuthUser;
}

export interface LoginPayload {
  username: string;
  password: string;
  rememberMe: boolean;
}

const ACCESS_TOKEN_STORAGE_KEY = 'halalsazan_jwt_access_token';

// نگهداری Access Token در حافظه و localStorage تا زمانی که کاربر روی دکمه خروج کلیک کند
let inMemoryAccessToken: string | null = (() => {
  try {
    return localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
})();

export const getAccessToken = (): string | null => inMemoryAccessToken;

export const setAccessToken = (token: string | null): void => {
  inMemoryAccessToken = token;
  try {
    if (token) {
      localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(ACCESS_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage quota errors
  }
};

const authHttp = axios.create({
  baseURL: '/api/auth',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const authService = {
  async login(payload: LoginPayload): Promise<AuthResponse> {
    const { data } = await authHttp.post<AuthResponse>('/login', payload);
    setAccessToken(data.accessToken);
    return data;
  },

  async refresh(): Promise<AuthResponse> {
    const { data } = await authHttp.post<AuthResponse>('/refresh');
    setAccessToken(data.accessToken);
    return data;
  },

  async logout(): Promise<void> {
    try {
      await authHttp.post('/logout');
    } finally {
      setAccessToken(null);
    }
  },

  async getMe(): Promise<AuthUser> {
    const token = getAccessToken();
    const { data } = await authHttp.get<AuthUser>('/me', {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    return data;
  },
};
