import { create } from 'zustand';
import { User, TokenResponse } from '../types/auth';
import { api } from '../services/api';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;

  login: (email: string, pass: string) => Promise<void>;
  register: (fullName: string, email: string, pass: string, currency?: string) => Promise<void>;
  logout: () => Promise<void>;
  fetchCurrentUser: () => Promise<void>;
  updateUser: (updatedUser: Partial<User>) => void;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set) => {
  // Check cached user in localStorage for immediate optimistic render
  const cachedUserStr = localStorage.getItem('fintrack_user');
  const initialUser: User | null = cachedUserStr ? JSON.parse(cachedUserStr) : null;
  const initialAuth = !!localStorage.getItem('fintrack_access_token');

  return {
    user: initialUser,
    isAuthenticated: initialAuth,
    isLoading: false,
    error: null,

    login: async (email: string, pass: string) => {
      set({ isLoading: true, error: null });
      try {
        const tokens = await api.request<TokenResponse>('/api/v1/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password: pass }),
        });

        localStorage.setItem('fintrack_access_token', tokens.access_token);
        localStorage.setItem('fintrack_refresh_token', tokens.refresh_token);

        // Fetch user profile immediately
        const user = await api.request<User>('/api/v1/users/me');
        localStorage.setItem('fintrack_user', JSON.stringify(user));

        set({ user, isAuthenticated: true, isLoading: false, error: null });
      } catch (err: any) {
        set({ isLoading: false, error: err.message || 'Login failed' });
        throw err;
      }
    },

    register: async (fullName: string, email: string, pass: string, currency = 'INR') => {
      set({ isLoading: true, error: null });
      try {
        await api.request<User>('/api/v1/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            full_name: fullName,
            email,
            password: pass,
            default_currency: currency,
          }),
        });
        set({ isLoading: false, error: null });
      } catch (err: any) {
        set({ isLoading: false, error: err.message || 'Registration failed' });
        throw err;
      }
    },

    logout: async () => {
      try {
        const refreshToken = localStorage.getItem('fintrack_refresh_token');
        if (refreshToken) {
          await api.request('/api/v1/auth/logout', {
            method: 'POST',
            body: JSON.stringify({ refresh_token: refreshToken }),
          });
        }
      } catch {
        // Ignore logout network errors
      } finally {
        api.clearTokens();
        set({ user: null, isAuthenticated: false });
      }
    },

    fetchCurrentUser: async () => {
      if (!localStorage.getItem('fintrack_access_token')) {
        set({ user: null, isAuthenticated: false });
        return;
      }
      try {
        const user = await api.request<User>('/api/v1/users/me');
        localStorage.setItem('fintrack_user', JSON.stringify(user));
        set({ user, isAuthenticated: true });
      } catch {
        api.clearTokens();
        set({ user: null, isAuthenticated: false });
      }
    },

    updateUser: (updatedUser: Partial<User>) => {
      set((state) => {
        if (!state.user) return state;
        const newUser = { ...state.user, ...updatedUser };
        localStorage.setItem('fintrack_user', JSON.stringify(newUser));
        return { user: newUser };
      });
    },

    clearError: () => set({ error: null }),
  };
});
