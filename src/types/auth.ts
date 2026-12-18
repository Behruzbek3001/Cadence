export interface AuthUser {
  id: string;
  email: string;
  name: string;
  picture?: string;
}

export interface AuthConfig {
  /** null when the server has no GOOGLE_CLIENT_ID configured. */
  googleClientId: string | null;
  /** True when the server requires sign-in before generating speech. */
  requireAuth: boolean;
}
