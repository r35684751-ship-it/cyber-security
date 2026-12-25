import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  History,
  Info,
  Loader2,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { authFetch, optionalAuthFetch } from '../lib/supabase.ts';
import { DEMO_MESSAGE_EXAMPLES, DEMO_MESSAGE_RESULT } from '../lib/demoData.ts';
import { getRiskTextColor, RiskIndicator } from '../components/RiskDisplay.tsx';
import type { AppRoute, MessageCheckResult } from '../types/index.ts';

interface MessageDetectorPageProps {
  onNavigate: (route: AppRoute) => void;
}

const CHANNELS = ['SMS', 'WhatsApp', 'Email', 'Other'] as const;

export function MessageDetectorPage({ onNavigate }: MessageDetectorPageProps) {
  const { user, notify } = useAuth();
  const [channel, setChannel] = useState<(typeof CHANNELS)[number]>('SMS');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<MessageCheckResult | null>(null);
  const [isDemoView, setIsDemoView] = useState(false);
  const [history, setHistory] = useState<MessageCheckResult[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const loadHistory = useCallback(async () => {
    if (!user) {
      setHistory([]);
      return;
    }
    setHistoryLoading(true);
    try {
      const res = await authFetch('/api/message-checks');
      if (res.ok) {
        const data = (await res.json()) as { checks: MessageCheckResult[] };
        setHistory(data.checks || []);
      }
    } catch {
      // silent
    } finally {
      setHistoryLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleAnalyze = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setIsDemoView(false);

    if (message.trim().length < 10) {
      setError('Paste at least 10 characters of message text to scan.');
      return;
    }

    setLoading(true);
    try {
      const res = await optionalAuthFetch('/api/analyze/message', {
        method: 'POST',
        body: JSON.stringify({ channel, message: message.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not analyze message.');
      }
      setResult(data.result);
      if (data.result.saved) {
        notify('success', 'Message analyzed and saved to Supabase.');
        loadHistory();
      } else if (data.result.saveError) {
        notify('error', data.result.saveError);
      } else {
        notify('info', 'Message analysis complete.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to analyze message.';
      setError(msg);
      notify('error', msg);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id?: number) => {
    if (!id) return;
    try {
      const res = await authFetch(`/api/message-checks/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setHistory((prev) => prev.filter((item) => item.id !== id));
        notify('success', 'Message check deleted.');
      }
    } catch {
      notify('error', 'Failed to delete message check.');
    }
  };

  const openDemo = () => {
    setChannel('SMS');
    setMessage(DEMO_MESSAGE_EXAMPLES[0].message);
    setResult(DEMO_MESSAGE_RESULT);
    setIsDemoView(true);
    setError('');
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 border-b border-slate-800/80 pb-8 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl space-y-2">
          <p className="text-sm font-medium text-blue-400">Prevention Tool</p>
          <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            AI Fake Message Detector
          </h1>
          <p className="text-base text-slate-300 leading-relaxed">
            Paste any SMS, WhatsApp text, or email to inspect for fake lottery alerts, bank KYC threats, OTP traps, fake job offers, phishing links, and impersonation tactics.
          </p>
        </div>
        <button
          type="button"
          onClick={openDemo}
          className="inline-flex min-h-[40px] items-center justify-center rounded-md border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 hover:border-blue-500/60 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          Load Demo Example
        </button>
      </div>

      <form onSubmit={handleAnalyze} className="mt-8 space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-slate-300">Message source:</span>
          <div className="inline-flex rounded-lg border border-slate-800 bg-[#0B1324] p-1">
            {CHANNELS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setChannel(item)}
                className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  channel === item
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="message-textarea" className="block text-sm font-medium text-slate-200">
            Message text (do not paste real OTPs, passwords, or PINs)
          </label>
          <textarea
            id="message-textarea"
            rows={5}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Paste the suspicious SMS, WhatsApp forward, or email content here…"
            className="w-full rounded-md border border-slate-700 bg-[#0B1324] p-4 text-sm leading-relaxed text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
            <span>Try sample:</span>
            {DEMO_MESSAGE_EXAMPLES.map((sample) => (
              <button
                key={sample.label}
                type="button"
                onClick={() => {
                  setChannel(sample.channel);
                  setMessage(sample.message);
                  setError('');
                }}
                className="underline decoration-slate-600 underline-offset-4 hover:text-blue-300 cursor-pointer"
              >
                {sample.label}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-11 min-w-[165px] items-center justify-center gap-2 rounded-md bg-blue-600 px-6 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Scanning…
              </>
            ) : (
              'Analyze Message'
            )}
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 rounded-md border border-rose-500/40 bg-rose-950/30 p-3.5 text-sm text-rose-200">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
            <span>{error}</span>
          </div>
        )}
      </form>

      {result && (
        <section className="mt-10 rounded-xl border border-slate-800/90 bg-[#0B1324] p-6 sm:p-8 space-y-6 animate-fade-up">
          {isDemoView && (
            <div className="flex items-center gap-2 rounded-md border border-blue-500/30 bg-blue-950/30 px-3.5 py-2 text-xs text-blue-200">
              <Info className="h-4 w-4 shrink-0 text-blue-400" />
              <span>Demo Preview Data — Click “Analyze Message” above to run a live AI check.</span>
            </div>
          )}

          <div className="space-y-1 border-b border-slate-800/80 pb-5">
            <p className="text-xs text-slate-400">
              {result.channel} <span aria-hidden="true">·</span> Detected Classification
            </p>
            <h2 className="text-2xl font-semibold text-white">{result.scamType}</h2>
          </div>

          <RiskIndicator level={result.riskLevel} score={result.riskScore} />

          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-white">Suspicious Words or Phrases</h3>
            {result.suspiciousPhrases.length > 0 ? (
              <div className="space-y-1.5 border-t border-slate-800/70 pt-3">
                {result.suspiciousPhrases.map((phrase, idx) => (
                  <p key={idx} className="font-mono text-sm text-amber-300">
                    “{phrase}”
                  </p>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-400">
                No blatantly manipulative phrases were highlighted. Verify the sender independently anyway.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-8 border-t border-slate-800/80 pt-6 md:grid-cols-2">
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-white">Reasons for the Risk</h3>
              <ul className="space-y-2.5 text-sm text-slate-300">
                {result.reasons.map((reason, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-white">Recommended Actions</h3>
              <ul className="space-y-2.5 text-sm text-slate-300">
                {result.recommendations.map((rec, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                    <span>{rec}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <p className="rounded-md border border-slate-800 bg-[#080F1E] p-4 text-xs leading-relaxed text-slate-400">
            AI analysis can make mistakes and cannot guarantee that any message is genuine. Never share OTPs, UPI PINs, or account credentials based on an incoming text or call. If money has been lost in India, call 1930 immediately.
          </p>
        </section>
      )}

      {/* History */}
      <section className="mt-14 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-blue-400" />
            <h2 className="text-xl font-semibold text-white">Recent Message Scans</h2>
          </div>
          {!user && (
            <button
              type="button"
              onClick={() => onNavigate('auth')}
              className="text-sm font-medium text-blue-400 hover:text-blue-300 cursor-pointer"
            >
              Sign in to save history
            </button>
          )}
        </div>

        {user ? (
          historyLoading ? (
            <div className="rounded-lg border border-slate-800/80 bg-[#0B1324] p-8 text-center text-sm text-slate-400">
              Loading scan history…
            </div>
          ) : history.length === 0 ? (
            <div className="rounded-lg border border-slate-800/80 bg-[#0B1324] p-8 text-center text-sm text-slate-400">
              No saved message scans yet. Paste a message above to start checking.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-800/80 bg-[#0B1324]">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-slate-800 text-xs font-medium text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Channel</th>
                    <th className="px-4 py-3">Classification</th>
                    <th className="px-4 py-3">Risk</th>
                    <th className="px-4 py-3 text-right">Score</th>
                    <th className="px-4 py-3">Checked</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {history.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-900/50 transition-colors">
                      <td className="px-4 py-3 text-xs text-slate-300">{item.channel}</td>
                      <td className="px-4 py-3 font-medium text-slate-100">{item.scamType}</td>
                      <td className={`px-4 py-3 font-medium ${getRiskTextColor(item.riskLevel)}`}>
                        {item.riskLevel}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-300">
                        {item.riskScore}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-400 tabular-nums">
                        {item.createdAt ? new Date(item.createdAt).toLocaleString() : '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              setResult(item);
                              setIsDemoView(false);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className="text-xs font-medium text-blue-400 hover:text-blue-300 cursor-pointer"
                          >
                            View
                          </button>
                          <button
                            type="button"
                            aria-label="Delete message scan"
                            onClick={() => handleDelete(item.id)}
                            className="text-slate-500 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <div className="rounded-lg border border-slate-800/80 bg-[#0B1324] p-6 text-sm text-slate-400">
            Sign in to keep a history of scanned SMS, WhatsApp, and email alerts.
          </div>
        )}
      </section>
    </div>
  );
}
