import { useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import type { AppRoute } from '../types/index.ts';

interface AuthPageProps {
  onNavigate: (route: AppRoute) => void;
}

type AuthMode = 'login' | 'signup' | 'forgot';

function mapAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.toLowerCase().includes('invalid login credentials')) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (raw.toLowerCase().includes('email not confirmed')) {
    return 'Please confirm your email address using the link sent to your inbox before signing in.';
  }
  if (raw.toLowerCase().includes('user already registered')) {
    return 'An account already exists with this email. Try signing in instead.';
  }
  if (raw.toLowerCase().includes('password should be at least')) {
    return 'Choose a stronger password with at least 6 characters.';
  }
  return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
}

export function AuthPage({ onNavigate }: AuthPageProps) {
  const { user, loginEmail, registerEmail, sendReset } = useAuth();
  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  if (user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center space-y-5">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" strokeWidth={1.5} />
        <h1 className="text-2xl font-semibold text-white">You are signed in</h1>
        <p className="text-sm text-slate-400">{user.email}</p>
        <div className="flex justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="rounded-md bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-500 cursor-pointer"
          >
            Go to Dashboard
          </button>
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="rounded-md border border-slate-700 px-5 py-2.5 text-sm font-medium text-slate-200 hover:border-slate-500 cursor-pointer"
          >
            View Profile
          </button>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await loginEmail(email.trim(), password);
        onNavigate('dashboard');
      } else if (mode === 'signup') {
        if (fullName.trim().length < 2) {
          setError('Please enter your full name (at least 2 characters).');
          setLoading(false);
          return;
        }
        const res = await registerEmail(email.trim(), password, fullName.trim());
        if (res.needsEmailConfirmation) {
          setInfo(
            'Account created! Please check your email inbox and click the verification link to activate your account, then sign in.',
          );
          setMode('login');
        } else {
          onNavigate('dashboard');
        }
      } else {
        await sendReset(email.trim());
        setInfo(
          'If an account exists for that email address, a password reset link has been sent.',
        );
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <div className="rounded-xl border border-slate-800/90 bg-[#0B1324] p-7 sm:p-8 space-y-6">
        <div className="space-y-2 text-center">
          <Shield className="mx-auto h-9 w-9 text-blue-400" strokeWidth={1.6} />
          <h1 className="text-2xl font-semibold text-white">
            {mode === 'login'
              ? 'Sign in to CyberRakshak'
              : mode === 'signup'
              ? 'Create your account'
              : 'Reset your password'}
          </h1>
          <p className="text-sm text-slate-400">
            Save your link scans, message analyses, quiz progress, chat history, and cyber crime reports securely in Supabase.
          </p>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-3 rounded-lg border border-slate-800 bg-[#080F1E] p-1 text-xs font-medium">
          {(
            [
              { id: 'login', label: 'Sign In' },
              { id: 'signup', label: 'Sign Up' },
              { id: 'forgot', label: 'Reset' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setMode(tab.id);
                setError('');
                setInfo('');
              }}
              className={`rounded-md py-1.5 transition-colors cursor-pointer ${
                mode === tab.id ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div className="space-y-1.5">
              <label htmlFor="auth-name" className="block text-sm text-slate-200">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="h-11 w-full rounded-md border border-slate-700 bg-[#080F1E] px-3.5 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="auth-email" className="block text-sm text-slate-200">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-11 w-full rounded-md border border-slate-700 bg-[#080F1E] px-3.5 text-sm text-white focus:border-blue-500 focus:outline-none"
            />
          </div>

          {mode !== 'forgot' && (
            <div className="space-y-1.5">
              <label htmlFor="auth-password" className="block text-sm text-slate-200">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 w-full rounded-md border border-slate-700 bg-[#080F1E] px-3.5 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-md border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200 leading-relaxed">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {info && (
            <div className="rounded-md border border-emerald-500/30 bg-emerald-950/20 p-3 text-xs text-emerald-200 leading-relaxed">
              {info}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-blue-600 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>
              {mode === 'login'
                ? 'Sign In'
                : mode === 'signup'
                ? 'Create Account'
                : 'Send Reset Link'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
