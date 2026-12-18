import { useEffect, useRef, useState } from 'react';
import { LogOut } from 'lucide-react';
import type { AuthUser } from '../types/auth';

const GSI_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

let gsiScriptPromise: Promise<void> | null = null;

function loadGoogleScript(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (gsiScriptPromise) return gsiScriptPromise;

  gsiScriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GSI_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gsiScriptPromise = null; // allow a retry on next mount
      reject(new Error('Could not load Google sign-in.'));
    };
    document.head.appendChild(script);
  });
  return gsiScriptPromise;
}

interface AccountMenuProps {
  user: AuthUser | null;
  googleClientId: string | null;
  loading: boolean;
  onGoogleCredential: (credential: string) => void;
  onSignOut: () => void;
}

export function AccountMenu({
  user,
  googleClientId,
  loading,
  onGoogleCredential,
  onSignOut,
}: AccountMenuProps) {
  if (loading || !googleClientId) {
    // Auth not configured (or still checking): render nothing so the header is unchanged.
    return null;
  }
  if (user) {
    return <SignedInMenu user={user} onSignOut={onSignOut} />;
  }
  return (
    <GoogleSignInButton
      googleClientId={googleClientId}
      onGoogleCredential={onGoogleCredential}
    />
  );
}

function GoogleSignInButton({
  googleClientId,
  onGoogleCredential,
}: {
  googleClientId: string;
  onGoogleCredential: (credential: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const callbackRef = useRef(onGoogleCredential);
  const [compact, setCompact] = useState<boolean>(
    () => window.matchMedia('(max-width: 639px)').matches
  );
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    callbackRef.current = onGoogleCredential;
  }, [onGoogleCredential]);

  // Use the icon-only button on small screens so the header doesn't overflow.
  useEffect(() => {
    const query = window.matchMedia('(max-width: 639px)');
    const handler = (event: MediaQueryListEvent) => setCompact(event.matches);
    query.addEventListener('change', handler);
    return () => query.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    let cancelled = false;

    loadGoogleScript()
      .then(() => {
        const container = containerRef.current;
        const gsi = window.google?.accounts.id;
        if (cancelled || !container || !gsi) return;

        gsi.initialize({
          client_id: googleClientId,
          callback: (response) => callbackRef.current(response.credential),
          cancel_on_tap_outside: true,
        });
        container.innerHTML = '';
        gsi.renderButton(container, {
          type: compact ? 'icon' : 'standard',
          theme: 'outline',
          size: 'medium',
          text: 'signin_with',
          shape: 'rectangular',
        });
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [googleClientId, compact]);

  if (loadFailed) {
    return (
      <span className="text-xs text-slate-500 whitespace-nowrap" role="status">
        Sign-in unavailable
      </span>
    );
  }

  // Reserve the button's height to avoid layout shift while the script loads.
  return <div ref={containerRef} className="h-[32px] min-w-[32px] flex items-center" />;
}

function SignedInMenu({ user, onSignOut }: { user: AuthUser; onSignOut: () => void }) {
  const [open, setOpen] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const initial = (user.name || user.email).trim().charAt(0).toUpperCase() || '?';

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu for ${user.name}`}
        className="w-8 h-8 rounded-full overflow-hidden bg-blue-700 text-white text-sm font-semibold flex items-center justify-center border border-slate-300/90 hover:ring-2 hover:ring-blue-700/20 transition-shadow cursor-pointer"
      >
        {user.picture && !imageFailed ? (
          <img
            src={user.picture}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <span aria-hidden="true">{initial}</span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-xl shadow-lg shadow-slate-900/5 py-1 z-40"
        >
          <div className="px-3.5 py-3 border-b border-slate-100">
            <p className="text-sm font-semibold text-slate-950 truncate">{user.name}</p>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onSignOut();
            }}
            className="w-full flex items-center gap-2 px-3.5 py-2.5 text-sm text-slate-700 hover:bg-slate-50 hover:text-slate-950 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
