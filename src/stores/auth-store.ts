import { create } from 'zustand';
import api from '@/lib/api';
import type { User } from '@/types';

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  fetchUser: () => Promise<void>;
  setUser: (user: User) => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: localStorage.getItem('token'),
  isLoading: true,
  isAuthenticated: false,

  login: async (email: string, password: string) => {
    const response = await api.post('/auth/login', { email, password });
    const { user, token } = response.data;
    localStorage.setItem('token', token);
    if (user?.tenant_id) {
      localStorage.setItem('tenant_id', String(user.tenant_id));
    }
    set({ user, token, isAuthenticated: true });
  },

  logout: async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore errors
    }
    localStorage.removeItem('token');
    localStorage.removeItem('tenant_id');
    set({ user: null, token: null, isAuthenticated: false });
  },

  fetchUser: async () => {
    const token = get().token;
    if (!token) {
      set({ isLoading: false, isAuthenticated: false });
      return;
    }
    try {
      const response = await api.get('/auth/user');
      const user = response.data.user;
      if (user?.tenant_id) {
        localStorage.setItem('tenant_id', String(user.tenant_id));
      }
      set({ user, isAuthenticated: true, isLoading: false });
    } catch (err: unknown) {
      // Do not wipe the token on 503 (maintenance): the user is still valid.
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 503) {
        set({ isLoading: false });
        return;
      }
      localStorage.removeItem('token');
      localStorage.removeItem('tenant_id');
      set({ user: null, token: null, isAuthenticated: false, isLoading: false });
    }
  },

  setUser: (user: User) => set({ user }),
}));
