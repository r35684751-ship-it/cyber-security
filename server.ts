import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'node:path';
import multer from 'multer';
import { z } from 'zod';
import {
  formatSupabaseError,
  getOptionalServiceSupabaseClient,
  supabasePublic,
} from './src/lib/supabase-server.ts';
import {
  ensureUserProfile,
  generateReportCode,
  logActivity,
  mapActivity,
  mapLinkCheck,
  mapMessageCheck,
  mapProfile,
  mapQuizResult,
  mapReport,
  mapSafetyTip,
} from './src/lib/supabaseDb.ts';
import {
  optionalAuth,
  requireAdmin,
  requireAuth,
  type AuthRequest,
} from './src/middleware/auth.ts';
import {
  checkGoogleSafeBrowsing,
  inspectUrlPatterns,
  validateAndNormalizeUrl,
} from './src/lib/urlAnalyzer.ts';
import {
  analyzeMessageWithGemini,
  analyzeUrlWithGemini,
  generateCyberQuizWithGemini,
  runCyberAssistantChat,
} from './src/lib/gemini.ts';

export const app = express();
const PORT = Number(process.env['PORT'] || 3000);
const isProduction = process.env['NODE_ENV'] === 'production';

app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// Security response headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Lightweight in-memory sliding window rate limiter
const rateBuckets = new Map<string, number[]>();
function createRateLimiter(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = `${req.path}:${req.ip || 'unknown'}`;
    const now = Date.now();
    const hits = (rateBuckets.get(key) || []).filter((t) => now - t < windowMs);
    if (hits.length >= maxRequests) {
      res.status(429).json({
        error: 'Too many requests in a short time. Please wait a moment and try again.',
      });
      return;
    }
    hits.push(now);
    rateBuckets.set(key, hits);
    next();
  };
}

const aiRateLimit = createRateLimiter(20, 60_000);
const reportRateLimit = createRateLimiter(10, 60_000);

// Strict file upload rules for evidence attachments (max 2MB, images & PDF only)
const ALLOWED_MIME_TYPES = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/webp']);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new Error('Only PDF, PNG, JPEG, or WebP evidence files up to 2 MB are allowed.'));
      return;
    }
    cb(null, true);
  },
});

function verifyMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 12) return false;
  if (mimeType === 'application/pdf') {
    return buffer.slice(0, 5).toString('ascii') === '%PDF-';
  }
  if (mimeType === 'image/png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.slice(0, 4).toString('ascii') === 'RIFF' &&
      buffer.slice(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'evidence_file';
}

// Validation schemas
const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(100),
  phone: z
    .string()
    .trim()
    .max(20)
    .optional()
    .default('')
    .refine((v) => !v || /^[+\d\s()-]{7,20}$/.test(v), 'Enter a valid phone number.'),
});

const urlCheckSchema = z.object({
  url: z.string().trim().min(3, 'Enter a valid URL.').max(2048),
});

const messageCheckSchema = z.object({
  channel: z.enum(['SMS', 'WhatsApp', 'Email', 'Other']).default('SMS'),
  message: z
    .string()
    .trim()
    .min(10, 'Paste at least 10 characters of message text to analyze.')
    .max(4000, 'Message is too long (maximum 4,000 characters).'),
});

const chatSchema = z.object({
  question: z.string().trim().min(2, 'Enter a cybersecurity question.').max(1500),
  saveHistory: z.boolean().optional().default(true),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(4000),
      }),
    )
    .max(12)
    .optional()
    .default([]),
});

const quizGenerateSchema = z.object({
  quizId: z.enum(['upi-safety-quiz', 'phishing-scams-quiz', 'password-cyber-quiz']).default('upi-safety-quiz'),
  excludeQuestions: z.array(z.string().max(420)).max(80).optional().default([]),
  attemptNonce: z.string().trim().min(1).max(64).optional().default('init'),
});

const quizAnswerItemSchema = z.object({
  questionId: z.string().max(120),
  topic: z.string().max(80).optional().default('Cyber Safety'),
  question: z.string().max(500),
  selectedIndex: z.number().int().min(0).max(3),
  correctIndex: z.number().int().min(0).max(3),
  isCorrect: z.boolean(),
  marks: z.number().int().min(0).max(1),
});

const quizCompleteSchema = z.object({
  quizName: z.string().trim().min(2).max(80).optional().default('UPI Safety Quiz'),
  score: z.number().int().min(0).max(100),
  totalQuestions: z.number().int().min(1).max(20),
  correctAnswers: z.number().int().min(0).max(20),
  wrongAnswers: z.number().int().min(0).max(20).optional(),
  scoreOutOf10: z.number().min(0).max(10).nullable().optional(),
  answersSnapshot: z.array(quizAnswerItemSchema).max(20).optional(),
  submittedAt: z.string().datetime().optional(),
});

const reportSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required.').max(120),
  email: z.string().trim().email('Enter a valid email address.').max(160),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d\s()-]{8,20}$/, 'Enter a valid phone number.'),
  crimeCategory: z.enum([
    'UPI / Financial Fraud',
    'Phishing / Fake Website',
    'OTP / Bank KYC Scam',
    'Social Media Hacking',
    'Online Shopping Fraud',
    'Fake Job Offer Scam',
    'Identity Theft',
    'Cyberbullying / Harassment',
    'Other Cyber Incident',
  ]),
  incidentDescription: z
    .string()
    .trim()
    .min(20, 'Please describe the incident in at least 20 characters.')
    .max(4000),
  incidentDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a valid incident date.'),
  financialLoss: z
    .string()
    .trim()
    .optional()
    .transform((v) => {
      if (!v) return null;
      const num = Number(v);
      if (Number.isNaN(num) || num < 0 || num > 1000000000) return 'INVALID';
      return Number(num.toFixed(2));
    })
    .refine((v) => v !== 'INVALID', 'Enter a valid non-negative financial loss amount.'),
});

const adminReportUpdateSchema = z.object({
  status: z.enum(['Submitted', 'Under Review', 'Escalated', 'Resolved']),
  adminNotes: z.string().trim().max(1500).optional().default(''),
});

const safetyTipSchema = z.object({
  category: z.string().trim().min(2).max(60),
  title: z.string().trim().min(4).max(160),
  summary: z.string().trim().min(10).max(400),
  content: z.string().trim().min(20).max(4000),
  checklist: z.array(z.string().trim().min(3).max(240)).max(12).default([]),
  severity: z.enum(['Critical', 'High', 'Essential']).default('Essential'),
  published: z.boolean().default(true),
});

const REPORT_SELECT_NO_EVIDENCE_DATA =
  'id, report_code, user_id, full_name, email, phone, crime_category, incident_description, incident_date, financial_loss, status, admin_notes, evidence_filename, evidence_mime_type, evidence_size, created_at, updated_at';

// ========================
// PUBLIC API ROUTES
// ========================

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', provider: 'supabase' });
});

app.get('/api/public-stats', async (_req, res) => {
  try {
    const { data, error } = await supabasePublic.rpc('get_public_stats');
    if (error) {
      return res.json({
        linkChecks: 0,
        messageChecks: 0,
        reportsSubmitted: 0,
        safetyGuides: 8,
        schemaReady: false,
      });
    }
    res.json({
      linkChecks: Number(data?.linkChecks || 0),
      messageChecks: Number(data?.messageChecks || 0),
      reportsSubmitted: Number(data?.reportsSubmitted || 0),
      safetyGuides: Number(data?.safetyGuides || 0),
      schemaReady: true,
    });
  } catch (error) {
    console.error('Public stats error:', error);
    res.json({
      linkChecks: 0,
      messageChecks: 0,
      reportsSubmitted: 0,
      safetyGuides: 0,
      schemaReady: false,
    });
  }
});

app.get('/api/safety-tips', async (_req, res) => {
  try {
    const { data, error } = await supabasePublic
      .from('safety_tips')
      .select('*')
      .eq('published', true)
      .order('id', { ascending: true });

    if (error) {
      return res.status(503).json({
        error: formatSupabaseError(error, 'Unable to load safety guides.'),
      });
    }
    res.json({ tips: (data || []).map((row) => mapSafetyTip(row)) });
  } catch (error) {
    res.status(500).json({ error: formatSupabaseError(error, 'Unable to load safety tips.') });
  }
});

// Public report status lookup (uses safe security-definer RPC returning zero PII)
app.get('/api/reports/track/:code', async (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  if (!/^CR-\d{4}-[A-F0-9]{6}$/.test(code)) {
    res.status(400).json({ error: 'Invalid report ID format. Example: CR-2026-A1B2C3.' });
    return;
  }

  try {
    const { data, error } = await supabasePublic.rpc('track_report_status', {
      p_report_code: code,
    });

    if (error) {
      res.status(503).json({ error: formatSupabaseError(error, 'Unable to track report status.') });
      return;
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      res.status(404).json({ error: 'No report found with that tracking ID.' });
      return;
    }

    res.json({
      report: {
        reportCode: row.report_code,
        crimeCategory: row.crime_category,
        status: row.status,
        incidentDate: row.incident_date,
        adminNotes: row.admin_notes || '',
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      },
    });
  } catch (error) {
    console.error('Report tracking error:', error);
    res.status(500).json({ error: 'Unable to look up report status.' });
  }
});

// ========================
// PROFILE & DASHBOARD ROUTES
// ========================

app.post('/api/profile/sync', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profileRow = await ensureUserProfile(
      req.supabase!,
      req.user!,
      typeof req.body?.fullName === 'string' ? req.body.fullName : undefined,
    );

    if (req.body?.event === 'login') {
      await logActivity(
        req.supabase!,
        req.user!.id,
        'Signed in',
        'auth',
        'Authenticated via Supabase Auth.',
      );
    } else if (req.body?.event === 'signup') {
      await logActivity(
        req.supabase!,
        req.user!.id,
        'Registered account',
        'auth',
        'Created CyberRakshak account via Supabase Auth.',
      );
    }

    res.json({ profile: mapProfile(profileRow) });
  } catch (error) {
    console.error('Profile sync error:', error);
    res.status(500).json({ error: formatSupabaseError(error, 'Profile sync failed.') });
  }
});

app.get('/api/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profileRow = await ensureUserProfile(req.supabase!, req.user!);
    res.json({ profile: mapProfile(profileRow) });
  } catch (error) {
    res.status(500).json({ error: formatSupabaseError(error, 'Unable to load profile.') });
  }
});

app.patch('/api/profile', requireAuth, async (req: AuthRequest, res) => {
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile data.' });
    return;
  }

  try {
    await ensureUserProfile(req.supabase!, req.user!);
    const { data, error } = await req.supabase!
      .from('profiles')
      .update({
        full_name: parsed.data.fullName,
        phone: parsed.data.phone || '',
      })
      .eq('id', req.user!.id)
      .select('*')
      .single();

    if (error) throw error;

    await logActivity(
      req.supabase!,
      req.user!.id,
      'Updated profile details',
      'profile',
      'Saved contact information changes.',
    );

    res.json({ profile: mapProfile(data) });
  } catch (error) {
    res.status(500).json({ error: formatSupabaseError(error, 'Failed to update profile.') });
  }
});

app.get('/api/dashboard', requireAuth, async (req: AuthRequest, res) => {
  try {
    const sb = req.supabase!;
    const uid = req.user!.id;
    const profileRow = await ensureUserProfile(sb, req.user!);

    const [linksRes, msgsRes, repsRes, actsRes, quizRes, quizCountRes, linksCountRes, msgsCountRes, repsCountRes, hiLinksRes, hiMsgsRes] =
      await Promise.all([
        sb
          .from('link_checks')
          .select('*')
          .eq('user_id', uid)
          .order('created_at', { ascending: false })
          .limit(8),
        sb
          .from('message_checks')
          .select('*')
          .eq('user_id', uid)
          .order('created_at', { ascending: false })
          .limit(8),
        sb
          .from('reports')
          .select(REPORT_SELECT_NO_EVIDENCE_DATA)
          .eq('user_id', uid)
          .order('created_at', { ascending: false })
          .limit(10),
        sb
          .from('user_activities')
          .select('*')
          .eq('user_id', uid)
          .order('created_at', { ascending: false })
          .limit(12),
        sb
          .from('quiz_results')
          .select('*')
          .eq('user_id', uid)
          .order('created_at', { ascending: false })
          .limit(50),
        sb.from('quiz_results').select('id', { count: 'exact', head: true }).eq('user_id', uid),
        sb.from('link_checks').select('id', { count: 'exact', head: true }).eq('user_id', uid),
        sb.from('message_checks').select('id', { count: 'exact', head: true }).eq('user_id', uid),
        sb.from('reports').select('id', { count: 'exact', head: true }).eq('user_id', uid),
        sb
          .from('link_checks')
          .select('risk_level')
          .eq('user_id', uid)
          .limit(500),
        sb
          .from('message_checks')
          .select('risk_level')
          .eq('user_id', uid)
          .limit(500),
      ]);

    const riskTotals: Record<string, number> = { Low: 0, Medium: 0, High: 0 };
    for (const row of [...(hiLinksRes.data || []), ...(hiMsgsRes.data || [])]) {
      const lvl = String(row.risk_level || '');
      if (lvl in riskTotals) riskTotals[lvl] += 1;
    }

    const linkChecksCount = Number(linksCountRes.count || 0);
    const messageChecksCount = Number(msgsCountRes.count || 0);
    const quizzesCount = Math.max(
      Number(profileRow.quizzes_completed || 0),
      Number(quizCountRes.count || 0),
    );

    res.json({
      profile: mapProfile(profileRow),
      stats: {
        totalChecks: linkChecksCount + messageChecksCount,
        linkChecksCount,
        messageChecksCount,
        highRiskCount: riskTotals.High,
        reportsCount: Number(repsCountRes.count || 0),
        awarenessScore: profileRow.awareness_score,
        quizzesCompleted: quizzesCount,
      },
      riskBreakdown: [
        { name: 'Low', count: riskTotals.Low },
        { name: 'Medium', count: riskTotals.Medium },
        { name: 'High', count: riskTotals.High },
      ],
      recentActivities: (actsRes.data || []).map((r) => mapActivity(r)),
      recentLinkChecks: (linksRes.data || []).map((r) => mapLinkCheck(r)),
      recentMessageChecks: (msgsRes.data || []).map((r) => mapMessageCheck(r)),
      recentReports: (repsRes.data || []).map((r) => mapReport(r)),
      recentQuizResults: (quizRes.data || []).map((r) => mapQuizResult(r)),
    });
  } catch (error) {
    console.error('Dashboard load error:', error);
    res.status(500).json({ error: formatSupabaseError(error, 'Failed to load dashboard.') });
  }
});

// ========================
// QUIZ GENERATION & RESULTS
// ========================

app.post('/api/quiz/generate', aiRateLimit, async (req: Request, res: Response) => {
  const parsed = quizGenerateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid quiz generation request.' });
    return;
  }

  try {
    const generated = await generateCyberQuizWithGemini({
      quizId: parsed.data.quizId,
      excludeQuestions: parsed.data.excludeQuestions,
      attemptNonce: parsed.data.attemptNonce,
    });
    res.json(generated);
  } catch (error) {
    console.error('Quiz generation failed:', error);
    res.status(502).json({
      error:
        error instanceof Error
          ? error.message
          : 'Unable to generate fresh quiz questions right now. Please try again.',
    });
  }
});

app.post('/api/quiz/complete', requireAuth, async (req: AuthRequest, res) => {
  const parsed = quizCompleteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid quiz score payload.' });
    return;
  }

  try {
    const sb = req.supabase!;
    const profileRow = await ensureUserProfile(sb, req.user!);

    const totalQuestions = parsed.data.totalQuestions;
    const snapshot = parsed.data.answersSnapshot;
    const hasSnapshot = Array.isArray(snapshot) && snapshot.length === totalQuestions;

    const correctAnswers = hasSnapshot
      ? snapshot.filter((a) => a.selectedIndex === a.correctIndex).length
      : Math.min(totalQuestions, Math.max(0, parsed.data.correctAnswers));
    const wrongAnswers = Math.max(0, totalQuestions - correctAnswers);
    const scoreOutOf10 = totalQuestions === 10 ? correctAnswers : null;
    const recalculationNote =
      scoreOutOf10 === null
        ? `Cannot recalculate to /10: original per-question answers were not stored for this legacy ${totalQuestions}-question attempt.`
        : '';
    const submittedAt = parsed.data.submittedAt || new Date().toISOString();

    const baseInsert = {
      user_id: req.user!.id,
      quiz_name: parsed.data.quizName,
      score: correctAnswers,
      correct_answers: correctAnswers,
      total_questions: totalQuestions,
    };

    let quizRow: Record<string, unknown> | null = null;
    const fullInsertRes = await sb
      .from('quiz_results')
      .insert({
        ...baseInsert,
        wrong_answers: wrongAnswers,
        score_out_of_10: scoreOutOf10,
        answers_snapshot: hasSnapshot
          ? snapshot.map((a) => ({
              ...a,
              isCorrect: a.selectedIndex === a.correctIndex,
              marks: a.selectedIndex === a.correctIndex ? 1 : 0,
            }))
          : null,
        recalculation_note: recalculationNote,
        submitted_at: submittedAt,
      })
      .select('*')
      .single();

    if (fullInsertRes.error) {
      const code = String((fullInsertRes.error as { code?: string }).code || '');
      const msg = String(fullInsertRes.error.message || '');
      const isMissingNewColumn =
        code === 'PGRST204' ||
        code === '42703' ||
        /wrong_answers|score_out_of_10|answers_snapshot|recalculation_note|submitted_at/i.test(msg);

      if (!isMissingNewColumn) throw fullInsertRes.error;

      // Retry without optional snapshot/recalculation_note columns if only earlier migration was run
      const midRes = await sb
        .from('quiz_results')
        .insert({
          ...baseInsert,
          wrong_answers: wrongAnswers,
          score_out_of_10: scoreOutOf10,
          submitted_at: submittedAt,
        })
        .select('*')
        .single();

      if (midRes.error) {
        const midCode = String((midRes.error as { code?: string }).code || '');
        const midMsg = String(midRes.error.message || '');
        const stillMissing =
          midCode === 'PGRST204' ||
          midCode === '42703' ||
          /wrong_answers|score_out_of_10|submitted_at/i.test(midMsg);
        if (!stillMissing) throw midRes.error;

        const fallbackRes = await sb
          .from('quiz_results')
          .insert(baseInsert)
          .select('*')
          .single();
        if (fallbackRes.error) throw fallbackRes.error;
        quizRow = fallbackRes.data as Record<string, unknown>;
      } else {
        quizRow = midRes.data as Record<string, unknown>;
      }
    } else {
      quizRow = fullInsertRes.data as Record<string, unknown>;
    }

    const awarenessPct = Math.round((correctAnswers / totalQuestions) * 100);
    const nextScore = Math.min(
      100,
      Math.max(
        profileRow.awareness_score,
        Math.round(profileRow.awareness_score * 0.4 + awarenessPct * 0.6),
      ),
    );

    const { data: updatedProfile, error: profErr } = await sb
      .from('profiles')
      .update({
        quizzes_completed: profileRow.quizzes_completed + 1,
        awareness_score: nextScore,
      })
      .eq('id', req.user!.id)
      .select('*')
      .single();

    if (profErr) throw profErr;

    await logActivity(
      sb,
      req.user!.id,
      `Completed ${parsed.data.quizName}`,
      'quiz',
      scoreOutOf10 !== null
        ? `Scored ${scoreOutOf10}/10 (${correctAnswers} correct, ${wrongAnswers} wrong).`
        : `Completed ${totalQuestions}-question quiz (${correctAnswers} correct, ${wrongAnswers} wrong).`,
    );

    res.json({
      profile: mapProfile(updatedProfile),
      quizResult: mapQuizResult({
        ...quizRow,
        wrong_answers: quizRow['wrong_answers'] ?? wrongAnswers,
        score_out_of_10: quizRow['score_out_of_10'] !== undefined ? quizRow['score_out_of_10'] : scoreOutOf10,
        answers_snapshot: quizRow['answers_snapshot'] ?? (hasSnapshot ? snapshot : null),
        recalculation_note: quizRow['recalculation_note'] ?? recalculationNote,
        submitted_at: quizRow['submitted_at'] ?? submittedAt,
      }),
    });
  } catch (error) {
    console.error('Quiz save failed:', error);
    res.status(500).json({ error: formatSupabaseError(error, 'Unable to save quiz progress.') });
  }
});

// ========================
// AI SCAM LINK CHECKER (Passive inspection only — never opens the URL)
// ========================

app.post('/api/analyze/link', aiRateLimit, optionalAuth, async (req: AuthRequest, res) => {
  const parsedBody = urlCheckSchema.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({ error: parsedBody.error.issues[0]?.message || 'Enter a valid URL.' });
    return;
  }

  const normalized = validateAndNormalizeUrl(parsedBody.data.url);
  if (!normalized.ok) {
    res.status(400).json({ error: normalized.error });
    return;
  }

  const heuristic = inspectUrlPatterns(normalized.parsed);
  const safeBrowsing = await checkGoogleSafeBrowsing(heuristic.normalizedUrl);

  let riskScore = safeBrowsing.flagged ? Math.max(heuristic.score, 92) : heuristic.score;
  let riskLevel: 'Low' | 'Medium' | 'High' =
    riskScore >= 60 ? 'High' : riskScore >= 30 ? 'Medium' : 'Low';
  let explanation = '';
  let indicators = [...heuristic.indicators];
  let recommendations = [
    'Do not enter banking credentials, UPI PINs, or OTPs on unfamiliar websites.',
    'Manually open the official app or type the known address directly in your browser.',
    'If you suspect financial fraud, call 1930 immediately or report at https://cybercrime.gov.in/.',
  ];
  let aiAssisted = false;

  try {
    const aiResult = await analyzeUrlWithGemini({
      url: heuristic.normalizedUrl,
      domain: heuristic.domain,
      patternScore: riskScore,
      patternIndicators: safeBrowsing.flagged
        ? [safeBrowsing.note, ...heuristic.indicators]
        : heuristic.indicators,
      safeBrowsingVerdict: safeBrowsing.note,
    });
    aiAssisted = true;
    riskScore = safeBrowsing.flagged
      ? Math.max(aiResult.riskScore, 92)
      : Math.max(heuristic.score, aiResult.riskScore);
    riskLevel = riskScore >= 60 ? 'High' : riskScore >= 30 ? 'Medium' : aiResult.riskLevel;
    explanation = aiResult.explanation;
    indicators = Array.from(new Set([...indicators, ...aiResult.additionalIndicators])).slice(0, 8);
    if (aiResult.recommendations.length > 0) {
      recommendations = aiResult.recommendations;
    }
  } catch (error) {
    console.error('Gemini URL analysis failed:', error);
    res.status(502).json({
      error:
        error instanceof Error
          ? error.message
          : 'AI link analysis is temporarily unavailable. Please try again.',
    });
    return;
  }

  if (safeBrowsing.flagged) {
    indicators.unshift(safeBrowsing.note);
  }

  let savedId: number | undefined;
  let saved = false;
  let createdAt: string | undefined;
  let saveError: string | undefined;

  if (req.user && req.supabase) {
    try {
      await ensureUserProfile(req.supabase, req.user);
      const { data: inserted, error: insertErr } = await req.supabase
        .from('link_checks')
        .insert({
          user_id: req.user.id,
          url: heuristic.normalizedUrl,
          domain: heuristic.domain,
          risk_level: riskLevel,
          risk_score: riskScore,
          indicators,
          explanation,
          recommendations,
          threat_intel_note: safeBrowsing.note,
        })
        .select('*')
        .single();

      if (insertErr) throw insertErr;
      savedId = Number(inserted.id);
      saved = true;
      createdAt = String(inserted.created_at);

      await logActivity(
        req.supabase,
        req.user.id,
        `Checked suspicious link (${riskLevel} risk)`,
        'link_check',
        heuristic.domain,
      );
    } catch (error) {
      saveError = formatSupabaseError(error, 'Could not save link check.');
      console.error('Failed saving link check to Supabase:', error);
    }
  }

  res.json({
    result: {
      id: savedId,
      url: heuristic.normalizedUrl,
      domain: heuristic.domain,
      riskLevel,
      riskScore,
      indicators,
      explanation,
      recommendations,
      threatIntelNote: safeBrowsing.note,
      aiAssisted,
      saved,
      saveError,
      createdAt: createdAt || new Date().toISOString(),
    },
  });
});

app.get('/api/link-checks', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { data, error } = await req.supabase!
      .from('link_checks')
      .select('*')
      .eq('user_id', req.user!.id)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) throw error;
    res.json({ checks: (data || []).map((r) => mapLinkCheck(r)) });
  } catch (error) {
    res.status(500).json({ error: formatSupabaseError(error, 'Unable to load link check history.') });
  }
});

app.delete('/api/link-checks/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid link check ID.' });
    return;
  }
  try {
    const { error } = await req.supabase!
      .from('link_checks')
      .delete()
      .eq('id', id)
      .eq('user_id', req.user!.id);
    if (error) throw error;
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: formatSupabaseError(error, 'Unable to delete link check.') });
  }
});

// ========================
// AI FAKE MESSAGE DETECTOR
// ========================

app.post('/api/analyze/message', aiRateLimit, optionalAuth, async (req: AuthRequest, res) => {
  const parsed = messageCheckSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Enter a message to analyze.' });
    return;
  }

  let analysis;
  try {
    analysis = await analyzeMessageWithGemini({
      channel: parsed.data.channel,
      message: parsed.data.message,
    });
  } catch (error) {
    console.error('Gemini message analysis failed:', error);
    res.status(502).json({
      error:
        error instanceof Error
          ? error.message
          : 'AI message detector is temporarily unavailable. Please try again.',
    });
    return;
  }

  const messagePreview =
    parsed.data.message.length > 220
      ? `${parsed.data.message.slice(0, 220)}…`
      : parsed.data.message;

  let savedId: number | undefined;
  let saved = false;
  let createdAt: string | undefined;
  let saveError: string | undefined;

  if (req.user && req.supabase) {
    try {
      await ensureUserProfile(req.supabase, req.user);
      const { data: inserted, error: insertErr } = await req.supabase
        .from('message_checks')
        .insert({
          user_id: req.user.id,
          channel: parsed.data.channel,
          message_preview: messagePreview,
          scam_type: analysis.scamType,
          risk_level: analysis.riskLevel,
          risk_score: analysis.riskScore,
          suspicious_phrases: analysis.suspiciousPhrases,
          reasons: analysis.reasons,
          recommendations: analysis.recommendations,
        })
        .select('*')
        .single();

      if (insertErr) throw insertErr;
      savedId = Number(inserted.id);
      saved = true;
      createdAt = String(inserted.created_at);

      await logActivity(
        req.supabase,
        req.user.id,
        `Scanned ${parsed.data.channel} message (${analysis.riskLevel} risk)`,
        'message_check',
        analysis.scamType,
      );
    } catch (error) {
      saveError = formatSupabaseError(error, 'Could not save message check.');
      console.error('Failed saving message check to Supabase:', error);
    }
  }

  res.json({
    result: {
      id: savedId,
      channel: parsed.data.channel,
      messagePreview,
      ...analysis,
      saved,
      saveError,
      createdAt: createdAt || new Date().toISOString(),
    },
  });
});

app.get('/api/message-checks', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { data, error } = await req.supabase!
      .from('message_checks')
      .select('*')
      .eq('user_id', req.user!.id)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) throw error;
    res.json({ checks: (data || []).map((r) => mapMessageCheck(r)) });
  } catch (error) {
    res.status(500).json({ error: formatSupabaseError(error, 'Unable to load message check history.') });
  }
});

app.delete('/api/message-checks/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid message check ID.' });
    return;
  }
  try {
    const { error } = await req.supabase!
      .from('message_checks')
      .delete()
      .eq('id', id)
      .eq('user_id', req.user!.id);
    if (error) throw error;
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: formatSupabaseError(error, 'Unable to delete message check.') });
  }
});

// ========================
// AI CYBER ASSISTANT CHAT (table: chat_history)
// ========================

app.get('/api/chat/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { data, error } = await req.supabase!
      .from('chat_history')
      .select('*')
      .eq('user_id', req.user!.id)
      .order('created_at', { ascending: true })
      .limit(60);

    if (error) throw error;
    res.json({
      messages: (data || []).map((r) => ({
        id: Number(r.id),
        role: r.role as 'user' | 'assistant',
        content: String(r.content),
        createdAt: String(r.created_at),
      })),
    });
  } catch (error) {
    res.status(500).json({ error: formatSupabaseError(error, 'Unable to load chat history.') });
  }
});

app.delete('/api/chat/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { error } = await req.supabase!
      .from('chat_history')
      .delete()
      .eq('user_id', req.user!.id);
    if (error) throw error;
    res.json({ cleared: true });
  } catch (error) {
    res.status(500).json({ error: formatSupabaseError(error, 'Unable to clear chat history.') });
  }
});

app.post('/api/chat', aiRateLimit, optionalAuth, async (req: AuthRequest, res) => {
  const parsed = chatSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Enter a question.' });
    return;
  }

  let effectiveHistory = parsed.data.history;

  if (req.user && req.supabase && parsed.data.saveHistory) {
    try {
      const { data: savedRows } = await req.supabase
        .from('chat_history')
        .select('role, content')
        .eq('user_id', req.user.id)
        .order('created_at', { ascending: false })
        .limit(8);
      if (savedRows && savedRows.length > 0) {
        effectiveHistory = savedRows.reverse().map((r) => ({
          role: r.role === 'assistant' ? 'assistant' : 'user',
          content: String(r.content),
        }));
      }
    } catch (error) {
      console.error('Chat history load warning:', error);
    }
  }

  let answer: string;
  try {
    answer = await runCyberAssistantChat({
      history: effectiveHistory,
      question: parsed.data.question,
    });
  } catch (error) {
    console.error('Gemini chat failed:', error);
    res.status(502).json({
      error:
        error instanceof Error
          ? error.message
          : 'AI Cyber Assistant is temporarily unavailable. Please try again.',
    });
    return;
  }

  let saved = false;
  if (req.user && req.supabase && parsed.data.saveHistory) {
    try {
      await ensureUserProfile(req.supabase, req.user);
      const { error: insertErr } = await req.supabase.from('chat_history').insert([
        { user_id: req.user.id, role: 'user', content: parsed.data.question },
        { user_id: req.user.id, role: 'assistant', content: answer },
      ]);
      if (insertErr) throw insertErr;
      saved = true;

      await logActivity(
        req.supabase,
        req.user.id,
        'Asked AI Cyber Assistant',
        'chat',
        parsed.data.question.slice(0, 80),
      );
    } catch (error) {
      console.error('Chat persistence warning:', error);
    }
  }

  res.json({ answer, saved });
});

// ========================
// CYBER CRIME REPORTS
// ========================

app.post(
  '/api/reports',
  reportRateLimit,
  optionalAuth,
  (req: Request, res: Response, next: NextFunction) => {
    upload.single('evidence')(req, res, (err: unknown) => {
      if (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Invalid file upload. Max size 2 MB (PDF/PNG/JPEG/WebP).';
        res.status(400).json({ error: message });
        return;
      }
      next();
    });
  },
  async (req: AuthRequest, res: Response) => {
    const parsed = reportSchema.safeParse({
      fullName: req.body?.fullName,
      email: req.body?.email,
      phone: req.body?.phone,
      crimeCategory: req.body?.crimeCategory,
      incidentDescription: req.body?.incidentDescription,
      incidentDate: req.body?.incidentDate,
      financialLoss: req.body?.financialLoss,
    });

    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please check form fields.' });
      return;
    }

    let evidenceFilename: string | null = null;
    let evidenceMimeType: string | null = null;
    let evidenceSize: number | null = null;
    let evidenceData: string | null = null;

    if (req.file) {
      if (!verifyMagicBytes(req.file.buffer, req.file.mimetype)) {
        res.status(400).json({
          error: 'The attached file content does not match a valid PDF, PNG, JPEG, or WebP file.',
        });
        return;
      }
      evidenceFilename = sanitizeFilename(req.file.originalname);
      evidenceMimeType = req.file.mimetype;
      evidenceSize = req.file.size;
      evidenceData = req.file.buffer.toString('base64');
    }

    const sb = req.supabase || supabasePublic;
    const reportCode = generateReportCode();

    try {
      if (req.user && req.supabase) {
        await ensureUserProfile(req.supabase, req.user);
      }

      const payload = {
        report_code: reportCode,
        user_id: req.user?.id ?? null,
        full_name: parsed.data.fullName,
        email: parsed.data.email,
        phone: parsed.data.phone,
        crime_category: parsed.data.crimeCategory,
        incident_description: parsed.data.incidentDescription,
        incident_date: parsed.data.incidentDate,
        financial_loss: parsed.data.financialLoss,
        status: 'Submitted',
        evidence_filename: evidenceFilename,
        evidence_mime_type: evidenceMimeType,
        evidence_size: evidenceSize,
        evidence_data: evidenceData,
      };

      const { error: insertErr } = await sb.from('reports').insert(payload);
      if (insertErr) throw insertErr;

      if (req.user && req.supabase) {
        await logActivity(
          req.supabase,
          req.user.id,
          `Submitted report ${reportCode}`,
          'report',
          parsed.data.crimeCategory,
        );
      }

      res.status(201).json({
        report: {
          reportCode,
          crimeCategory: parsed.data.crimeCategory,
          status: 'Submitted',
          incidentDate: parsed.data.incidentDate,
          hasEvidence: Boolean(evidenceFilename),
          createdAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error('Report creation failed:', error);
      res.status(500).json({ error: formatSupabaseError(error, 'Unable to save report right now.') });
    }
  },
);

app.get('/api/reports', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { data, error } = await req.supabase!
      .from('reports')
      .select(REPORT_SELECT_NO_EVIDENCE_DATA)
      .eq('user_id', req.user!.id)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json({ reports: (data || []).map((r) => mapReport(r)) });
  } catch (error) {
    res.status(500).json({ error: formatSupabaseError(error, 'Unable to load your submitted reports.') });
  }
});

app.get('/api/reports/:id/evidence', requireAuth, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid report ID.' });
    return;
  }

  try {
    const { data: row, error } = await req.supabase!
      .from('reports')
      .select('id, user_id, evidence_filename, evidence_mime_type, evidence_data')
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    if (!row || !row.evidence_data || !row.evidence_mime_type || !row.evidence_filename) {
      res.status(404).json({ error: 'Evidence file not found.' });
      return;
    }

    const buffer = Buffer.from(row.evidence_data, 'base64');
    res.setHeader('Content-Type', row.evidence_mime_type);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${sanitizeFilename(row.evidence_filename)}"`,
    );
    res.send(buffer);
  } catch (error) {
    console.error('Evidence download failed:', error);
    res.status(500).json({ error: 'Unable to download evidence attachment.' });
  }
});

// ========================
// ADMIN ROUTES (Supabase RLS + requireAdmin)
// ========================

app.get('/api/admin/overview', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const sb = getOptionalServiceSupabaseClient() || req.supabase!;
    const [
      usersCount,
      reportsCount,
      openReportsCount,
      linksCount,
      msgsCount,
      hiLinksCount,
      tipsCount,
      actsCount,
      chatsCount,
      quizCount,
      reportsCatRes,
      reportsStatusRes,
      linkRisksRes,
      recentLinksRes,
      recentRepsRes,
    ] = await Promise.all([
      sb.from('profiles').select('id', { count: 'exact', head: true }),
      sb.from('reports').select('id', { count: 'exact', head: true }),
      sb.from('reports').select('id', { count: 'exact', head: true }).neq('status', 'Resolved'),
      sb.from('link_checks').select('id', { count: 'exact', head: true }),
      sb.from('message_checks').select('id', { count: 'exact', head: true }),
      sb.from('link_checks').select('id', { count: 'exact', head: true }).eq('risk_level', 'High'),
      sb.from('safety_tips').select('id', { count: 'exact', head: true }),
      sb.from('user_activities').select('id', { count: 'exact', head: true }),
      sb.from('chat_history').select('id', { count: 'exact', head: true }),
      sb.from('quiz_results').select('id', { count: 'exact', head: true }),
      sb.from('reports').select('crime_category').limit(1000),
      sb.from('reports').select('status').limit(1000),
      sb.from('link_checks').select('risk_level').limit(1000),
      sb.from('link_checks').select('created_at').order('created_at', { ascending: false }).limit(300),
      sb.from('reports').select('created_at').order('created_at', { ascending: false }).limit(300),
    ]);

    const catMap = new Map<string, number>();
    for (const r of reportsCatRes.data || []) {
      const k = String(r.crime_category || 'Other');
      catMap.set(k, (catMap.get(k) || 0) + 1);
    }

    const statusMap = new Map<string, number>();
    for (const r of reportsStatusRes.data || []) {
      const k = String(r.status || 'Submitted');
      statusMap.set(k, (statusMap.get(k) || 0) + 1);
    }

    const riskMap = new Map<string, number>([
      ['Low', 0],
      ['Medium', 0],
      ['High', 0],
    ]);
    for (const r of linkRisksRes.data || []) {
      const k = String(r.risk_level || '');
      if (riskMap.has(k)) riskMap.set(k, (riskMap.get(k) || 0) + 1);
    }

    const dayMap = new Map<string, { checks: number; reports: number }>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      dayMap.set(d.toISOString().slice(0, 10), { checks: 0, reports: 0 });
    }
    for (const c of recentLinksRes.data || []) {
      const key = String(c.created_at).slice(0, 10);
      const bucket = dayMap.get(key);
      if (bucket) bucket.checks += 1;
    }
    for (const r of recentRepsRes.data || []) {
      const key = String(r.created_at).slice(0, 10);
      const bucket = dayMap.get(key);
      if (bucket) bucket.reports += 1;
    }

    res.json({
      totals: {
        users: Number(usersCount.count || 0),
        reports: Number(reportsCount.count || 0),
        openReports: Number(openReportsCount.count || 0),
        linkChecks: Number(linksCount.count || 0),
        messageChecks: Number(msgsCount.count || 0),
        highRiskLinks: Number(hiLinksCount.count || 0),
        safetyTips: Number(tipsCount.count || 0),
        activities: Number(actsCount.count || 0),
        chatMessages: Number(chatsCount.count || 0),
        quizResults: Number(quizCount.count || 0),
      },
      reportsByCategory: Array.from(catMap.entries()).map(([category, count]) => ({
        category,
        count,
      })),
      reportsByStatus: Array.from(statusMap.entries()).map(([status, count]) => ({
        status,
        count,
      })),
      linkRisks: Array.from(riskMap.entries()).map(([level, count]) => ({ level, count })),
      activityTimeline: Array.from(dayMap.entries()).map(([date, vals]) => ({
        date: date.slice(5),
        checks: vals.checks,
        reports: vals.reports,
      })),
    });
  } catch (error) {
    res.status(500).json({ error: formatSupabaseError(error, 'Unable to load admin overview.') });
  }
});

app.get('/api/admin/users', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const sb = getOptionalServiceSupabaseClient() || req.supabase!;
    const { data, error } = await sb
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(300);

    if (error) throw error;
    res.json({ users: (data || []).map((r) => mapProfile(r)) });
  } catch (error) {
    res.status(500).json({ error: formatSupabaseError(error, 'Unable to load registered users.') });
  }
});

app.get('/api/admin/reports', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const sb = getOptionalServiceSupabaseClient() || req.supabase!;
    const { data, error } = await sb
      .from('reports')
      .select(REPORT_SELECT_NO_EVIDENCE_DATA)
      .order('created_at', { ascending: false })
      .limit(300);

    if (error) throw error;
    res.json({ reports: (data || []).map((r) => mapReport(r)) });
  } catch (error) {
    res.status(500).json({ error: formatSupabaseError(error, 'Unable to load reports.') });
  }
});

app.patch('/api/admin/reports/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid report ID.' });
    return;
  }

  const parsed = adminReportUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid status update.' });
    return;
  }

  try {
    const sb = getOptionalServiceSupabaseClient() || req.supabase!;
    const { data: updated, error } = await sb
      .from('reports')
      .update({
        status: parsed.data.status,
        admin_notes: parsed.data.adminNotes,
      })
      .eq('id', id)
      .select('id, report_code, status, admin_notes, updated_at')
      .maybeSingle();

    if (error) throw error;
    if (!updated) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }

    await logActivity(
      req.supabase!,
      req.user!.id,
      `Updated report ${updated.report_code}`,
      'admin',
      `Status changed to ${updated.status}`,
    );

    res.json({
      report: {
        id: Number(updated.id),
        reportCode: updated.report_code,
        status: updated.status,
        adminNotes: updated.admin_notes,
        updatedAt: updated.updated_at,
      },
    });
  } catch (error) {
    res.status(500).json({ error: formatSupabaseError(error, 'Unable to update report status.') });
  }
});

app.get('/api/admin/link-checks', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const sb = getOptionalServiceSupabaseClient() || req.supabase!;
    const { data, error } = await sb
      .from('link_checks')
      .select('*, profiles(email)')
      .order('created_at', { ascending: false })
      .limit(200);

    if (error) throw error;
    res.json({ checks: (data || []).map((r) => mapLinkCheck(r)) });
  } catch (error) {
    res.status(500).json({ error: formatSupabaseError(error, 'Unable to load link-check history.') });
  }
});

app.get('/api/admin/message-checks', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const sb = getOptionalServiceSupabaseClient() || req.supabase!;
    const { data, error } = await sb
      .from('message_checks')
      .select('*, profiles(email)')
      .order('created_at', { ascending: false })
      .limit(200);

    if (error) throw error;
    res.json({ checks: (data || []).map((r) => mapMessageCheck(r)) });
  } catch (error) {
    res.status(500).json({ error: formatSupabaseError(error, 'Unable to load message-check history.') });
  }
});

app.get('/api/admin/chat-history', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const sb = getOptionalServiceSupabaseClient() || req.supabase!;
    const { data, error } = await sb
      .from('chat_history')
      .select('*, profiles(email)')
      .order('created_at', { ascending: false })
      .limit(200);

    if (error) throw error;
    res.json({
      messages: (data || []).map((r) => {
        const prof = r.profiles as { email?: string } | null | undefined;
        return {
          id: Number(r.id),
          userId: String(r.user_id),
          userEmail: prof?.email,
          role: r.role as 'user' | 'assistant',
          content: String(r.content),
          createdAt: String(r.created_at),
        };
      }),
    });
  } catch (error) {
    res.status(500).json({ error: formatSupabaseError(error, 'Unable to load AI chat history.') });
  }
});

app.get('/api/admin/quiz-results', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const sb = getOptionalServiceSupabaseClient() || req.supabase!;
    const { data, error } = await sb
      .from('quiz_results')
      .select('*, profiles(email)')
      .order('created_at', { ascending: false })
      .limit(200);

    if (error) throw error;
    res.json({ results: (data || []).map((r) => mapQuizResult(r)) });
  } catch (error) {
    res.status(500).json({ error: formatSupabaseError(error, 'Unable to load quiz results.') });
  }
});

app.get('/api/admin/activities', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const sb = getOptionalServiceSupabaseClient() || req.supabase!;
    const { data, error } = await sb
      .from('user_activities')
      .select('*, profiles(email, full_name)')
      .order('created_at', { ascending: false })
      .limit(200);

    if (error) throw error;
    res.json({ activities: (data || []).map((r) => mapActivity(r)) });
  } catch (error) {
    res.status(500).json({ error: formatSupabaseError(error, 'Unable to load user activities.') });
  }
});

app.get('/api/admin/safety-tips', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const sb = getOptionalServiceSupabaseClient() || req.supabase!;
    const { data, error } = await sb
      .from('safety_tips')
      .select('*')
      .order('updated_at', { ascending: false });

    if (error) throw error;
    res.json({ tips: (data || []).map((r) => mapSafetyTip(r)) });
  } catch (error) {
    res.status(500).json({ error: formatSupabaseError(error, 'Unable to load safety tips.') });
  }
});

app.post('/api/admin/safety-tips', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const parsed = safetyTipSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid safety tip.' });
    return;
  }

  const slug = `${parsed.data.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60)}-${Date.now().toString(36)}`;

  try {
    const sb = getOptionalServiceSupabaseClient() || req.supabase!;
    const { data: created, error } = await sb
      .from('safety_tips')
      .insert({ ...parsed.data, slug })
      .select('*')
      .single();

    if (error) throw error;
    await logActivity(req.supabase!, req.user!.id, 'Added safety guide', 'admin', created.title);
    res.status(201).json({ tip: mapSafetyTip(created) });
  } catch (error) {
    res.status(500).json({ error: formatSupabaseError(error, 'Unable to create safety guide.') });
  }
});

app.patch('/api/admin/safety-tips/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid tip ID.' });
    return;
  }

  const parsed = safetyTipSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid tip update.' });
    return;
  }

  try {
    const sb = getOptionalServiceSupabaseClient() || req.supabase!;
    const { data: updated, error } = await sb
      .from('safety_tips')
      .update(parsed.data)
      .eq('id', id)
      .select('*')
      .maybeSingle();

    if (error) throw error;
    if (!updated) {
      res.status(404).json({ error: 'Safety guide not found.' });
      return;
    }
    res.json({ tip: mapSafetyTip(updated) });
  } catch (error) {
    res.status(500).json({ error: formatSupabaseError(error, 'Unable to update safety guide.') });
  }
});

app.delete('/api/admin/safety-tips/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid tip ID.' });
    return;
  }

  try {
    const sb = getOptionalServiceSupabaseClient() || req.supabase!;
    const { error } = await sb.from('safety_tips').delete().eq('id', id);
    if (error) throw error;
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: formatSupabaseError(error, 'Unable to delete safety guide.') });
  }
});

// ========================
// STATIC & VITE MIDDLEWARE
// ========================

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CyberRakshak server (Supabase connected) running at http://localhost:${PORT}`);
  });
}

const isServerless = Boolean(
  process.env['NETLIFY'] ||
    process.env['AWS_LAMBDA_FUNCTION_NAME'] ||
    process.env['SKIP_SERVER_LISTEN'] === 'true',
);

if (!isServerless) {
  startServer().catch((err) => {
    console.error('Failed to start CyberRakshak server:', err);
    process.exit(1);
  });
}
