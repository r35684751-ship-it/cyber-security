import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Bot,
  FileWarning,
  Info,
  Link2,
  LogOut,
  MessageSquareWarning,
  Shield,
  Smartphone,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { authFetch } from '../lib/supabase.ts';
import { DEMO_DASHBOARD } from '../lib/demoData.ts';
import { getRiskTextColor } from '../components/RiskDisplay.tsx';
import type { AppRoute, DashboardSummary } from '../types/index.ts';

interface DashboardPageProps {
  onNavigate: (route: AppRoute) => void;
}

const RISK_COLORS: Record<string, string> = {
  Low: '#10B981',
  Medium: '#F59E0B',
  High: '#F43F5E',
};

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const { user, isAdmin, loading: authLoading, signOutUser } = useAuth();
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [demoMode, setDemoMode] = useState(false);

  const loadDashboard = useCallback(async () => {
    if (!user) {
      setData(null);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await authFetch('/api/dashboard');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not load dashboard.');
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      setDemoMode(false);
      loadDashboard();
    }
  }, [user, loadDashboard]);

  if (authLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-20 text-center text-sm text-slate-400">
        Loading account session…
      </div>
    );
  }

  if (!user && !demoMode) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center space-y-6">
        <Shield className="mx-auto h-12 w-12 text-blue-400" strokeWidth={1.5} />
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold text-white">Your Personal Safety Dashboard</h1>
          <p className="text-sm leading-relaxed text-slate-300">
            Sign in to track your security checks, suspicious links, cyber crime reports, quiz scores, and recent activity—or inspect a clearly labeled demo preview first.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('auth')}
            className="inline-flex min-h-[44px] items-center rounded-md bg-blue-600 px-6 py-2.5 text-sm font-medium text-white hover:bg-blue-500 cursor-pointer"
          >
            Sign In / Create Account
          </button>
          <button
            type="button"
            onClick={() => setDemoMode(true)}
            className="inline-flex min-h-[44px] items-center rounded-md border border-slate-700 px-5 py-2.5 text-sm font-medium text-slate-200 hover:border-blue-500/60 hover:text-white cursor-pointer"
          >
            Explore Demo Preview
          </button>
        </div>
      </div>
    );
  }

  const view = demoMode ? DEMO_DASHBOARD : data;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      {demoMode && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-500/35 bg-blue-950/30 px-4 py-3 text-sm text-blue-100">
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 shrink-0 text-blue-400" />
            <span>Demo Preview Mode — Showing realistic sample records. Sign in to save real checks and reports.</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('auth')}
              className="font-medium text-white underline underline-offset-4 cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setDemoMode(false)}
              className="text-xs text-slate-300 hover:text-white cursor-pointer"
            >
              Exit Preview
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-6">
        <div>
          <p className="text-sm text-blue-400 font-medium">
            {demoMode ? 'Demo Workspace' : 'Protected Workspace'}
          </p>
          <h1 className="mt-1 text-3xl font-semibold text-white">
            Welcome, {view?.profile.fullName || user?.user_metadata?.['full_name'] || user?.email || 'User'}
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            {view?.profile.email || user?.email}
            {isAdmin && (
              <>
                {' '}
                <span aria-hidden="true">·</span> Administrator
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!demoMode && isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="inline-flex min-h-[40px] items-center rounded-md border border-blue-500/50 bg-blue-950/30 px-4 text-sm font-medium text-blue-200 hover:bg-blue-900/40 cursor-pointer"
            >
              Admin Console
            </button>
          )}
          {!demoMode && (
            <>
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-slate-700 px-3.5 text-sm text-slate-200 hover:border-slate-500 cursor-pointer"
              >
                <User className="h-4 w-4" />
                Profile
              </button>
              <button
                type="button"
                onClick={async () => {
                  await signOutUser();
                  onNavigate('home');
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-slate-800 px-3.5 text-sm text-slate-300 hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/20 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading && !view ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-28 rounded-xl border border-slate-800 bg-[#0B1324] animate-pulse"
            />
          ))}
        </div>
      ) : (
        view && (
          <>
            {/* KPI Row */}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-800/80 bg-[#0B1324] p-5 space-y-2">
                <p className="text-xs text-slate-400">Total Security Checks</p>
                <p className="font-mono text-3xl font-semibold tabular-nums text-white">
                  {view.stats.totalChecks}
                </p>
                <p className="text-xs text-slate-500">
                  {view.stats.highRiskCount} high-risk flagged
                </p>
              </div>
              <div className="rounded-xl border border-slate-800/80 bg-[#0B1324] p-5 space-y-2">
                <p className="text-xs text-slate-400">Suspicious Links Checked</p>
                <p className="font-mono text-3xl font-semibold tabular-nums text-white">
                  {view.stats.linkChecksCount}
                </p>
                <p className="text-xs text-slate-500">
                  {view.stats.messageChecksCount} messages scanned
                </p>
              </div>
              <div className="rounded-xl border border-slate-800/80 bg-[#0B1324] p-5 space-y-2">
                <p className="text-xs text-slate-400">Reports Submitted</p>
                <p className="font-mono text-3xl font-semibold tabular-nums text-white">
                  {view.stats.reportsCount}
                </p>
                <p className="text-xs text-slate-500">Tracked with unique IDs</p>
              </div>
              <div className="rounded-xl border border-slate-800/80 bg-[#0B1324] p-5 space-y-2">
                <p className="text-xs text-slate-400">Security Awareness Score</p>
                <p className="font-mono text-3xl font-semibold tabular-nums text-emerald-400">
                  {view.stats.awarenessScore}%
                </p>
                <p className="text-xs text-slate-500">
                  {view.stats.quizzesCompleted} quizzes completed
                </p>
              </div>
            </div>

            {/* Quick Access Tools */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {[
                { label: 'Check Link', icon: Link2, route: 'link-checker' as AppRoute },
                { label: 'Scan Message', icon: MessageSquareWarning, route: 'message-detector' as AppRoute },
                { label: 'UPI Quiz', icon: Smartphone, route: 'upi-safety' as AppRoute },
                { label: 'AI Assistant', icon: Bot, route: 'assistant' as AppRoute },
                { label: 'Report Crime', icon: FileWarning, route: 'report' as AppRoute },
              ].map((tool) => {
                const Icon = tool.icon;
                return (
                  <button
                    key={tool.route}
                    type="button"
                    onClick={() => onNavigate(tool.route)}
                    className="flex min-h-[52px] items-center justify-between rounded-lg border border-slate-800/80 bg-[#0B1324] px-4 text-sm font-medium text-slate-200 hover:border-blue-500/60 hover:text-white transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Icon className="h-4 w-4 text-blue-400" />
                      {tool.label}
                    </span>
                    <ArrowRight className="h-4 w-4 text-slate-500" />
                  </button>
                );
              })}
            </div>

            {/* Chart + Recent Activity */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="rounded-xl border border-slate-800/80 bg-[#0B1324] p-6 lg:col-span-5 space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-white">Risk Breakdown</h2>
                  <p className="text-xs text-slate-400">Combined link and message scans by risk level</p>
                </div>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={view.riskBreakdown} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                      <XAxis dataKey="name" stroke="#94A3B8" fontSize={12} />
                      <YAxis allowDecimals={false} stroke="#94A3B8" fontSize={12} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0B1324',
                          borderColor: '#334155',
                          color: '#F8FAFC',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                        {view.riskBreakdown.map((entry) => (
                          <Cell key={entry.name} fill={RISK_COLORS[entry.name] || '#3B82F6'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800/80 bg-[#0B1324] p-6 lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-white">Recent Activities</h2>
                  {view.recentActivities.length === 0 && (
                    <button
                      type="button"
                      onClick={() => onNavigate('link-checker')}
                      className="text-xs font-medium text-blue-400 hover:text-blue-300 cursor-pointer"
                    >
                      Run first check
                    </button>
                  )}
                </div>

                {view.recentActivities.length === 0 ? (
                  <p className="py-12 text-center text-sm text-slate-400">
                    Your recent scans, quiz attempts, and reports will appear here as you use CyberRakshak.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-800/70">
                    {view.recentActivities.slice(0, 6).map((act) => (
                      <li key={act.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                        <div className="min-w-0">
                          <p className="font-medium text-slate-100">{act.action}</p>
                          <p className="truncate text-xs text-slate-400">{act.details}</p>
                        </div>
                        <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                          {new Date(act.createdAt).toLocaleDateString()}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* Recent Links & Reports Tables */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-xl border border-slate-800/80 bg-[#0B1324] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-white">Recent Link Checks</h2>
                  <button
                    type="button"
                    onClick={() => onNavigate('link-checker')}
                    className="text-xs font-medium text-blue-400 hover:text-blue-300 cursor-pointer"
                  >
                    Open Checker
                  </button>
                </div>
                {view.recentLinkChecks.length === 0 ? (
                  <p className="text-sm text-slate-400 py-6">
                    No links checked yet. Test a suspicious URL to populate your history.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-800 text-xs text-slate-400">
                        <tr>
                          <th className="py-2 pr-3">Domain</th>
                          <th className="py-2 pr-3">Risk</th>
                          <th className="py-2 text-right">Score</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {view.recentLinkChecks.slice(0, 5).map((lc, i) => (
                          <tr key={lc.id ?? i}>
                            <td className="py-2.5 pr-3 font-mono text-xs text-slate-200 max-w-[200px] truncate">
                              {lc.domain}
                            </td>
                            <td className={`py-2.5 pr-3 font-medium ${getRiskTextColor(lc.riskLevel)}`}>
                              {lc.riskLevel}
                            </td>
                            <td className="py-2.5 text-right font-mono tabular-nums text-slate-300">
                              {lc.riskScore}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-800/80 bg-[#0B1324] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-white">Submitted Reports</h2>
                  <button
                    type="button"
                    onClick={() => onNavigate('report')}
                    className="text-xs font-medium text-blue-400 hover:text-blue-300 cursor-pointer"
                  >
                    New Report
                  </button>
                </div>
                {view.recentReports.length === 0 ? (
                  <p className="text-sm text-slate-400 py-6">
                    No cyber crime reports filed under this account yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-800 text-xs text-slate-400">
                        <tr>
                          <th className="py-2 pr-3">Tracking ID</th>
                          <th className="py-2 pr-3">Category</th>
                          <th className="py-2 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {view.recentReports.slice(0, 5).map((r) => (
                          <tr key={r.id}>
                            <td className="py-2.5 pr-3 font-mono text-xs text-white">
                              {r.reportCode}
                            </td>
                            <td className="py-2.5 pr-3 text-xs text-slate-300">
                              {r.crimeCategory}
                            </td>
                            <td className="py-2.5 text-right text-xs font-medium text-blue-300">
                              {r.status}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Quiz History Table */}
            <div className="rounded-xl border border-slate-800/80 bg-[#0B1324] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-white">Quiz History</h2>
                  <p className="text-xs text-slate-400">
                    All saved attempts from Supabase (+1 mark correct, 0 wrong, no negative marking)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('upi-safety')}
                  className="text-xs font-medium text-blue-400 hover:text-blue-300 cursor-pointer"
                >
                  Take New Quiz
                </button>
              </div>
              {!view.recentQuizResults || view.recentQuizResults.length === 0 ? (
                <p className="text-sm text-slate-400 py-6">
                  No quiz attempts recorded yet. Complete any 10-question quiz to save your score here.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[600px] text-left text-sm">
                    <thead className="border-b border-slate-800 text-xs text-slate-400">
                      <tr>
                        <th className="py-2.5 pr-4">Quiz Name</th>
                        <th className="py-2.5 px-3 text-right">Questions</th>
                        <th className="py-2.5 px-3 text-right">Correct</th>
                        <th className="py-2.5 px-3 text-right">Wrong</th>
                        <th className="py-2.5 px-3 text-right">Score</th>
                        <th className="py-2.5 pl-4 text-right">Submitted</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {view.recentQuizResults.map((qz) => (
                        <tr key={qz.id}>
                          <td className="py-3 pr-4 font-medium text-slate-100">
                            {qz.quizName}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-300">
                            {qz.totalQuestions}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-400">
                            {qz.correctAnswers}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-rose-300">
                            {qz.wrongAnswers}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums">
                            {qz.canRecalculate && qz.scoreOutOf10 !== null ? (
                              <span className="font-semibold text-white">
                                {qz.scoreOutOf10} / 10
                              </span>
                            ) : (
                              <div className="space-y-0.5 text-right">
                                <p className="text-xs font-sans font-medium text-amber-300">
                                  Cannot recalculate
                                </p>
                                <p className="text-[11px] font-sans text-slate-400">
                                  Original answers not stored ({qz.totalQuestions} Qs)
                                </p>
                              </div>
                            )}
                          </td>
                          <td className="py-3 pl-4 text-right font-mono text-xs tabular-nums text-slate-400">
                            {new Date(qz.submittedAt || qz.createdAt).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )
      )}
    </div>
  );
}
