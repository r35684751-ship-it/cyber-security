import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { User } from '@supabase/supabase-js';
import { authFetch, supabase } from '../lib/supabase.ts';
import type { UserProfile } from '../types/index.ts';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isAdmin: boolean;
  refreshProfile: () => Promise<UserProfile | null>;
  loginEmail: (email: string, password: string) => Promise<void>;
  registerEmail: (
    email: string,
    password: string,
    fullName: string,
  ) => Promise<{ needsEmailConfirmation: boolean }>;
  sendReset: (email: string) => Promise<void>;
  signOutUser: () => Promise<void>;
  notify: (type: ToastMessage['type'], text: string) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (type: ToastMessage['type'], text: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
      setTimeout(() => {
        dismissToast(id);
      }, 4500);
    },
    [dismissToast],
  );

  const syncProfile = useCallback(
    async (
      currentUser: User | null,
      options?: { fullName?: string; event?: 'login' | 'signup' },
    ) => {
      if (!currentUser) {
        setProfile(null);
        return null;
      }
      try {
        const res = await authFetch('/api/profile/sync', {
          method: 'POST',
          body: JSON.stringify({
            fullName:
              options?.fullName ||
              (typeof currentUser.user_metadata?.['full_name'] === 'string'
                ? currentUser.user_metadata['full_name']
                : ''),
            event: options?.event,
          }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          if (err.error) {
            notify('error', err.error);
          }
          return null;
        }
        const data = (await res.json()) as { profile: UserProfile };
        setProfile(data.profile);
        return data.profile;
      } catch (error) {
        console.error('Supabase profile sync error:', error);
        return null;
      }
    },
    [notify],
  );

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      const sessionUser = data.session?.user ?? null;
      setUser(sessionUser);
      if (sessionUser) {
        await syncProfile(sessionUser);
      }
      if (active) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const sessionUser = session?.user ?? null;
      setUser(sessionUser);
      if (sessionUser) {
        await syncProfile(sessionUser);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [syncProfile]);

  const refreshProfile = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return null;
    return syncProfile(data.user);
  }, [syncProfile]);

  const loginEmail = useCallback(
    async (email: string, password: string) => {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      setUser(data.user);
      await syncProfile(data.user, { event: 'login' });
      notify('success', 'Signed in successfully.');
    },
    [notify, syncProfile],
  );

  const registerEmail = useCallback(
    async (email: string, password: string, fullName: string) => {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName.trim() },
        },
      });
      if (error) throw error;
      const needsEmailConfirmation = !data.session;
      if (data.session && data.user) {
        setUser(data.user);
        await syncProfile(data.user, { fullName: fullName.trim(), event: 'signup' });
        notify('success', 'Account created and profile saved to Supabase.');
      } else {
        notify('info', 'Account created. Please confirm your email before signing in.');
      }
      return { needsEmailConfirmation };
    },
    [notify, syncProfile],
  );

  const sendReset = useCallback(
    async (email: string) => {
      const redirectTo = `${window.location.origin}/#/auth`;
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
      if (error) throw error;
      notify('info', 'Password reset email sent if an account exists.');
    },
    [notify],
  );

  const signOutUser = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      notify('error', error.message || 'Sign out failed.');
      return;
    }
    setUser(null);
    setProfile(null);
    notify('info', 'You have been signed out safely.');
  }, [notify]);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isAdmin: profile?.role === 'admin',
        refreshProfile,
        loginEmail,
        registerEmail,
        sendReset,
        signOutUser,
        notify,
        toasts,
        dismissToast,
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
