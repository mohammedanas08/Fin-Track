export type UserRole = 'Administrator' | 'User';

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  default_currency: string;
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
  updated_at: string;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

export interface HealthResponse {
  status: string;
  database: {
    engine: string;
    status: string;
  };
  telemetry: {
    total_users: number;
    active_users: number;
    admin_count: number;
  };
}
