import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useRouter } from '../contexts/RouterContext';
import { useSeo } from '../lib/seo';
import { EVENTQORA_IMAGES } from '../lib/catalog';
import { isValidEmail, isValidPhone } from '../lib/format';
import { isSupabaseConfigured, SUPABASE_NOT_CONFIGURED_MESSAGE } from '../lib/supabase';
import { InlineNotice } from '../components/Feedback';
import { SmartImage } from '../components/SmartImage';

export function PasswordField({
  id,
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
  rightSlot,
  dark = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  rightSlot?: ReactNode;
  dark?: boolean;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label
          htmlFor={id}
          className={`block text-xs font-medium tracking-wide uppercase ${
            dark ? 'text-ivory/85' : 'text-ink'
          }`}
        >
          {label}
        </label>
        {rightSlot}
      </div>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          required
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`w-full pl-4 pr-11 py-3 text-sm border focus:outline-none transition-colors ${
            dark
              ? 'bg-obsidian/70 border-ivory/15 focus:border-champagne text-ivory placeholder:text-ivory-muted/60'
              : 'bg-white border-sand focus:border-gold text-ink placeholder:text-ink-muted/60'
          }`}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          className={`absolute right-0 top-0 bottom-0 w-11 flex items-center justify-center transition-colors cursor-pointer ${
            dark
              ? 'text-ivory-muted hover:text-champagne'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}

function AuthShell({
  kicker,
  title,
  subtitle,
  children,
}: {
  kicker: string;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <section className="min-h-[90vh] pt-16 bg-cream grid grid-cols-1 lg:grid-cols-12">
      <div className="hidden lg:block lg:col-span-5 relative bg-obsidian overflow-hidden">
        <SmartImage
          src={EVENTQORA_IMAGES.anniversary}
          alt="Eventqora candlelit rooftop dining ambiance"
          loading="eager"
          className="w-full h-full object-cover"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-obsidian/90 via-obsidian/45 to-obsidian/30"
        />
        <div className="absolute bottom-0 left-0 right-0 p-10 text-ivory">
          <p className="text-xs tracking-[0.22em] uppercase text-champagne">Eventqora</p>
          <p className="mt-2 font-display text-3xl leading-snug">
            Every Event, Beautifully Crafted.
          </p>
          <p className="mt-3 text-sm text-ivory-muted max-w-sm leading-relaxed">
            Manage your profile, explore tailored packages, reserve event dates, and track booking
            progress in one place.
          </p>
        </div>
      </div>

      <div className="lg:col-span-7 flex items-center justify-center px-5 sm:px-8 py-14 sm:py-16">
        <div className="w-full max-w-md">
          <p className="text-xs font-medium tracking-[0.2em] uppercase text-gold-deep">{kicker}</p>
          <h1 className="mt-3 font-display text-4xl text-ink">{title}</h1>
          <p className="mt-2 text-sm text-ink-muted leading-relaxed">{subtitle}</p>

          {!isSupabaseConfigured && (
            <InlineNotice
              type="info"
              title="Supabase authentication not configured"
              message={SUPABASE_NOT_CONFIGURED_MESSAGE}
              className="mt-6"
            />
          )}

          <div className="mt-7">{children}</div>
        </div>
      </div>
    </section>
  );
}

const REMEMBER_EMAIL_KEY = 'eventqora_remembered_email';

export function LoginPage() {
  useSeo('Login — Eventqora', 'Sign in to your Eventqora customer account to view your profile and bookings.');
  const {
    signIn,
    role,
    user,
    loading,
    profileLoading,
    profileStatus,
    flashNotice,
    setFlashNotice,
  } = useAuth();
  const { navigate } = useRouter();

  const [email, setEmail] = useState(() => {
    try {
      return window.localStorage.getItem(REMEMBER_EMAIL_KEY) || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(Boolean(email));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Only auto-redirect an already-authenticated session once the profile role has finished resolving.
  useEffect(() => {
    if (submitting || loading || profileLoading || !user) return;
    if (profileStatus === 'idle' || profileStatus === 'loading') return;
    navigate(role === 'admin' ? '/admin/dashboard' : '/dashboard');
  }, [submitting, loading, profileLoading, profileStatus, user, role, navigate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFlashNotice(null);

    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    try {
      if (rememberMe) {
        window.localStorage.setItem(REMEMBER_EMAIL_KEY, email.trim());
      } else {
        window.localStorage.removeItem(REMEMBER_EMAIL_KEY);
      }
    } catch {
      // Ignore storage access errors in restricted browsers
    }

    setSubmitting(true);
    const res = await signIn(email, password);
    setSubmitting(false);

    if (res.error) {
      const lower = res.error.toLowerCase();
      if (lower.includes('email not confirmed')) {
        setError('Please confirm your email address using the link we sent before signing in.');
      } else {
        setError(res.error);
      }
      return;
    }

    // If profile resolution was superseded by another auth transition, do nothing.
    if (!res.role) return;

    // Strict role-based redirect directly from the fetched Supabase profiles.role.
    if (res.role === 'admin') {
      navigate('/admin/dashboard');
    } else {
      navigate('/dashboard');
    }
  };

  return (
    <AuthShell
      kicker="Customer Access"
      title="Welcome back."
      subtitle="Sign in with your email and password to manage your bookings and profile."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {flashNotice && <InlineNotice type="success" title="Registration complete" message={flashNotice} />}
        {error && <InlineNotice type="error" message={error} />}

        <div>
          <label
            htmlFor="login-email"
            className="block text-xs font-medium tracking-wide uppercase text-ink mb-1.5"
          >
            Email Address
          </label>
          <input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full px-4 py-3 text-sm bg-white border border-sand focus:border-gold focus:outline-none text-ink"
          />
        </div>

        <PasswordField
          id="login-password"
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          placeholder="Enter your password"
          rightSlot={
            <button
              type="button"
              onClick={() => navigate('/forgot-password')}
              className="text-xs text-gold-deep hover:text-ink transition-colors cursor-pointer"
            >
              Forgot password?
            </button>
          }
        />

        <label className="inline-flex items-center gap-2.5 text-sm text-ink-muted cursor-pointer select-none">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="accent-gold w-4 h-4"
          />
          <span>Remember my email on this device</span>
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3.5 text-sm font-medium bg-charcoal text-ivory hover:bg-champagne hover:text-obsidian disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{submitting ? 'Signing In…' : 'Login'}</span>
        </button>

        <p className="text-sm text-ink-muted text-center pt-2">
          New to Eventqora?{' '}
          <button
            type="button"
            onClick={() => {
              setFlashNotice(null);
              navigate('/register');
            }}
            className="text-ink font-medium underline underline-offset-4 hover:text-gold-deep cursor-pointer"
          >
            Create an account
          </button>
        </p>
      </form>
    </AuthShell>
  );
}

export function RegisterPage() {
  useSeo(
    'Register — Eventqora',
    'Create your Eventqora customer account to book events, edit your profile, and track booking status.'
  );
  const { signUp, setFlashNotice } = useAuth();
  const { navigate } = useRouter();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fullName.trim() || fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!isValidPhone(phone)) {
      setError('Please enter a valid phone number.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setError('Password must include at least one letter and one number.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Password and confirm password do not match.');
      return;
    }

    setSubmitting(true);
    const res = await signUp(fullName, email, password, phone);
    setSubmitting(false);

    if (res.error) {
      setError(res.error);
      return;
    }

    if (res.needsEmailConfirmation) {
      setFlashNotice(
        'Your account was created! Please check your email and click the confirmation link before logging in.'
      );
    } else {
      setFlashNotice('Registration successful. Please sign in with your new credentials.');
    }

    navigate('/login');
  };

  return (
    <AuthShell
      kicker="Customer Registration"
      title="Create your account."
      subtitle="Register to reserve events, view booking history, and track confirmation updates."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {error && <InlineNotice type="error" message={error} />}

        <div>
          <label
            htmlFor="reg-name"
            className="block text-xs font-medium tracking-wide uppercase text-ink mb-1.5"
          >
            Full Name *
          </label>
          <input
            id="reg-name"
            type="text"
            required
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your full name"
            className="w-full px-4 py-3 text-sm bg-white border border-sand focus:border-gold focus:outline-none text-ink"
          />
        </div>

        <div>
          <label
            htmlFor="reg-email"
            className="block text-xs font-medium tracking-wide uppercase text-ink mb-1.5"
          >
            Email Address *
          </label>
          <input
            id="reg-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full px-4 py-3 text-sm bg-white border border-sand focus:border-gold focus:outline-none text-ink"
          />
        </div>

        <div>
          <label
            htmlFor="reg-phone"
            className="block text-xs font-medium tracking-wide uppercase text-ink mb-1.5"
          >
            Phone Number *
          </label>
          <input
            id="reg-phone"
            type="tel"
            required
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98765 43210"
            className="w-full px-4 py-3 text-sm bg-white border border-sand focus:border-gold focus:outline-none text-ink tabular-nums"
          />
        </div>

        <PasswordField
          id="reg-password"
          label="Password *"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          placeholder="Min 8 chars, letters & numbers"
        />

        <PasswordField
          id="reg-confirm-password"
          label="Confirm Password *"
          value={confirmPassword}
          onChange={setConfirmPassword}
          autoComplete="new-password"
          placeholder="Re-enter your password"
        />

        <p className="text-xs text-ink-muted leading-relaxed">
          Use at least 8 characters including both letters and numbers.
        </p>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3.5 mt-1 text-sm font-medium bg-charcoal text-ivory hover:bg-champagne hover:text-obsidian disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{submitting ? 'Creating Account…' : 'Create Account'}</span>
        </button>

        <p className="text-sm text-ink-muted text-center pt-2">
          Already registered?{' '}
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="text-ink font-medium underline underline-offset-4 hover:text-gold-deep cursor-pointer"
          >
            Login here
          </button>
        </p>
      </form>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  useSeo('Forgot Password — Eventqora', 'Request a password reset link for your Eventqora account.');
  const { resetPassword } = useAuth();
  const { navigate } = useRouter();

  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    const res = await resetPassword(email);
    setSubmitting(false);

    if (res.error) {
      setError(res.error);
      return;
    }

    setSuccess('Password reset instructions have been sent to your email address.');
  };

  return (
    <AuthShell
      kicker="Account Recovery"
      title="Reset your password."
      subtitle="Enter the email registered with your Eventqora account and we will send a recovery link."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {error && <InlineNotice type="error" message={error} />}
        {success && <InlineNotice type="success" message={success} />}

        <div>
          <label
            htmlFor="reset-email"
            className="block text-xs font-medium tracking-wide uppercase text-ink mb-1.5"
          >
            Email Address
          </label>
          <input
            id="reset-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full px-4 py-3 text-sm bg-white border border-sand focus:border-gold focus:outline-none text-ink"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3.5 text-sm font-medium bg-charcoal text-ivory hover:bg-champagne hover:text-obsidian disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{submitting ? 'Sending Reset Link…' : 'Send Reset Link'}</span>
        </button>

        <p className="text-sm text-ink-muted text-center pt-2">
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="text-ink font-medium underline underline-offset-4 hover:text-gold-deep cursor-pointer"
          >
            Back to Login
          </button>
        </p>
      </form>
    </AuthShell>
  );
}
