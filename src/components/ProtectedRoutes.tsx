import { useEffect, useState, type ReactNode } from 'react';
import { AlertCircle, Loader2, ShieldAlert } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useRouter } from '../contexts/RouterContext';

const VERIFY_TIMEOUT_MS = 14000;

function FullPageAuthLoader({ label, dark = false }: { label: string; dark?: boolean }) {
  return (
    <div
      className={`min-h-screen flex items-center justify-center gap-3 text-sm ${
        dark ? 'bg-obsidian text-ivory-muted' : 'bg-cream text-ink-muted'
      }`}
    >
      <Loader2 className={`w-4 h-4 animate-spin ${dark ? 'text-champagne' : 'text-gold-deep'}`} />
      <span>{label}</span>
    </div>
  );
}

function AuthErrorScreen({
  title,
  message,
  loginLabel,
  onRetry,
  onGoToLogin,
  dark = false,
}: {
  title: string;
  message: string;
  loginLabel: string;
  onRetry: () => void;
  onGoToLogin: () => void;
  dark?: boolean;
}) {
  return (
    <div
      className={`min-h-screen flex items-center justify-center px-5 py-16 ${
        dark ? 'bg-obsidian text-ivory' : 'bg-cream text-ink'
      }`}
    >
      <div
        className={`max-w-md w-full border p-8 sm:p-10 text-center space-y-4 ${
          dark ? 'bg-charcoal border-champagne/25' : 'bg-white border-sand'
        }`}
      >
        <AlertCircle className={`w-10 h-10 mx-auto ${dark ? 'text-[#F2A6A0]' : 'text-[#9B2C2C]'}`} />
        <h1 className="font-display text-3xl">{title}</h1>
        <p className={`text-sm leading-relaxed ${dark ? 'text-ivory-muted' : 'text-ink-muted'}`}>
          {message}
        </p>
        <div className="pt-3 flex flex-col gap-3">
          <button
            type="button"
            onClick={onRetry}
            className={`w-full py-3 text-sm font-medium transition-colors cursor-pointer ${
              dark
                ? 'bg-champagne text-obsidian hover:bg-ivory'
                : 'bg-charcoal text-ivory hover:bg-gold-deep'
            }`}
          >
            Retry Verification
          </button>
          <button
            type="button"
            onClick={onGoToLogin}
            className={`w-full py-3 text-sm border transition-colors cursor-pointer ${
              dark
                ? 'border-ivory/20 text-ivory hover:border-ivory'
                : 'border-ink/20 text-ink hover:border-ink'
            }`}
          >
            {loginLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Protected route strictly for authenticated customers.
 * - Unauthenticated users -> /login
 * - Administrators -> /admin/dashboard
 */
export function CustomerRoute({ children }: { children: ReactNode }) {
  const { user, role, loading, profileLoading, profileStatus, authError, retryAuth, signOut } =
    useAuth();
  const { navigate } = useRouter();
  const [timedOut, setTimedOut] = useState(false);

  const isResolving =
    loading ||
    (Boolean(user) && (profileLoading || profileStatus === 'idle' || profileStatus === 'loading'));

  useEffect(() => {
    if (!isResolving) {
      setTimedOut(false);
      return;
    }
    const timer = setTimeout(() => setTimedOut(true), VERIFY_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [isResolving]);

  useEffect(() => {
    if (isResolving || authError || timedOut) return;
    if (!user) {
      navigate('/login');
      return;
    }
    if (role === 'admin') {
      navigate('/admin/dashboard');
    }
  }, [isResolving, authError, timedOut, user, role, navigate]);

  if (timedOut || (authError && !user)) {
    return (
      <AuthErrorScreen
        title="Unable to verify your session"
        message={
          authError ||
          'Session verification took too long. Please check your internet connection and try again, or sign in again.'
        }
        loginLabel="Go to Customer Sign In"
        onRetry={() => {
          setTimedOut(false);
          void retryAuth();
        }}
        onGoToLogin={async () => {
          await signOut();
          navigate('/login');
        }}
      />
    );
  }

  if (isResolving) {
    return <FullPageAuthLoader label="Verifying customer session…" />;
  }

  if (!user || role === 'admin') {
    return <FullPageAuthLoader label="Redirecting…" />;
  }

  return <>{children}</>;
}

/**
 * Protected route strictly for authenticated administrators (profiles.role === 'admin').
 * - Unauthenticated users -> /admin/login
 * - Customers / missing / error profiles -> explicit Access Denied screen (never renders admin UI)
 */
export function AdminRoute({ children }: { children: ReactNode }) {
  const {
    user,
    isAdmin,
    loading,
    profileLoading,
    profileStatus,
    profileError,
    authError,
    retryAuth,
    signOut,
  } = useAuth();
  const { navigate } = useRouter();
  const [timedOut, setTimedOut] = useState(false);

  const isResolving =
    loading ||
    (Boolean(user) && (profileLoading || profileStatus === 'idle' || profileStatus === 'loading'));

  useEffect(() => {
    if (!isResolving) {
      setTimedOut(false);
      return;
    }
    const timer = setTimeout(() => setTimedOut(true), VERIFY_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [isResolving]);

  useEffect(() => {
    if (isResolving || authError || timedOut) return;
    if (!user) {
      navigate('/admin/login');
    }
  }, [isResolving, authError, timedOut, user, navigate]);

  if (timedOut || (authError && !user)) {
    return (
      <AuthErrorScreen
        title="Unable to verify administrator session"
        message={
          authError ||
          'Administrator session verification timed out. Please retry or sign in again.'
        }
        loginLabel="Go to Admin Sign In"
        dark
        onRetry={() => {
          setTimedOut(false);
          void retryAuth();
        }}
        onGoToLogin={async () => {
          await signOut();
          navigate('/admin/login');
        }}
      />
    );
  }

  if (isResolving) {
    return <FullPageAuthLoader label="Verifying administrator credentials…" dark />;
  }

  if (!user) {
    return <FullPageAuthLoader label="Redirecting to admin sign in…" dark />;
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-obsidian text-ivory flex items-center justify-center px-5 py-16">
        <div className="max-w-md w-full bg-charcoal border border-champagne/25 p-8 sm:p-10 text-center space-y-4">
          <ShieldAlert className="w-10 h-10 text-[#F2A6A0] mx-auto" />
          <h1 className="font-display text-3xl text-ivory">Admin Access Restricted</h1>
          <p className="text-sm text-ivory-muted leading-relaxed">
            {profileStatus === 'error'
              ? `Could not verify administrator permissions: ${profileError || 'Unknown error.'}`
              : profileStatus === 'missing'
              ? `No profile record was found for ${user.email}. Only accounts with role "admin" in the profiles table may enter this console.`
              : `Your account (${user.email}) is signed in as a customer and cannot access administrator routes.`}
          </p>
          <div className="pt-3 flex flex-col gap-3">
            {profileStatus === 'error' && (
              <button
                type="button"
                onClick={() => void retryAuth()}
                className="w-full py-3 text-sm font-medium border border-champagne/50 text-champagne hover:bg-champagne hover:text-obsidian transition-colors cursor-pointer"
              >
                Retry Permission Check
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="w-full py-3 text-sm font-medium bg-champagne text-obsidian hover:bg-ivory transition-colors cursor-pointer"
            >
              Go to Customer Dashboard
            </button>
            <button
              type="button"
              onClick={async () => {
                await signOut();
                navigate('/admin/login');
              }}
              className="w-full py-3 text-sm border border-ivory/20 text-ivory hover:border-ivory transition-colors cursor-pointer"
            >
              Sign Out & Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
