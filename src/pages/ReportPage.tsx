import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
  Phone,
  Search,
  Upload,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { authFetch, optionalAuthFetch } from '../lib/supabase.ts';
import type { CyberReport, TrackedReportSummary } from '../types/index.ts';

const CRIME_CATEGORIES = [
  'UPI / Financial Fraud',
  'Phishing / Fake Website',
  'OTP / Bank KYC Scam',
  'Social Media Hacking',
  'Online Shopping Fraud',
  'Fake Job Offer Scam',
  'Identity Theft',
  'Cyberbullying / Harassment',
  'Other Cyber Incident',
];

const MAX_FILE_SIZE = 2 * 1024 * 1024;
const ACCEPTED_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];

export function ReportPage() {
  const { user, profile, notify } = useAuth();
  const [activeTab, setActiveTab] = useState<'submit' | 'track'>('submit');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [crimeCategory, setCrimeCategory] = useState(CRIME_CATEGORIES[0]);
  const [incidentDate, setIncidentDate] = useState(new Date().toISOString().slice(0, 10));
  const [financialLoss, setFinancialLoss] = useState('');
  const [incidentDescription, setIncidentDescription] = useState('');
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [submittedReport, setSubmittedReport] = useState<{
    reportCode: string;
    crimeCategory: string;
    status: string;
  } | null>(null);

  const [trackCode, setTrackCode] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState('');
  const [tracked, setTracked] = useState<TrackedReportSummary | null>(null);

  const [myReports, setMyReports] = useState<CyberReport[]>([]);
  const [loadingReports, setLoadingReports] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName((prev) => prev || profile.fullName || '');
      setEmail((prev) => prev || profile.email || '');
      setPhone((prev) => prev || profile.phone || '');
    }
  }, [profile]);

  const loadMyReports = useCallback(async () => {
    if (!user) {
      setMyReports([]);
      return;
    }
    setLoadingReports(true);
    try {
      const res = await authFetch('/api/reports');
      if (res.ok) {
        const data = (await res.json()) as { reports: CyberReport[] };
        setMyReports(data.reports || []);
      }
    } catch {
      // ignore
    } finally {
      setLoadingReports(false);
    }
  }, [user]);

  useEffect(() => {
    loadMyReports();
  }, [loadMyReports]);

  const handleFileChange = (file: File | null) => {
    if (!file) {
      setEvidenceFile(null);
      return;
    }
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setFormError('Evidence file must be PDF, PNG, JPEG, or WebP.');
      setEvidenceFile(null);
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setFormError('Evidence file size must be 2 MB or smaller.');
      setEvidenceFile(null);
      return;
    }
    setFormError('');
    setEvidenceFile(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSubmittedReport(null);

    if (incidentDescription.trim().length < 20) {
      setFormError('Please describe the incident in at least 20 characters.');
      return;
    }

    const formData = new FormData();
    formData.append('fullName', fullName.trim());
    formData.append('email', email.trim());
    formData.append('phone', phone.trim());
    formData.append('crimeCategory', crimeCategory);
    formData.append('incidentDate', incidentDate);
    formData.append('incidentDescription', incidentDescription.trim());
    if (financialLoss.trim()) {
      formData.append('financialLoss', financialLoss.trim());
    }
    if (evidenceFile) {
      formData.append('evidence', evidenceFile);
    }

    setSubmitting(true);
    try {
      const res = await optionalAuthFetch('/api/reports', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not submit report.');
      }
      setSubmittedReport({
        reportCode: data.report.reportCode,
        crimeCategory: data.report.crimeCategory,
        status: data.report.status,
      });
      setIncidentDescription('');
      setFinancialLoss('');
      setEvidenceFile(null);
      notify('success', `Report submitted. Tracking ID: ${data.report.reportCode}`);
      loadMyReports();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to submit report.';
      setFormError(msg);
      notify('error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrack = async (e: FormEvent) => {
    e.preventDefault();
    setTrackError('');
    setTracked(null);
    const code = trackCode.trim().toUpperCase();
    if (!code) {
      setTrackError('Enter your tracking ID (example: CR-2026-A1B2C3).');
      return;
    }

    setTrackLoading(true);
    try {
      const res = await fetch(`/api/reports/track/${encodeURIComponent(code)}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Report not found.');
      }
      setTracked(data.report);
    } catch (err) {
      setTrackError(err instanceof Error ? err.message : 'Unable to track report.');
    } finally {
      setTrackLoading(false);
    }
  };

  const downloadEvidence = async (reportId: number, filename: string | null) => {
    try {
      const res = await authFetch(`/api/reports/${reportId}/evidence`);
      if (!res.ok) throw new Error('Download failed.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename || 'evidence';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      notify('error', 'Unable to download evidence file.');
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 space-y-10">
      {/* Prominent Emergency Banner */}
      <div className="rounded-xl border border-rose-500/35 bg-[#150E1B] p-5 sm:p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-rose-300">Immediate Financial Fraud Notice</p>
          <p className="text-sm text-slate-200 leading-relaxed">
            For financial cyber fraud in India, call <strong>1930</strong> immediately and report at{' '}
            <a
              href="https://cybercrime.gov.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-400 underline underline-offset-4 hover:text-blue-300"
            >
              https://cybercrime.gov.in/
            </a>
          </p>
        </div>
        <a
          href="tel:1930"
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-rose-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-rose-500 transition-colors whitespace-nowrap shrink-0"
        >
          <Phone className="h-4 w-4" />
          Call 1930
        </a>
      </div>

      {/* Header + Mode Switch */}
      <div className="flex flex-col gap-4 border-b border-slate-800/80 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-blue-400">Incident Documentation</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-white">
            Report Cyber Crime
          </h1>
          <p className="mt-2 text-sm text-slate-300">
            Log an incident to receive a unique tracking ID and keep structured records alongside your official filing.
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-slate-800 bg-[#0B1324] p-1 self-start">
          <button
            type="button"
            onClick={() => setActiveTab('submit')}
            className={`rounded-md px-4 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'submit'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Submit Report
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('track')}
            className={`rounded-md px-4 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'track'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Track Status
          </button>
        </div>
      </div>

      {activeTab === 'submit' ? (
        <div className="space-y-8">
          {submittedReport && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/20 p-6 space-y-3">
              <div className="flex items-center gap-2 text-emerald-400 font-semibold">
                <CheckCircle2 className="h-5 w-5" />
                <span>Report submitted successfully</span>
              </div>
              <p className="text-sm text-slate-200">
                Save your unique tracking ID to check review status at any time:
              </p>
              <p className="font-mono text-2xl font-semibold tracking-wide text-white select-all">
                {submittedReport.reportCode}
              </p>
              <p className="text-xs text-slate-400">
                {submittedReport.crimeCategory} <span aria-hidden="true">·</span> Status:{' '}
                {submittedReport.status}
              </p>
              <button
                type="button"
                onClick={() => {
                  setTrackCode(submittedReport.reportCode);
                  setActiveTab('track');
                }}
                className="text-sm font-medium text-blue-400 hover:text-blue-300 cursor-pointer"
              >
                Track this report now
              </button>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="rounded-xl border border-slate-800/80 bg-[#0B1324] p-6 sm:p-8 space-y-6"
          >
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <label htmlFor="rep-name" className="block text-sm font-medium text-slate-200">
                  Full Name
                </label>
                <input
                  id="rep-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="h-11 w-full rounded-md border border-slate-700 bg-[#080F1E] px-3.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="rep-email" className="block text-sm font-medium text-slate-200">
                  Email Address
                </label>
                <input
                  id="rep-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-11 w-full rounded-md border border-slate-700 bg-[#080F1E] px-3.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="rep-phone" className="block text-sm font-medium text-slate-200">
                  Phone Number
                </label>
                <input
                  id="rep-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="h-11 w-full rounded-md border border-slate-700 bg-[#080F1E] px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="rep-category" className="block text-sm font-medium text-slate-200">
                  Crime Category
                </label>
                <select
                  id="rep-category"
                  value={crimeCategory}
                  onChange={(e) => setCrimeCategory(e.target.value)}
                  className="h-11 w-full rounded-md border border-slate-700 bg-[#080F1E] px-3.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                >
                  {CRIME_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label htmlFor="rep-date" className="block text-sm font-medium text-slate-200">
                  Date of Incident
                </label>
                <input
                  id="rep-date"
                  type="date"
                  required
                  value={incidentDate}
                  onChange={(e) => setIncidentDate(e.target.value)}
                  max={new Date().toISOString().slice(0, 10)}
                  className="h-11 w-full rounded-md border border-slate-700 bg-[#080F1E] px-3.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="rep-loss" className="block text-sm font-medium text-slate-200">
                  Financial Loss in INR (optional)
                </label>
                <input
                  id="rep-loss"
                  type="number"
                  min="0"
                  step="0.01"
                  value={financialLoss}
                  onChange={(e) => setFinancialLoss(e.target.value)}
                  placeholder="0.00"
                  className="h-11 w-full rounded-md border border-slate-700 bg-[#080F1E] px-3.5 font-mono text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="rep-desc" className="block text-sm font-medium text-slate-200">
                Incident Description
              </label>
              <textarea
                id="rep-desc"
                rows={5}
                required
                value={incidentDescription}
                onChange={(e) => setIncidentDescription(e.target.value)}
                placeholder="Include timeline, sender numbers, suspicious handles, or transaction reference IDs. Do NOT include your real passwords, OTPs, or UPI PIN."
                className="w-full rounded-md border border-slate-700 bg-[#080F1E] p-3.5 text-sm leading-relaxed text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="rep-file" className="block text-sm font-medium text-slate-200">
                Evidence Attachment (optional — PDF, PNG, JPEG, or WebP, max 2 MB)
              </label>
              <div className="flex flex-wrap items-center gap-4">
                <label
                  htmlFor="rep-file"
                  className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-md border border-slate-700 bg-[#080F1E] px-4 py-2 text-sm text-slate-200 hover:border-blue-500/60"
                >
                  <Upload className="h-4 w-4 text-blue-400" />
                  <span>{evidenceFile ? 'Replace File' : 'Choose Evidence File'}</span>
                </label>
                <input
                  id="rep-file"
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                  className="sr-only"
                />
                {evidenceFile && (
                  <span className="text-xs text-slate-300 font-mono">
                    {evidenceFile.name} ({Math.round(evidenceFile.size / 1024)} KB)
                  </span>
                )}
              </div>
            </div>

            {formError && (
              <div className="flex items-start gap-2.5 rounded-md border border-rose-500/40 bg-rose-950/30 p-3.5 text-sm text-rose-200">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
                <span>{formError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-800/80 pt-5">
              <p className="text-xs text-slate-400 max-w-md">
                Reports logged in CyberRakshak help you track records internally. Always complete official police/NCRP filing at cybercrime.gov.in for financial fraud.
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-11 min-w-[170px] items-center justify-center gap-2 rounded-md bg-blue-600 px-6 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Submitting…
                  </>
                ) : (
                  'Submit Report'
                )}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="space-y-8">
          <form
            onSubmit={handleTrack}
            className="rounded-xl border border-slate-800/80 bg-[#0B1324] p-6 space-y-4"
          >
            <label htmlFor="track-code" className="block text-sm font-medium text-slate-200">
              Enter your CyberRakshak Report ID
            </label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  id="track-code"
                  type="text"
                  value={trackCode}
                  onChange={(e) => setTrackCode(e.target.value)}
                  placeholder="CR-2026-A1B2C3"
                  className="h-11 w-full rounded-md border border-slate-700 bg-[#080F1E] pl-10 pr-4 font-mono text-sm uppercase text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={trackLoading}
                className="inline-flex h-11 min-w-[140px] items-center justify-center rounded-md bg-blue-600 px-5 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
              >
                {trackLoading ? 'Checking…' : 'Check Status'}
              </button>
            </div>
            {trackError && <p className="text-sm text-rose-400">{trackError}</p>}
          </form>

          {tracked && (
            <div className="rounded-xl border border-slate-800/80 bg-[#0B1324] p-6 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-slate-800/80 pb-4">
                <div>
                  <p className="text-xs text-slate-400">Tracking ID</p>
                  <p className="font-mono text-xl font-semibold text-white">{tracked.reportCode}</p>
                </div>
                <p className="text-sm font-semibold text-emerald-400">{tracked.status}</p>
              </div>
              <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
                <div>
                  <p className="text-xs text-slate-400">Category</p>
                  <p className="mt-1 text-slate-200">{tracked.crimeCategory}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Incident Date</p>
                  <p className="mt-1 font-mono text-slate-200 tabular-nums">{tracked.incidentDate}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Last Updated</p>
                  <p className="mt-1 text-slate-200 tabular-nums">
                    {new Date(tracked.updatedAt).toLocaleDateString()}
                  </p>
                </div>
              </div>
              {tracked.adminNotes && (
                <div className="border-t border-slate-800/80 pt-4 text-sm">
                  <p className="text-xs text-slate-400">Reviewer Notes</p>
                  <p className="mt-1 text-slate-200">{tracked.adminNotes}</p>
                </div>
              )}
            </div>
          )}

          {user && (
            <div className="space-y-4">
              <h2 className="text-xl font-semibold text-white">Your Submitted Reports</h2>
              {loadingReports ? (
                <div className="rounded-lg border border-slate-800 bg-[#0B1324] p-6 text-sm text-slate-400">
                  Loading your reports…
                </div>
              ) : myReports.length === 0 ? (
                <div className="rounded-lg border border-slate-800 bg-[#0B1324] p-6 text-sm text-slate-400">
                  You have not submitted any reports while signed in yet.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-slate-800/80 bg-[#0B1324]">
                  <table className="w-full min-w-[680px] text-left text-sm">
                    <thead className="border-b border-slate-800 text-xs text-slate-400">
                      <tr>
                        <th className="px-4 py-3">Report ID</th>
                        <th className="px-4 py-3">Category</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Incident Date</th>
                        <th className="px-4 py-3 text-right">Evidence</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {myReports.map((rep) => (
                        <tr key={rep.id} className="hover:bg-slate-900/50">
                          <td className="px-4 py-3 font-mono text-xs text-white">{rep.reportCode}</td>
                          <td className="px-4 py-3 text-slate-200">{rep.crimeCategory}</td>
                          <td className="px-4 py-3 font-medium text-blue-300">{rep.status}</td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-400 tabular-nums">
                            {rep.incidentDate}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {rep.hasEvidence ? (
                              <button
                                type="button"
                                onClick={() => downloadEvidence(rep.id, rep.evidenceFilename)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300 cursor-pointer"
                              >
                                <Download className="h-3.5 w-3.5" />
                                Download
                              </button>
                            ) : (
                              <span className="text-xs text-slate-500">None</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
