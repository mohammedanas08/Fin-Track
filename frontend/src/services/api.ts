import { handle } from './localApi';

/** All requests are answered on this device; there is no server. */
class ApiService {
  request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    return handle<T>(endpoint, options);
  }
}

export const api = new ApiService();
