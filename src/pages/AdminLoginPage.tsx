import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Loader2, Shield } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useRouter } from '../contexts/RouterContext';
import { useSeo } from '../lib/seo';
import { isValidEmail } from '../lib/format';
import { isSupabaseConfigured, SUPABASE_NOT_CONFIGURED_MESSAGE } from '../lib/supabase';
import { PasswordField } from './AuthPages';

export function AdminLoginPage() {
  useSeo('Admin Login — Eventqora Console', 'Authorized administrator sign-in for the Eventqora management portal.');
  const { signIn, signOut, user, isAdmin, loading, profileLoading, profileStatus } = useAuth();
  const { navigate } = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (submitting || loading || profileLoading || !user) return;
    if (profileStatus !== 'loaded') return;
    if (isAdmin) {
      navigate('/admin/dashboard');
    }
  }, [submitting, loading, profileLoading, profileStatus, user, isAdmin, navigate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isValidEmail(email)) {
      setError('Please enter a valid administrator email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    const res = await signIn(email, password);
    if (res.error) {
      setSubmitting(false);
      setError(res.error);
      return;
    }

    if (!res.role) {
      setSubmitting(false);
      return;
    }

    // Enforce admin-only access strictly from Supabase profiles.role.
    if (res.role !== 'admin') {
      await signOut();
      setSubmitting(false);
      if (res.profileStatus === 'error') {
        setError(
          `Could not verify administrator permissions: ${res.profileError || 'Profile lookup failed.'}`
        );
      } else if (res.profileStatus === 'missing') {
        setError(
          'Access denied. No profile record was found for this account in the profiles table.'
        );
      } else {
        setError(
          'Access denied. Customer accounts cannot sign in to the administration portal.'
        );
      }
      return;
    }

    setSubmitting(false);
    navigate('/admin/dashboard');
  };

  return (
    <div className="min-h-screen bg-obsidian text-ivory flex flex-col">
      {/* Minimal standalone admin auth header */}
      <div className="px-6 py-5 border-b border-ivory/10 flex items-center justify-between">
        <span className="font-display text-2xl font-semibold tracking-wide text-champagne">
          Eventqora
        </span>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-2 text-xs text-ivory-muted hover:text-champagne transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to Website</span>
        </button>
      </div>

      <div className="flex-1 flex items-center justify-center px-5 py-16">
        <div className="w-full max-w-md bg-charcoal border border-champagne/25 p-8 sm:p-10">
          <div className="flex items-center gap-3 text-champagne">
            <Shield className="w-5 h-5" />
            <span className="text-xs font-medium tracking-[0.2em] uppercase">
              Administration Portal
            </span>
          </div>

          <h1 className="mt-4 font-display text-4xl text-ivory">Admin Sign In</h1>
          <p className="mt-2 text-sm text-ivory-muted leading-relaxed">
            Restricted to authorized Eventqora administrators whose profile role is set to{' '}
            <code className="font-mono text-champagne">admin</code>.
          </p>

          {!isSupabaseConfigured && (
            <div className="mt-6 border border-champagne/30 bg-obsidian/70 px-4 py-3 text-xs text-ivory-muted leading-relaxed">
              {SUPABASE_NOT_CONFIGURED_MESSAGE}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-6 border border-[#A54A42] bg-[#3A1916] px-4 py-3 text-sm text-[#FAD5D1]"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-5">
            <div>
              <label
                htmlFor="admin-email"
                className="block text-xs font-medium tracking-wide uppercase text-ivory/85 mb-1.5"
              >
                Administrator Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@eventqora.com"
                className="w-full px-4 py-3 text-sm bg-obsidian/70 border border-ivory/15 focus:border-champagne focus:outline-none text-ivory placeholder:text-ivory-muted/60"
              />
            </div>

            <PasswordField
              id="admin-password"
              label="Password"
              value={password}
              onChange={setPassword}
              autoComplete="current-password"
              placeholder="Enter administrator password"
              dark
            />

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 text-sm font-medium bg-champagne text-obsidian hover:bg-ivory disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{submitting ? 'Verifying Credentials…' : 'Sign In to Admin Panel'}</span>
            </button>
          </form>
        </div>
      </div>

      <footer className="px-6 py-4 border-t border-ivory/10 text-center text-xs text-ivory-muted">
        Eventqora Management Console · Authorized Access Only
      </footer>
    </div>
  );
}
