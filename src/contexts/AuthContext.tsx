import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import type { Profile, ProfileStatus, UserRole } from '../types';
import { fetchUserProfile, withTimeout } from '../lib/db';
import { isSupabaseConfigured, SUPABASE_NOT_CONFIGURED_MESSAGE, supabase } from '../lib/supabase';

interface SignInResult {
  error: string | null;
  role: UserRole;
  isAdmin: boolean;
  profileStatus: ProfileStatus;
  profileError: string | null;
}

interface SignUpResult {
  error: string | null;
  needsEmailConfirmation?: boolean;
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  role: UserRole;
  isAdmin: boolean;
  isCustomer: boolean;
  loading: boolean;
  profileLoading: boolean;
  profileStatus: ProfileStatus;
  profileError: string | null;
  authError: string | null;
  isConfigured: boolean;
  flashNotice: string | null;
  setFlashNotice: (msg: string | null) => void;
  signIn: (email: string, password: string) => Promise<SignInResult>;
  signUp: (
    fullName: string,
    email: string,
    password: string,
    phone?: string
  ) => Promise<SignUpResult>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
  refreshProfile: () => Promise<void>;
  retryAuth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const AUTH_TIMEOUT_MS = 12000;

/**
 * Strictly derive role from the existing Supabase profiles row.
 * Only an explicit `admin` value grants administrator access; any other
 * authenticated user (including missing/default rows) is treated as `customer`.
 */
function resolveRole(profile: Profile | null, hasUser: boolean): UserRole {
  if (!hasUser) return null;
  const rawRole = profile && typeof profile.role === 'string' ? profile.role.trim().toLowerCase() : '';
  if (rawRole === 'admin') return 'admin';
  return 'customer';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [profileLoading, setProfileLoading] = useState<boolean>(false);
  const [profileStatus, setProfileStatus] = useState<ProfileStatus>('idle');
  const [profileError, setProfileError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [flashNotice, setFlashNotice] = useState<string | null>(null);

  // Monotonic guard preventing stale async profile responses from overwriting newer sessions.
  const authSeqRef = useRef(0);
  // Prevents onAuthStateChange from flashing an active session during signup auto-signout.
  const isRegisteringRef = useRef(false);
  // Prevents onAuthStateChange from competing with signIn()'s deterministic profile fetch.
  const isSigningInRef = useRef(false);
  // Tracks which user's profile is currently being fetched so duplicate INITIAL_SESSION events don't deadlock.
  const inFlightProfileUidRef = useRef<string | null>(null);
  const mountedRef = useRef(true);

  const clearAuthState = useCallback(() => {
    authSeqRef.current += 1;
    inFlightProfileUidRef.current = null;
    setSession(null);
    setUser(null);
    setProfile(null);
    setProfileLoading(false);
    setProfileStatus('idle');
    setProfileError(null);
    setAuthError(null);
  }, []);

  const loadProfileForUser = useCallback(
    async (
      uid: string,
      options?: { retryOnceOnMissing?: boolean; seq?: number }
    ): Promise<{ data: Profile | null; status: ProfileStatus; error: string | null }> => {
      const seq = options?.seq ?? ++authSeqRef.current;

      if (!supabase) {
        return { data: null, status: 'error', error: SUPABASE_NOT_CONFIGURED_MESSAGE };
      }

      inFlightProfileUidRef.current = uid;
      setProfileLoading(true);
      setProfileStatus('loading');
      setProfileError(null);

      try {
        const res = await fetchUserProfile(uid, {
          retryOnceOnMissing: options?.retryOnceOnMissing,
        });

        // Discard result if a newer auth transition (logout or account switch) already started.
        if (!mountedRef.current || seq !== authSeqRef.current) {
          return { data: null, status: 'idle', error: null };
        }

        if (res.error) {
          setProfile(null);
          setProfileStatus('error');
          setProfileError(res.error);
          return { data: null, status: 'error', error: res.error };
        }

        if (!res.data) {
          setProfile(null);
          setProfileStatus('missing');
          setProfileError(null);
          return { data: null, status: 'missing', error: null };
        }

        setProfile(res.data);
        setProfileStatus('loaded');
        setProfileError(null);
        return { data: res.data, status: 'loaded', error: null };
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Unable to verify your profile details.';
        if (mountedRef.current && seq === authSeqRef.current) {
          setProfile(null);
          setProfileStatus('error');
          setProfileError(msg);
        }
        return { data: null, status: 'error', error: msg };
      } finally {
        if (mountedRef.current && seq === authSeqRef.current) {
          inFlightProfileUidRef.current = null;
          setProfileLoading(false);
        }
      }
    },
    []
  );

  const verifySession = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    const bootSeq = ++authSeqRef.current;
    setLoading(true);
    setAuthError(null);

    try {
      const { data, error } = await withTimeout(
        supabase.auth.getSession(),
        AUTH_TIMEOUT_MS,
        'Session verification timed out. Please check your connection or sign in again.'
      );

      if (!mountedRef.current) return;

      // If another explicit auth action (signIn / signOut / onAuthStateChange) already superseded this boot,
      // do not overwrite its user/profile state—only guarantee `loading` finishes below in `finally`.
      if (bootSeq !== authSeqRef.current) return;

      if (error) {
        clearAuthState();
        setAuthError(error.message || 'Unable to verify your session.');
        return;
      }

      if (!data.session?.user) {
        clearAuthState();
        return;
      }

      setSession(data.session);
      setUser(data.session.user);
      await loadProfileForUser(data.session.user.id, { seq: bootSeq });
    } catch (err) {
      if (!mountedRef.current) return;
      if (bootSeq === authSeqRef.current) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Session verification failed. Please sign in again.';
        setAuthError(msg);
        setProfileLoading(false);
        setProfileStatus((prev) => (prev === 'loading' || prev === 'idle' ? 'error' : prev));
        setProfileError((prev) => prev ?? msg);
      }
    } finally {
      // Always finish initial session verification so loaders never spin indefinitely.
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, [clearAuthState, loadProfileForUser]);

  useEffect(() => {
    mountedRef.current = true;
    void verifySession();

    if (!supabase) {
      return () => {
        mountedRef.current = false;
      };
    }

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mountedRef.current) return;
      if (isRegisteringRef.current || isSigningInRef.current) return;

      if (event === 'SIGNED_OUT' || !nextSession?.user) {
        clearAuthState();
        setLoading(false);
        return;
      }

      const nextUid = nextSession.user.id;
      setSession(nextSession);
      setUser((prev) => {
        if (prev?.id && prev.id !== nextUid) {
          setProfile(null);
          setProfileStatus('loading');
          setProfileError(null);
        }
        return nextSession.user;
      });
      setAuthError(null);
      setLoading(false);

      // Avoid canceling an already in-flight profile fetch for the exact same user
      // (prevents duplicate INITIAL_SESSION / SIGNED_IN races from stalling at 'idle').
      if (
        (event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED') &&
        inFlightProfileUidRef.current === nextUid
      ) {
        return;
      }

      const eventSeq = ++authSeqRef.current;
      inFlightProfileUidRef.current = nextUid;
      setProfileLoading(true);
      setProfileStatus('loading');
      setProfileError(null);

      // Defer Supabase table query slightly outside the auth callback to avoid client deadlocks.
      setTimeout(() => {
        if (!mountedRef.current || eventSeq !== authSeqRef.current) return;
        if (event === 'TOKEN_REFRESHED') {
          void loadProfileForUser(nextUid, { seq: eventSeq });
        } else {
          void loadProfileForUser(nextUid, { seq: eventSeq, retryOnceOnMissing: true });
        }
      }, 0);
    });

    return () => {
      mountedRef.current = false;
      listener.subscription.unsubscribe();
    };
  }, [clearAuthState, loadProfileForUser, verifySession]);

  const signIn = async (email: string, password: string): Promise<SignInResult> => {
    if (!supabase) {
      return {
        error: SUPABASE_NOT_CONFIGURED_MESSAGE,
        role: null,
        isAdmin: false,
        profileStatus: 'error',
        profileError: SUPABASE_NOT_CONFIGURED_MESSAGE,
      };
    }

    isSigningInRef.current = true;
    try {
      // Purge any previous account's role/profile synchronously before authenticating.
      clearAuthState();
      const loginSeq = ++authSeqRef.current;

      const { data, error } = await withTimeout(
        supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        }),
        AUTH_TIMEOUT_MS,
        'Sign in timed out. Please check your connection and try again.'
      );

      if (error || !data.user || !data.session) {
        if (loginSeq === authSeqRef.current) {
          clearAuthState();
        }
        return {
          error: error?.message || 'Unable to sign in with those credentials.',
          role: null,
          isAdmin: false,
          profileStatus: 'idle',
          profileError: null,
        };
      }

      setSession(data.session);
      setUser(data.user);
      setAuthError(null);

      const profileRes = await loadProfileForUser(data.user.id, {
        seq: loginSeq,
        retryOnceOnMissing: true,
      });

      // If another auth action superseded this login while fetching the profile, abort cleanly.
      if (loginSeq !== authSeqRef.current) {
        return {
          error: null,
          role: null,
          isAdmin: false,
          profileStatus: 'idle',
          profileError: null,
        };
      }

      const resolvedRole = resolveRole(profileRes.data, true);
      return {
        error: null,
        role: resolvedRole,
        isAdmin: resolvedRole === 'admin',
        profileStatus: profileRes.status,
        profileError: profileRes.error,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in right now.';
      return {
        error: msg,
        role: null,
        isAdmin: false,
        profileStatus: 'error',
        profileError: msg,
      };
    } finally {
      isSigningInRef.current = false;
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  };

  const signUp = async (
    fullName: string,
    email: string,
    password: string,
    phone?: string
  ): Promise<SignUpResult> => {
    if (!supabase) return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };

    isRegisteringRef.current = true;
    try {
      // Ensure any prior session is fully cleared before creating a new customer account.
      clearAuthState();

      // Never pass an admin role from the client. Existing Supabase trigger creates the customer profile.
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            phone: phone?.trim() || null,
          },
        },
      });

      if (error) return { error: error.message };

      const needsEmailConfirmation = Boolean(!data.session);

      // If email confirmation is disabled and Supabase returned an active session,
      // sign out cleanly so the user is redirected to /login with a success notice.
      if (data.session) {
        await supabase.auth.signOut();
      }
      clearAuthState();

      return { error: null, needsEmailConfirmation };
    } finally {
      isRegisteringRef.current = false;
    }
  };

  const signOut = async () => {
    try {
      if (supabase) {
        await withTimeout(supabase.auth.signOut(), 6000, 'Sign out timed out.').catch(() => {
          // Clear local auth state even if network sign-out times out
        });
      }
    } finally {
      clearAuthState();
      setLoading(false);
      setFlashNotice(null);
    }
  };

  const resetPassword = async (email: string) => {
    if (!supabase) return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };
    const redirectTo = `${window.location.origin}${window.location.pathname}#/login`;
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
    if (error) return { error: error.message };
    return { error: null };
  };

  const refreshProfile = async () => {
    if (user?.id) {
      await loadProfileForUser(user.id);
    }
  };

  const retryAuth = async () => {
    await verifySession();
  };

  const role = resolveRole(profile, Boolean(user));
  const isAdmin = role === 'admin';
  const isCustomer = role === 'customer';

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        role,
        isAdmin,
        isCustomer,
        loading,
        profileLoading,
        profileStatus,
        profileError,
        authError,
        isConfigured: isSupabaseConfigured,
        flashNotice,
        setFlashNotice,
        signIn,
        signUp,
        signOut,
        resetPassword,
        refreshProfile,
        retryAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
