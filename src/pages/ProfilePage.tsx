import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, LogOut, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { authFetch } from '../lib/supabase.ts';
import type { AppRoute } from '../types/index.ts';

interface ProfilePageProps {
  onNavigate: (route: AppRoute) => void;
}

export function ProfilePage({ onNavigate }: ProfilePageProps) {
  const { user, profile, refreshProfile, signOutUser, notify } = useAuth();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName || '');
      setPhone(profile.phone || '');
    }
  }, [profile]);

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center space-y-4">
        <User className="mx-auto h-10 w-10 text-slate-500" />
        <h1 className="text-xl font-semibold text-white">Sign in required</h1>
        <p className="text-sm text-slate-400">
          Sign in to view and manage your CyberRakshak account profile.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('auth')}
          className="rounded-md bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-500 cursor-pointer"
        >
          Sign In
        </button>
      </div>
    );
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await authFetch('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({ fullName: fullName.trim(), phone: phone.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update profile.');
      await refreshProfile();
      notify('success', 'Profile saved successfully.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-6">
        <div>
          <p className="text-sm font-medium text-blue-400">Account Settings</p>
          <h1 className="mt-1 text-3xl font-semibold text-white">User Profile</h1>
        </div>
        <button
          type="button"
          onClick={async () => {
            await signOutUser();
            onNavigate('home');
          }}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-slate-700 px-4 py-2 text-sm text-slate-200 hover:border-rose-500/60 hover:text-rose-300 cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-xl border border-slate-800/80 bg-[#0B1324] p-6 sm:p-8 space-y-5"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 border-b border-slate-800/80 pb-5 text-sm">
          <div>
            <p className="text-xs text-slate-400">Account Email</p>
            <p className="mt-1 font-mono text-slate-200 break-all">{user.email}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Account Role</p>
            <p className="mt-1 inline-flex items-center gap-1.5 font-medium text-emerald-400 capitalize">
              <ShieldCheck className="h-4 w-4" />
              {profile?.role || 'user'}
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="prof-name" className="block text-sm font-medium text-slate-200">
            Full Name
          </label>
          <input
            id="prof-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="h-11 w-full rounded-md border border-slate-700 bg-[#080F1E] px-3.5 text-sm text-white focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="prof-phone" className="block text-sm font-medium text-slate-200">
            Phone Number (optional)
          </label>
          <input
            id="prof-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98XXXXXXXX"
            className="h-11 w-full rounded-md border border-slate-700 bg-[#080F1E] px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-between border-t border-slate-800/80 pt-5">
          <p className="text-xs text-slate-400 tabular-nums">
            Awareness Score: {profile?.awarenessScore ?? 45}% · Quizzes:{' '}
            {profile?.quizzesCompleted ?? 0}
          </p>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-10 items-center gap-2 rounded-md bg-blue-600 px-5 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Changes
          </button>
        </div>
      </form>
    </div>
  );
}
