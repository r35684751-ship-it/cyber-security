import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  History,
  Info,
  Loader2,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { authFetch, optionalAuthFetch } from '../lib/supabase.ts';
import { DEMO_LINK_EXAMPLES, DEMO_LINK_RESULT } from '../lib/demoData.ts';
import { getRiskTextColor, RiskIndicator } from '../components/RiskDisplay.tsx';
import type { AppRoute, LinkCheckResult } from '../types/index.ts';

interface LinkCheckerPageProps {
  onNavigate: (route: AppRoute) => void;
}

export function LinkCheckerPage({ onNavigate }: LinkCheckerPageProps) {
  const { user, notify } = useAuth();
  const [urlInput, setUrlInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<LinkCheckResult | null>(null);
  const [isDemoView, setIsDemoView] = useState(false);
  const [history, setHistory] = useState<LinkCheckResult[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const loadHistory = useCallback(async () => {
    if (!user) {
      setHistory([]);
      return;
    }
    setHistoryLoading(true);
    try {
      const res = await authFetch('/api/link-checks');
      if (res.ok) {
        const data = (await res.json()) as { checks: LinkCheckResult[] };
        setHistory(data.checks || []);
      }
    } catch {
      // ignore initial history load error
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

    const trimmed = urlInput.trim();
    if (!trimmed) {
      setError('Please enter a URL to inspect.');
      return;
    }

    setLoading(true);
    try {
      const res = await optionalAuthFetch('/api/analyze/link', {
        method: 'POST',
        body: JSON.stringify({ url: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not analyze URL. Please try again.');
      }
      setResult(data.result);
      if (data.result.saved) {
        notify('success', 'Link analysis complete and saved to Supabase.');
        loadHistory();
      } else if (data.result.saveError) {
        notify('error', data.result.saveError);
      } else {
        notify('info', 'Link analysis complete.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to analyze URL.';
      setError(msg);
      notify('error', msg);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id?: number) => {
    if (!id) return;
    try {
      const res = await authFetch(`/api/link-checks/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setHistory((prev) => prev.filter((item) => item.id !== id));
        notify('success', 'History entry removed.');
      }
    } catch {
      notify('error', 'Failed to remove history entry.');
    }
  };

  const openDemoSample = () => {
    setUrlInput(DEMO_LINK_RESULT.url);
    setResult(DEMO_LINK_RESULT);
    setIsDemoView(true);
    setError('');
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 border-b border-slate-800/80 pb-8 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl space-y-2">
          <p className="text-sm font-medium text-blue-400">Prevention Tool</p>
          <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            AI Scam Link Checker
          </h1>
          <p className="text-base text-slate-300 leading-relaxed">
            Paste a suspicious web address to inspect domain structure, lookalike branding, and phishing indicators. Links are never opened automatically by your browser or our server.
          </p>
        </div>
        <button
          type="button"
          onClick={openDemoSample}
          className="inline-flex min-h-[40px] items-center justify-center rounded-md border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 hover:border-blue-500/60 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          Load Demo Example
        </button>
      </div>

      {/* Scanner Form */}
      <form onSubmit={handleAnalyze} className="mt-8 space-y-4">
        <label htmlFor="url-input" className="block text-sm font-medium text-slate-200">
          Suspicious URL
        </label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              id="url-input"
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Paste URL here (for example: http://example-kyc-update.xyz/login)"
              autoComplete="off"
              spellCheck={false}
              className="h-12 w-full rounded-md border border-slate-700 bg-[#0B1324] pl-10 pr-4 font-mono text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-12 min-w-[160px] items-center justify-center gap-2 rounded-md bg-blue-600 px-6 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analyzing…
              </>
            ) : (
              'Analyze Link'
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <span>Try sample pattern:</span>
          {DEMO_LINK_EXAMPLES.map((sample) => (
            <button
              key={sample.label}
              type="button"
              onClick={() => {
                setUrlInput(sample.url);
                setError('');
              }}
              className="underline decoration-slate-600 underline-offset-4 hover:text-blue-300 cursor-pointer"
            >
              {sample.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="flex items-start gap-2.5 rounded-md border border-rose-500/40 bg-rose-950/30 p-3.5 text-sm text-rose-200">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
            <span>{error}</span>
          </div>
        )}
      </form>

      {/* Analysis Result */}
      {result && (
        <section className="mt-10 rounded-xl border border-slate-800/90 bg-[#0B1324] p-6 sm:p-8 space-y-6 animate-fade-up">
          {isDemoView && (
            <div className="flex items-center gap-2 rounded-md border border-blue-500/30 bg-blue-950/30 px-3.5 py-2 text-xs text-blue-200">
              <Info className="h-4 w-4 shrink-0 text-blue-400" />
              <span>Demo Preview Data — Click “Analyze Link” above to run a live AI inspection.</span>
            </div>
          )}

          <div className="space-y-2 border-b border-slate-800/80 pb-5">
            <p className="text-xs text-slate-400">
              Extracted Hostname <span aria-hidden="true">·</span> Inspected Passively (Not Opened)
            </p>
            <p className="break-all font-mono text-base font-medium text-white select-all">
              {result.domain}
            </p>
            <p className="break-all font-mono text-xs text-slate-400 select-all">
              {result.url}
            </p>
          </div>

          <RiskIndicator level={result.riskLevel} score={result.riskScore} />

          <div className="space-y-2">
            <h2 className="text-base font-semibold text-white">Assessment Summary</h2>
            <p className="text-sm leading-relaxed text-slate-300">{result.explanation}</p>
          </div>

          <div className="grid grid-cols-1 gap-8 border-t border-slate-800/80 pt-6 md:grid-cols-2">
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-white">Indicators Observed</h3>
              {result.indicators.length > 0 ? (
                <ul className="space-y-2.5 text-sm text-slate-300">
                  {result.indicators.map((ind, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
                      <span>{ind}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-400">
                  No major structural red flags were found in the URL string alone. Still verify the site carefully before sharing sensitive data.
                </p>
              )}
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-white">Safety Recommendations</h3>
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

          <div className="rounded-md border border-slate-800 bg-[#080F1E] p-4 text-xs leading-relaxed text-slate-400 space-y-1">
            <p>{result.threatIntelNote}</p>
            <p>
              Important: Pattern analysis and AI cannot guarantee that a website is safe. Newly registered phishing pages can appear clean. Always verify critical banking, UPI, or government actions inside official apps.
            </p>
          </div>

          {!user && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-5 text-sm">
              <span className="text-slate-400">Sign in to save your link inspection history permanently.</span>
              <button
                type="button"
                onClick={() => onNavigate('auth')}
                className="font-medium text-blue-400 hover:text-blue-300 cursor-pointer"
              >
                Sign in to save history
              </button>
            </div>
          )}
        </section>
      )}

      {/* Saved History */}
      <section className="mt-14 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-blue-400" />
            <h2 className="text-xl font-semibold text-white">Recent Link Checks</h2>
          </div>
          {!user && (
            <button
              type="button"
              onClick={() => onNavigate('auth')}
              className="text-sm font-medium text-blue-400 hover:text-blue-300 cursor-pointer"
            >
              Sign in to view history
            </button>
          )}
        </div>

        {user ? (
          historyLoading ? (
            <div className="rounded-lg border border-slate-800/80 bg-[#0B1324] p-8 text-center text-sm text-slate-400">
              Loading check history…
            </div>
          ) : history.length === 0 ? (
            <div className="rounded-lg border border-slate-800/80 bg-[#0B1324] p-8 text-center text-sm text-slate-400">
              No saved URL inspections yet. Analyze a link above to build your safety log.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-800/80 bg-[#0B1324]">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-slate-800 text-xs font-medium text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Hostname</th>
                    <th className="px-4 py-3">Risk</th>
                    <th className="px-4 py-3 text-right">Score</th>
                    <th className="px-4 py-3">Checked</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {history.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-900/50 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs text-slate-200 max-w-[260px] truncate">
                        {item.domain}
                      </td>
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
                            aria-label="Delete check"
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
            Your analyzed links are stored securely inside your personal account once you sign in.
          </div>
        )}
      </section>
    </div>
  );
}
