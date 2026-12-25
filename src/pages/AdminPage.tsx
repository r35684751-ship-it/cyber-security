import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Download,
  Lock,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { authFetch } from '../lib/supabase.ts';
import { getRiskTextColor } from '../components/RiskDisplay.tsx';
import type {
  AdminOverview,
  AppRoute,
  ChatMessage,
  CyberReport,
  LinkCheckResult,
  MessageCheckResult,
  QuizResultRecord,
  ReportStatus,
  SafetyTip,
  UserActivity,
  UserProfile,
} from '../types/index.ts';

interface AdminPageProps {
  onNavigate: (route: AppRoute) => void;
}

type AdminTab =
  | 'overview'
  | 'reports'
  | 'users'
  | 'links'
  | 'messages'
  | 'chats'
  | 'quizzes'
  | 'activities'
  | 'tips';

const STATUS_OPTIONS: ReportStatus[] = ['Submitted', 'Under Review', 'Escalated', 'Resolved'];

export function AdminPage({ onNavigate }: AdminPageProps) {
  const { user, isAdmin, loading: authLoading, notify } = useAuth();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(false);

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [reports, setReports] = useState<CyberReport[]>([]);
  const [linkHistory, setLinkHistory] = useState<LinkCheckResult[]>([]);
  const [messageHistory, setMessageHistory] = useState<MessageCheckResult[]>([]);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [quizResults, setQuizResults] = useState<QuizResultRecord[]>([]);
  const [activities, setActivities] = useState<UserActivity[]>([]);
  const [tips, setTips] = useState<SafetyTip[]>([]);

  // Search & Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [reportStatusFilter, setReportStatusFilter] = useState('All');
  const [riskFilter, setRiskFilter] = useState('All');
  const [notesDraft, setNotesDraft] = useState<Record<number, string>>({});

  // Safety Tip form state
  const [tipFormOpen, setTipFormOpen] = useState(false);
  const [tipCategory, setTipCategory] = useState('Phishing');
  const [tipTitle, setTipTitle] = useState('');
  const [tipSummary, setTipSummary] = useState('');
  const [tipContent, setTipContent] = useState('');
  const [tipChecklist, setTipChecklist] = useState('');
  const [tipSeverity, setTipSeverity] = useState<'Critical' | 'High' | 'Essential'>('Essential');

  const loadAll = useCallback(async () => {
    if (!user || !isAdmin) return;
    setLoading(true);
    try {
      const [ov, us, rp, lk, ms, ch, qz, ac, tp] = await Promise.all([
        authFetch('/api/admin/overview').then((r) => (r.ok ? r.json() : null)),
        authFetch('/api/admin/users').then((r) => (r.ok ? r.json() : { users: [] })),
        authFetch('/api/admin/reports').then((r) => (r.ok ? r.json() : { reports: [] })),
        authFetch('/api/admin/link-checks').then((r) => (r.ok ? r.json() : { checks: [] })),
        authFetch('/api/admin/message-checks').then((r) => (r.ok ? r.json() : { checks: [] })),
        authFetch('/api/admin/chat-history').then((r) => (r.ok ? r.json() : { messages: [] })),
        authFetch('/api/admin/quiz-results').then((r) => (r.ok ? r.json() : { results: [] })),
        authFetch('/api/admin/activities').then((r) => (r.ok ? r.json() : { activities: [] })),
        authFetch('/api/admin/safety-tips').then((r) => (r.ok ? r.json() : { tips: [] })),
      ]);
      if (ov) setOverview(ov);
      setUsers(us.users || []);
      const reportList = (rp.reports || []) as CyberReport[];
      setReports(reportList);
      setNotesDraft(
        Object.fromEntries(reportList.map((r) => [r.id, r.adminNotes || ''])),
      );
      setLinkHistory(lk.checks || []);
      setMessageHistory(ms.checks || []);
      setChatHistory(ch.messages || []);
      setQuizResults(qz.results || []);
      setActivities(ac.activities || []);
      setTips(tp.tips || []);
    } catch {
      notify('error', 'Failed to load administrator data.');
    } finally {
      setLoading(false);
    }
  }, [user, isAdmin, notify]);

  useEffect(() => {
    if (isAdmin) loadAll();
  }, [isAdmin, loadAll]);

  const q = searchQuery.trim().toLowerCase();

  const filteredReports = useMemo(
    () =>
      reports.filter((rep) => {
        const matchStatus = reportStatusFilter === 'All' || rep.status === reportStatusFilter;
        const matchQ =
          !q ||
          rep.reportCode.toLowerCase().includes(q) ||
          rep.fullName.toLowerCase().includes(q) ||
          rep.email.toLowerCase().includes(q) ||
          rep.crimeCategory.toLowerCase().includes(q) ||
          rep.incidentDescription.toLowerCase().includes(q);
        return matchStatus && matchQ;
      }),
    [reports, reportStatusFilter, q],
  );

  const filteredUsers = useMemo(
    () =>
      users.filter(
        (u) =>
          !q ||
          u.fullName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.role.toLowerCase().includes(q),
      ),
    [users, q],
  );

  const filteredLinks = useMemo(
    () =>
      linkHistory.filter((item) => {
        const matchRisk = riskFilter === 'All' || item.riskLevel === riskFilter;
        const matchQ =
          !q ||
          item.domain.toLowerCase().includes(q) ||
          item.url.toLowerCase().includes(q) ||
          (item.userEmail || '').toLowerCase().includes(q);
        return matchRisk && matchQ;
      }),
    [linkHistory, riskFilter, q],
  );

  const filteredMessages = useMemo(
    () =>
      messageHistory.filter((item) => {
        const matchRisk = riskFilter === 'All' || item.riskLevel === riskFilter;
        const matchQ =
          !q ||
          item.scamType.toLowerCase().includes(q) ||
          item.messagePreview.toLowerCase().includes(q) ||
          item.channel.toLowerCase().includes(q) ||
          (item.userEmail || '').toLowerCase().includes(q);
        return matchRisk && matchQ;
      }),
    [messageHistory, riskFilter, q],
  );

  const filteredChats = useMemo(
    () =>
      chatHistory.filter(
        (item) =>
          !q ||
          item.content.toLowerCase().includes(q) ||
          (item.userEmail || '').toLowerCase().includes(q),
      ),
    [chatHistory, q],
  );

  const filteredQuizzes = useMemo(
    () =>
      quizResults.filter(
        (item) =>
          !q ||
          item.quizName.toLowerCase().includes(q) ||
          (item.userEmail || '').toLowerCase().includes(q),
      ),
    [quizResults, q],
  );

  const filteredActivities = useMemo(
    () =>
      activities.filter(
        (act) =>
          !q ||
          act.action.toLowerCase().includes(q) ||
          act.details.toLowerCase().includes(q) ||
          (act.userEmail || '').toLowerCase().includes(q),
      ),
    [activities, q],
  );

  if (authLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-20 text-center text-sm text-slate-400">
        Verifying administrator access…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center space-y-5">
        <Lock className="mx-auto h-11 w-11 text-blue-400" strokeWidth={1.5} />
        <h1 className="text-2xl font-semibold text-white">Administrator Sign In</h1>
        <p className="text-sm text-slate-400">
          Access to reports, users, link/message logs, chat history, quiz results, and safety content management requires an authorized administrator account.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('auth')}
          className="rounded-md bg-blue-600 px-6 py-2.5 text-sm font-medium text-white hover:bg-blue-500 cursor-pointer"
        >
          Sign In as Admin
        </button>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center space-y-4">
        <Lock className="mx-auto h-11 w-11 text-rose-400" strokeWidth={1.5} />
        <h1 className="text-2xl font-semibold text-white">Administrator Access Required</h1>
        <p className="text-sm text-slate-400 leading-relaxed">
          Your account ({user.email}) does not have administrator permissions. All admin actions are protected by Supabase Row Level Security and server verification.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="rounded-md border border-slate-700 px-5 py-2.5 text-sm font-medium text-slate-200 hover:border-slate-500 cursor-pointer"
        >
          Return to User Dashboard
        </button>
      </div>
    );
  }

  const updateReportStatus = async (reportId: number, status: ReportStatus, adminNotes: string) => {
    try {
      const res = await authFetch(`/api/admin/reports/${reportId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, adminNotes }),
      });
      if (!res.ok) throw new Error('Update failed.');
      setReports((prev) =>
        prev.map((r) => (r.id === reportId ? { ...r, status, adminNotes } : r)),
      );
      notify('success', `Report updated to ${status}.`);
    } catch {
      notify('error', 'Unable to update report status.');
    }
  };

  const downloadEvidence = async (reportId: number, filename: string | null) => {
    try {
      const res = await authFetch(`/api/reports/${reportId}/evidence`);
      if (!res.ok) throw new Error('Failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename || 'evidence';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      notify('error', 'Could not download evidence attachment.');
    }
  };

  const createSafetyTip = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const checklist = tipChecklist
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      const res = await authFetch('/api/admin/safety-tips', {
        method: 'POST',
        body: JSON.stringify({
          category: tipCategory,
          title: tipTitle,
          summary: tipSummary,
          content: tipContent,
          checklist,
          severity: tipSeverity,
          published: true,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Could not create guide.');
      }
      setTipTitle('');
      setTipSummary('');
      setTipContent('');
      setTipChecklist('');
      setTipFormOpen(false);
      notify('success', 'Safety guide published.');
      loadAll();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save guide.');
    }
  };

  const toggleTipPublished = async (tip: SafetyTip) => {
    try {
      const res = await authFetch(`/api/admin/safety-tips/${tip.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ published: !tip.published }),
      });
      if (res.ok) {
        setTips((prev) =>
          prev.map((t) => (t.id === tip.id ? { ...t, published: !t.published } : t)),
        );
        notify('success', tip.published ? 'Guide unpublished.' : 'Guide published.');
      }
    } catch {
      notify('error', 'Could not update guide visibility.');
    }
  };

  const deleteTip = async (id: number) => {
    try {
      const res = await authFetch(`/api/admin/safety-tips/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setTips((prev) => prev.filter((t) => t.id !== id));
        notify('success', 'Guide removed.');
      }
    } catch {
      notify('error', 'Could not delete guide.');
    }
  };

  const showSearchBar = tab !== 'overview' && tab !== 'tips';

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-6">
        <div>
          <p className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-400">
            <ShieldCheck className="h-4 w-4" />
            Authorized Admin Console
          </p>
          <h1 className="mt-1 text-3xl font-semibold text-white">CyberRakshak Administration</h1>
        </div>
        <button
          type="button"
          onClick={loadAll}
          disabled={loading}
          className="rounded-md border border-slate-700 px-4 py-2 text-xs font-medium text-slate-200 hover:border-blue-500/60 cursor-pointer"
        >
          {loading ? 'Refreshing…' : 'Refresh Data'}
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800/80 pb-4">
        {(
          [
            { id: 'overview', label: 'Analytics' },
            { id: 'reports', label: `Reports (${reports.length})` },
            { id: 'users', label: `Users (${users.length})` },
            { id: 'links', label: `Links (${linkHistory.length})` },
            { id: 'messages', label: `Messages (${messageHistory.length})` },
            { id: 'chats', label: `AI Chats (${chatHistory.length})` },
            { id: 'quizzes', label: `Quizzes (${quizResults.length})` },
            { id: 'activities', label: `Activities (${activities.length})` },
            { id: 'tips', label: `Guides (${tips.length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setTab(item.id);
              setSearchQuery('');
              setRiskFilter('All');
              setReportStatusFilter('All');
            }}
            className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              tab === item.id
                ? 'bg-blue-600 text-white'
                : 'bg-[#0B1324] text-slate-300 border border-slate-800 hover:text-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Shared Search & Filters Bar */}
      {showSearchBar && (
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${tab}…`}
              className="h-10 w-full rounded-md border border-slate-700 bg-[#0B1324] pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>
          {tab === 'reports' && (
            <select
              aria-label="Filter reports by status"
              value={reportStatusFilter}
              onChange={(e) => setReportStatusFilter(e.target.value)}
              className="h-10 rounded-md border border-slate-700 bg-[#0B1324] px-3 text-sm text-white focus:border-blue-500 focus:outline-none"
            >
              <option value="All">All Statuses</option>
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          )}
          {(tab === 'links' || tab === 'messages') && (
            <select
              aria-label="Filter by risk level"
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value)}
              className="h-10 rounded-md border border-slate-700 bg-[#0B1324] px-3 text-sm text-white focus:border-blue-500 focus:outline-none"
            >
              <option value="All">All Risk Levels</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          )}
        </div>
      )}

      {/* OVERVIEW & DATABASE STATS */}
      {tab === 'overview' && overview && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {[
              { label: 'profiles (Users)', value: overview.totals.users, accent: 'text-white' },
              {
                label: 'reports (Open / Total)',
                value: `${overview.totals.openReports} / ${overview.totals.reports}`,
                accent: 'text-amber-400',
              },
              { label: 'link_checks', value: overview.totals.linkChecks, accent: 'text-white' },
              { label: 'message_checks', value: overview.totals.messageChecks, accent: 'text-white' },
              { label: 'user_activities', value: overview.totals.activities, accent: 'text-white' },
              { label: 'chat_history', value: overview.totals.chatMessages, accent: 'text-white' },
              { label: 'quiz_results', value: overview.totals.quizResults, accent: 'text-emerald-400' },
              { label: 'safety_tips', value: overview.totals.safetyTips, accent: 'text-emerald-400' },
            ].map((card) => (
              <div
                key={card.label}
                className="rounded-xl border border-slate-800/80 bg-[#0B1324] p-5"
              >
                <p className="font-mono text-xs text-slate-400">{card.label}</p>
                <p className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${card.accent}`}>
                  {card.value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-800/80 bg-[#0B1324] p-6 space-y-4">
              <h2 className="text-base font-semibold text-white">7-Day Checks & Reports</h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={overview.activityTimeline}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                    <XAxis dataKey="date" stroke="#94A3B8" fontSize={12} />
                    <YAxis allowDecimals={false} stroke="#94A3B8" fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B1324',
                        borderColor: '#334155',
                        fontSize: 12,
                      }}
                    />
                    <Line type="monotone" dataKey="checks" stroke="#3B82F6" strokeWidth={2} name="URL Checks" />
                    <Line type="monotone" dataKey="reports" stroke="#10B981" strokeWidth={2} name="Reports" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800/80 bg-[#0B1324] p-6 space-y-4">
              <h2 className="text-base font-semibold text-white">Reports by Category</h2>
              {overview.reportsByCategory.length === 0 ? (
                <p className="py-16 text-center text-sm text-slate-400">
                  No reports submitted yet. Category analytics populate automatically once reports are saved in Supabase.
                </p>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={overview.reportsByCategory} margin={{ bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                      <XAxis
                        dataKey="category"
                        stroke="#94A3B8"
                        fontSize={11}
                        interval={0}
                        angle={-15}
                        textAnchor="end"
                      />
                      <YAxis allowDecimals={false} stroke="#94A3B8" fontSize={12} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0B1324',
                          borderColor: '#334155',
                          fontSize: 12,
                        }}
                      />
                      <Bar dataKey="count" fill="#2563EB" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* REPORTS */}
      {tab === 'reports' && (
        <div className="space-y-4">
          {filteredReports.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0B1324] p-10 text-center text-sm text-slate-400">
              No cyber crime reports match the current filter.
            </div>
          ) : (
            filteredReports.map((rep) => (
              <div
                key={rep.id}
                className="rounded-xl border border-slate-800/80 bg-[#0B1324] p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/70 pb-4">
                  <div>
                    <p className="font-mono text-sm font-semibold text-white">{rep.reportCode}</p>
                    <p className="mt-1 text-xs text-slate-400">
                      {rep.crimeCategory} <span aria-hidden="true">·</span> Incident {rep.incidentDate}{' '}
                      <span aria-hidden="true">·</span> {rep.fullName} ({rep.email})
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Update status for ${rep.reportCode}`}
                      value={rep.status}
                      onChange={(e) =>
                        updateReportStatus(
                          rep.id,
                          e.target.value as ReportStatus,
                          notesDraft[rep.id] ?? rep.adminNotes ?? '',
                        )
                      }
                      className="h-9 rounded-md border border-slate-700 bg-[#080F1E] px-3 text-xs text-white focus:border-blue-500 focus:outline-none"
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    {rep.hasEvidence && (
                      <button
                        type="button"
                        onClick={() => downloadEvidence(rep.id, rep.evidenceFilename)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-700 px-3 text-xs text-blue-300 hover:border-blue-500 cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Evidence
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-sm leading-relaxed text-slate-300">{rep.incidentDescription}</p>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    value={notesDraft[rep.id] ?? ''}
                    onChange={(e) =>
                      setNotesDraft((prev) => ({ ...prev, [rep.id]: e.target.value }))
                    }
                    placeholder="Add admin reviewer notes (visible to report tracker)…"
                    className="h-9 flex-1 rounded-md border border-slate-800 bg-[#080F1E] px-3 text-xs text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateReportStatus(rep.id, rep.status, notesDraft[rep.id] ?? '')
                    }
                    className="h-9 rounded-md border border-slate-700 px-3.5 text-xs font-medium text-slate-200 hover:border-blue-500 cursor-pointer shrink-0"
                  >
                    Save Note
                  </button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span>Phone: {rep.phone}</span>
                  {rep.financialLoss && (
                    <span className="font-mono text-rose-300 tabular-nums">
                      Reported Loss: ₹{rep.financialLoss}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* USERS */}
      {tab === 'users' && (
        <div className="overflow-x-auto rounded-xl border border-slate-800/80 bg-[#0B1324]">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-slate-800 text-xs text-slate-400">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3 text-right">Awareness</th>
                <th className="px-4 py-3 text-right">Quizzes</th>
                <th className="px-4 py-3">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredUsers.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-medium text-white">{u.fullName}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-300">{u.email}</td>
                  <td className="px-4 py-3 capitalize text-xs text-emerald-400">{u.role}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-200">
                    {u.awarenessScore}%
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-300">
                    {u.quizzesCompleted}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-400 tabular-nums">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* LINK HISTORY */}
      {tab === 'links' && (
        <div className="overflow-x-auto rounded-xl border border-slate-800/80 bg-[#0B1324]">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-slate-800 text-xs text-slate-400">
              <tr>
                <th className="px-4 py-3">Domain</th>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Risk</th>
                <th className="px-4 py-3 text-right">Score</th>
                <th className="px-4 py-3">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredLinks.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                    No link checks match the current filter.
                  </td>
                </tr>
              ) : (
                filteredLinks.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3 font-mono text-xs text-slate-200 max-w-[260px] truncate">
                      {item.domain}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-400">
                      {item.userEmail || '—'}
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
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* MESSAGE HISTORY */}
      {tab === 'messages' && (
        <div className="overflow-x-auto rounded-xl border border-slate-800/80 bg-[#0B1324]">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="border-b border-slate-800 text-xs text-slate-400">
              <tr>
                <th className="px-4 py-3">Channel</th>
                <th className="px-4 py-3">Scam Type</th>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Risk</th>
                <th className="px-4 py-3 text-right">Score</th>
                <th className="px-4 py-3">Checked</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredMessages.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    No message scans match the current filter.
                  </td>
                </tr>
              ) : (
                filteredMessages.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3 text-xs text-slate-300">{item.channel}</td>
                    <td className="px-4 py-3 text-white">{item.scamType}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-400">
                      {item.userEmail || '—'}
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
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* AI CHAT HISTORY */}
      {tab === 'chats' && (
        <div className="divide-y divide-slate-800/70 rounded-xl border border-slate-800/80 bg-[#0B1324]">
          {filteredChats.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-400">No AI chat messages saved yet.</p>
          ) : (
            filteredChats.map((msg) => (
              <div key={msg.id} className="px-5 py-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span className={msg.role === 'user' ? 'text-blue-400 font-medium' : 'text-emerald-400 font-medium'}>
                    {msg.role === 'user' ? 'User' : 'Assistant'} · {msg.userEmail || 'Unknown'}
                  </span>
                  <span className="font-mono tabular-nums">
                    {msg.createdAt ? new Date(msg.createdAt).toLocaleString() : '—'}
                  </span>
                </div>
                <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap line-clamp-4">
                  {msg.content}
                </p>
              </div>
            ))
          )}
        </div>
      )}

      {/* QUIZ RESULTS */}
      {tab === 'quizzes' && (
        <div className="overflow-x-auto rounded-xl border border-slate-800/80 bg-[#0B1324]">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead className="border-b border-slate-800 text-xs text-slate-400">
              <tr>
                <th className="px-4 py-3">Quiz</th>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3 text-right">Questions</th>
                <th className="px-4 py-3 text-right">Correct</th>
                <th className="px-4 py-3 text-right">Wrong</th>
                <th className="px-4 py-3 text-right">Score</th>
                <th className="px-4 py-3">Submitted</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredQuizzes.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    No quiz results recorded yet.
                  </td>
                </tr>
              ) : (
                filteredQuizzes.map((qz) => (
                  <tr key={qz.id}>
                    <td className="px-4 py-3 font-medium text-white">{qz.quizName}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-400">
                      {qz.userEmail || '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-300">
                      {qz.totalQuestions}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-400">
                      {qz.correctAnswers}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-rose-300">
                      {qz.wrongAnswers}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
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
                            Original answers not stored
                          </p>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400 tabular-nums">
                      {new Date(qz.submittedAt || qz.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* ACTIVITIES */}
      {tab === 'activities' && (
        <div className="divide-y divide-slate-800/70 rounded-xl border border-slate-800/80 bg-[#0B1324]">
          {filteredActivities.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-400">No activity recorded yet.</p>
          ) : (
            filteredActivities.map((act) => (
              <div
                key={act.id}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 text-sm"
              >
                <div>
                  <p className="font-medium text-white">{act.action}</p>
                  <p className="text-xs text-slate-400">
                    {act.userEmail} <span aria-hidden="true">·</span> {act.details}
                  </p>
                </div>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {new Date(act.createdAt).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {/* SAFETY CONTENT CMS */}
      {tab === 'tips' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Manage Safety Awareness Guides</h2>
            <button
              type="button"
              onClick={() => setTipFormOpen((v) => !v)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-500 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              {tipFormOpen ? 'Close Form' : 'New Guide'}
            </button>
          </div>

          {tipFormOpen && (
            <form
              onSubmit={createSafetyTip}
              className="rounded-xl border border-slate-800 bg-[#0B1324] p-6 space-y-4"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={tipCategory}
                  onChange={(e) => setTipCategory(e.target.value)}
                  placeholder="Category (e.g., Phishing)"
                  className="h-10 rounded-md border border-slate-700 bg-[#080F1E] px-3 text-sm text-white"
                />
                <select
                  value={tipSeverity}
                  onChange={(e) =>
                    setTipSeverity(e.target.value as 'Critical' | 'High' | 'Essential')
                  }
                  className="h-10 rounded-md border border-slate-700 bg-[#080F1E] px-3 text-sm text-white"
                >
                  <option value="Essential">Essential</option>
                  <option value="High">High</option>
                  <option value="Critical">Critical</option>
                </select>
              </div>
              <input
                type="text"
                required
                value={tipTitle}
                onChange={(e) => setTipTitle(e.target.value)}
                placeholder="Guide title"
                className="h-10 w-full rounded-md border border-slate-700 bg-[#080F1E] px-3 text-sm text-white"
              />
              <input
                type="text"
                required
                value={tipSummary}
                onChange={(e) => setTipSummary(e.target.value)}
                placeholder="Short summary"
                className="h-10 w-full rounded-md border border-slate-700 bg-[#080F1E] px-3 text-sm text-white"
              />
              <textarea
                rows={3}
                required
                value={tipContent}
                onChange={(e) => setTipContent(e.target.value)}
                placeholder="Full guide content"
                className="w-full rounded-md border border-slate-700 bg-[#080F1E] p-3 text-sm text-white"
              />
              <textarea
                rows={3}
                value={tipChecklist}
                onChange={(e) => setTipChecklist(e.target.value)}
                placeholder="Checklist items (one per line)"
                className="w-full rounded-md border border-slate-700 bg-[#080F1E] p-3 text-sm text-white"
              />
              <button
                type="submit"
                className="rounded-md bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-500 cursor-pointer"
              >
                Publish Guide
              </button>
            </form>
          )}

          <div className="divide-y divide-slate-800/80 rounded-xl border border-slate-800/80 bg-[#0B1324]">
            {tips.map((tip) => (
              <div key={tip.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="space-y-1 max-w-2xl">
                  <p className="text-xs text-slate-400">
                    {tip.category} <span aria-hidden="true">·</span> {tip.severity}{' '}
                    <span aria-hidden="true">·</span> {tip.published ? 'Published' : 'Draft'}
                  </p>
                  <p className="font-medium text-white">{tip.title}</p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => toggleTipPublished(tip)}
                    className="rounded-md border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:border-blue-500 cursor-pointer"
                  >
                    {tip.published ? 'Unpublish' : 'Publish'}
                  </button>
                  <button
                    type="button"
                    aria-label="Delete guide"
                    onClick={() => deleteTip(tip.id)}
                    className="text-slate-500 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
