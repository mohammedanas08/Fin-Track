import { TokenResponse } from '../types/auth';

const API_BASE_URL = import.meta.env.VITE_API_URL || '';

class ApiService {
  private getTokens(): { accessToken: string | null; refreshToken: string | null } {
    return {
      accessToken: localStorage.getItem('fintrack_access_token'),
      refreshToken: localStorage.getItem('fintrack_refresh_token'),
    };
  }

  private setTokens(tokens: TokenResponse) {
    localStorage.setItem('fintrack_access_token', tokens.access_token);
    localStorage.setItem('fintrack_refresh_token', tokens.refresh_token);
  }

  public clearTokens() {
    localStorage.removeItem('fintrack_access_token');
    localStorage.removeItem('fintrack_refresh_token');
    localStorage.removeItem('fintrack_user');
  }

  async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const { accessToken, refreshToken } = this.getTokens();

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };

    if (accessToken) {
      headers['Authorization'] = `Bearer ${accessToken}`;
    }

    let url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint}`;
    let response = await fetch(url, { ...options, headers });

    // Handle 401 Unauthorized by attempting Refresh Token rotation
    if (response.status === 401 && refreshToken && !endpoint.includes('/auth/login') && !endpoint.includes('/auth/refresh')) {
      try {
        const refreshResponse = await fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: refreshToken }),
        });

        if (refreshResponse.ok) {
          const newTokens: TokenResponse = await refreshResponse.json();
          this.setTokens(newTokens);
          // Retry original request with new token
          headers['Authorization'] = `Bearer ${newTokens.access_token}`;
          response = await fetch(url, { ...options, headers });
        } else {
          this.clearTokens();
          window.location.href = '/login';
          throw new Error('Session expired. Please log in again.');
        }
      } catch (err) {
        this.clearTokens();
        window.location.href = '/login';
        throw err;
      }
    }

    if (!response.ok) {
      let errorMessage = 'An error occurred';
      try {
        const errorData = await response.json();
        errorMessage = errorData.detail || errorData.message || response.statusText;
      } catch {
        errorMessage = `HTTP Error ${response.status}`;
      }
      throw new Error(errorMessage);
    }

    // Check if 204 No Content
    if (response.status === 204) {
      return {} as T;
    }

    return response.json();
  }
}

export const api = new ApiService();
