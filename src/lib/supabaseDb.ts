import crypto from 'node:crypto';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { isInitialAdminEmail, type ProfileRow } from '../middleware/auth.ts';
import type {
  CyberReport,
  LinkCheckResult,
  MessageCheckResult,
  QuizResultRecord,
  SafetyTip,
  UserActivity,
  UserProfile,
} from '../types/index.ts';

export function generateReportCode(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `CR-${year}-${suffix}`;
}

export function mapProfile(row: ProfileRow): UserProfile {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    phone: row.phone || '',
    role: row.role,
    awarenessScore: row.awareness_score,
    quizzesCompleted: row.quizzes_completed,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapLinkCheck(row: Record<string, unknown>): LinkCheckResult {
  const profileJoin = row['profiles'] as { email?: string } | null | undefined;
  return {
    id: Number(row['id']),
    url: String(row['url'] || ''),
    domain: String(row['domain'] || ''),
    riskLevel: (row['risk_level'] as LinkCheckResult['riskLevel']) || 'Medium',
    riskScore: Number(row['risk_score'] || 0),
    indicators: Array.isArray(row['indicators']) ? (row['indicators'] as string[]) : [],
    explanation: String(row['explanation'] || ''),
    recommendations: Array.isArray(row['recommendations'])
      ? (row['recommendations'] as string[])
      : [],
    threatIntelNote: String(row['threat_intel_note'] || ''),
    aiAssisted: true,
    saved: true,
    userEmail: profileJoin?.email,
    createdAt: row['created_at'] ? String(row['created_at']) : undefined,
  };
}

export function mapMessageCheck(row: Record<string, unknown>): MessageCheckResult {
  const profileJoin = row['profiles'] as { email?: string } | null | undefined;
  return {
    id: Number(row['id']),
    channel: String(row['channel'] || 'SMS'),
    messagePreview: String(row['message_preview'] || ''),
    scamType: String(row['scam_type'] || 'Unclassified'),
    riskLevel: (row['risk_level'] as MessageCheckResult['riskLevel']) || 'Medium',
    riskScore: Number(row['risk_score'] || 0),
    suspiciousPhrases: Array.isArray(row['suspicious_phrases'])
      ? (row['suspicious_phrases'] as string[])
      : [],
    reasons: Array.isArray(row['reasons']) ? (row['reasons'] as string[]) : [],
    recommendations: Array.isArray(row['recommendations'])
      ? (row['recommendations'] as string[])
      : [],
    saved: true,
    userEmail: profileJoin?.email,
    createdAt: row['created_at'] ? String(row['created_at']) : undefined,
  };
}

export function mapReport(row: Record<string, unknown>): CyberReport {
  return {
    id: Number(row['id']),
    reportCode: String(row['report_code'] || ''),
    userId: row['user_id'] ? String(row['user_id']) : null,
    fullName: String(row['full_name'] || ''),
    email: String(row['email'] || ''),
    phone: String(row['phone'] || ''),
    crimeCategory: String(row['crime_category'] || ''),
    incidentDescription: String(row['incident_description'] || ''),
    incidentDate: String(row['incident_date'] || ''),
    financialLoss: row['financial_loss'] !== null && row['financial_loss'] !== undefined
      ? String(row['financial_loss'])
      : null,
    status: (row['status'] as CyberReport['status']) || 'Submitted',
    adminNotes: row['admin_notes'] ? String(row['admin_notes']) : '',
    evidenceFilename: row['evidence_filename'] ? String(row['evidence_filename']) : null,
    evidenceMimeType: row['evidence_mime_type'] ? String(row['evidence_mime_type']) : null,
    evidenceSize: row['evidence_size'] !== null && row['evidence_size'] !== undefined
      ? Number(row['evidence_size'])
      : null,
    hasEvidence: Boolean(row['evidence_filename']),
    createdAt: String(row['created_at'] || ''),
    updatedAt: String(row['updated_at'] || ''),
  };
}

export function mapActivity(row: Record<string, unknown>): UserActivity {
  const profileJoin = row['profiles'] as { email?: string; full_name?: string } | null | undefined;
  return {
    id: Number(row['id']),
    userId: String(row['user_id'] || ''),
    action: String(row['action'] || ''),
    category: String(row['category'] || ''),
    details: String(row['details'] || ''),
    createdAt: String(row['created_at'] || ''),
    userEmail: profileJoin?.email,
    userName: profileJoin?.full_name,
  };
}

export function mapSafetyTip(row: Record<string, unknown>): SafetyTip {
  return {
    id: Number(row['id']),
    slug: String(row['slug'] || ''),
    category: String(row['category'] || ''),
    title: String(row['title'] || ''),
    summary: String(row['summary'] || ''),
    content: String(row['content'] || ''),
    checklist: Array.isArray(row['checklist']) ? (row['checklist'] as string[]) : [],
    severity: String(row['severity'] || 'Essential'),
    published: Boolean(row['published']),
    createdAt: String(row['created_at'] || ''),
    updatedAt: String(row['updated_at'] || ''),
  };
}

export function mapQuizResult(row: Record<string, unknown>): QuizResultRecord {
  const profileJoin = row['profiles'] as { email?: string } | null | undefined;
  const rawTotal = Number(row['total_questions']);
  const totalQuestions = Number.isFinite(rawTotal) && rawTotal > 0 ? rawTotal : 0;
  const rawCorrect = Number(row['correct_answers']);
  const correctAnswers = Number.isFinite(rawCorrect) && rawCorrect >= 0 ? rawCorrect : 0;

  const snapshot = Array.isArray(row['answers_snapshot'])
    ? (row['answers_snapshot'] as Array<Record<string, unknown>>)
    : [];
  const hasOriginalAnswers = snapshot.length > 0;

  let finalCorrect = correctAnswers;
  let finalWrong =
    row['wrong_answers'] !== null && row['wrong_answers'] !== undefined
      ? Math.max(0, Number(row['wrong_answers']))
      : Math.max(0, totalQuestions - correctAnswers);
  let scoreOutOf10: number | null = null;
  let canRecalculate = false;
  let recalculationNote = String(row['recalculation_note'] || '').trim();

  if (hasOriginalAnswers && snapshot.length === 10) {
    finalCorrect = snapshot.filter((item) => {
      if (typeof item['isCorrect'] === 'boolean') return item['isCorrect'];
      return (
        Number.isInteger(Number(item['selectedIndex'])) &&
        Number(item['selectedIndex']) === Number(item['correctIndex'])
      );
    }).length;
    finalWrong = Math.max(0, 10 - finalCorrect);
    scoreOutOf10 = finalCorrect;
    canRecalculate = true;
    recalculationNote = '';
  } else if (totalQuestions === 10) {
    finalCorrect = Math.min(10, Math.max(0, correctAnswers));
    finalWrong = Math.max(0, 10 - finalCorrect);
    scoreOutOf10 = finalCorrect;
    canRecalculate = true;
  } else {
    scoreOutOf10 = null;
    canRecalculate = false;
    if (!recalculationNote) {
      recalculationNote =
        totalQuestions > 0
          ? `Cannot recalculate to /10: original per-question answers were not stored for this legacy ${totalQuestions}-question attempt.`
          : 'Cannot recalculate: original answers were not stored.';
    }
  }

  const createdAt = String(row['created_at'] || '');
  const submittedAt = row['submitted_at'] ? String(row['submitted_at']) : createdAt;

  return {
    id: Number(row['id']),
    userId: String(row['user_id'] || ''),
    userEmail: profileJoin?.email,
    quizName: String(row['quiz_name'] || 'UPI Safety Quiz'),
    score: finalCorrect,
    correctAnswers: finalCorrect,
    wrongAnswers: finalWrong,
    totalQuestions,
    scoreOutOf10,
    canRecalculate,
    recalculationNote,
    hasOriginalAnswers,
    submittedAt,
    createdAt,
  };
}

export async function ensureUserProfile(
  supabase: SupabaseClient,
  user: User,
  fullNameOverride?: string,
): Promise<ProfileRow> {
  const { data: existing, error: fetchErr } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (fetchErr) throw fetchErr;
  if (existing) {
    return existing as ProfileRow;
  }

  const email = (user.email || '').toLowerCase();
  const metaName =
    typeof user.user_metadata?.['full_name'] === 'string'
      ? user.user_metadata['full_name']
      : typeof user.user_metadata?.['name'] === 'string'
      ? user.user_metadata['name']
      : '';
  const fullName =
    fullNameOverride?.trim() ||
    metaName.trim() ||
    email.split('@')[0]?.replace(/[._-]+/g, ' ') ||
    'Protected User';

  const role = isInitialAdminEmail(email) ? 'admin' : 'user';

  const { data: created, error: insertErr } = await supabase
    .from('profiles')
    .insert({
      id: user.id,
      email,
      full_name: fullName,
      role,
      awareness_score: 45,
      quizzes_completed: 0,
    })
    .select('*')
    .single();

  if (insertErr) throw insertErr;
  return created as ProfileRow;
}

export async function logActivity(
  supabase: SupabaseClient,
  userId: string,
  action: string,
  category: string,
  details: string,
): Promise<void> {
  const { error } = await supabase.from('user_activities').insert({
    user_id: userId,
    action,
    category,
    details,
  });
  if (error) {
    console.error('Supabase activity insert warning:', error);
  }
}
