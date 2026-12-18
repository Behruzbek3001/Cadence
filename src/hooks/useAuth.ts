import { useCallback, useEffect, useState } from 'react';
import type { AuthConfig, AuthUser } from '../types/auth';

interface UseAuthResult {
  config: AuthConfig | null;
  user: AuthUser | null;
  /** True until the initial config + session check has finished. */
  loading: boolean;
  error: string | null;
  signInWithGoogleCredential: (credential: string) => Promise<void>;
  signOut: () => Promise<void>;
}

async function readJson<T>(response: Response): Promise<T | null> {
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) return null;
  return (await response.json()) as T;
}

export function useAuth(): UseAuthResult {
  const [config, setConfig] = useState<AuthConfig | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const [configRes, meRes] = await Promise.all([
          fetch('/api/auth/config'),
          fetch('/api/auth/me'),
        ]);
        const nextConfig = configRes.ok ? await readJson<AuthConfig>(configRes) : null;
        const me = meRes.ok ? await readJson<{ user: AuthUser | null }>(meRes) : null;
        if (cancelled) return;
        setConfig(nextConfig);
        setUser(me?.user ?? null);
      } catch {
        // Auth endpoints unreachable: behave as if sign-in is not available.
        if (!cancelled) setConfig(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  const signInWithGoogleCredential = useCallback(async (credential: string) => {
    setError(null);
    try {
      const response = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential }),
      });
      const payload = await readJson<{ user?: AuthUser; error?: string }>(response);
      if (!response.ok || !payload?.user) {
        throw new Error(payload?.error || `Sign-in failed (${response.status}).`);
      }
      setUser(payload.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed. Please try again.');
    }
  }, []);

  const signOut = useCallback(async () => {
    setError(null);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      // Stop Google from silently re-selecting the same account on the next visit.
      window.google?.accounts.id.disableAutoSelect();
      setUser(null);
    }
  }, []);

  return { config, user, loading, error, signInWithGoogleCredential, signOut };
}
