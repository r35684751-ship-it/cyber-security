import { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  Loader2,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { authFetch } from '../lib/supabase.ts';
import { ImageWithFallback } from '../components/ImageWithFallback.tsx';
import type { AppRoute } from '../types/index.ts';

interface UpiSafetyPageProps {
  onNavigate: (route: AppRoute) => void;
}

const UPI_SCAMS = [
  {
    number: '01',
    title: 'Fake QR Code Scams',
    description:
      'Fraudsters send QR codes claiming you must scan them to receive a marketplace payment, refund, or prize. Scanning a QR code and entering your PIN always sends money out of your bank account.',
    rule: 'Only scan a QR code when you intend to pay someone.',
  },
  {
    number: '02',
    title: 'Collect Request Fraud',
    description:
      'Attackers send UPI Collect Requests disguised with messages like "Refund Approved — Enter PIN". Approving the notification immediately authorizes a debit from your linked account.',
    rule: 'Decline any unexpected payment request immediately.',
  },
  {
    number: '03',
    title: 'Fake Payment Screenshots',
    description:
      'Scammers show realistic edited payment confirmation screens to merchants or sellers before leaving with goods or services before any actual bank credit occurs.',
    rule: 'Always confirm credits directly inside your own UPI app or bank passbook.',
  },
  {
    number: '04',
    title: 'OTP Sharing Fraud',
    description:
      'Callers pretending to be bank staff, courier agents, or buyers ask you to read out a one-time password to cancel a debit or link a UPI account, then drain funds.',
    rule: 'Never share a bank OTP or UPI MPIN with anyone on a call or chat.',
  },
  {
    number: '05',
    title: 'Screen-Sharing App Scams',
    description:
      'Victims are persuaded to install AnyDesk, TeamViewer, or similar remote-access tools to "fix a failed transfer." Once active, scammers read incoming OTPs and trigger debits live.',
    rule: 'No bank or UPI app ever requires remote screen-sharing support.',
  },
  {
    number: '06',
    title: 'Fake Customer Care Numbers',
    description:
      'Fraudsters place sponsored search results and comment replies listing fake helpline numbers. Victims calling these lines for failed transactions are tricked into transferring money.',
    rule: 'Use only helpline numbers shown inside the official app or bank card.',
  },
];

type QuizId = 'upi-safety-quiz' | 'phishing-scams-quiz' | 'password-cyber-quiz';

interface QuizDefinition {
  id: QuizId;
  label: string;
  title: string;
  description: string;
}

interface QuizQuestion {
  id: string;
  quizId: QuizId;
  topic: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

interface QuizSession {
  quizId: QuizId;
  sessionId: string;
  questions: QuizQuestion[];
  currentIndex: number;
  answers: Record<string, number>;
  submitted: boolean;
  loading: boolean;
  error: string;
  savingScore: boolean;
  scoreSaved: boolean;
  saveError: string;
}

const QUIZ_DEFINITIONS: QuizDefinition[] = [
  {
    id: 'upi-safety-quiz',
    label: 'UPI Safety Quiz',
    title: 'UPI Safety Quiz',
    description:
      '10 fresh questions covering QR code scams, collect requests, fake payment screenshots, screen-sharing traps, OTP safety, and 1930 reporting.',
  },
  {
    id: 'phishing-scams-quiz',
    label: 'Phishing & Scams Quiz',
    title: 'Phishing & Scams Quiz',
    description:
      '10 fresh questions on lookalike domains, bank KYC SMS, fake job offers, WhatsApp impersonation, lottery scams, and online shopping fraud.',
  },
  {
    id: 'password-cyber-quiz',
    label: 'Password & Cyber Safety Quiz',
    title: 'Password & Cyber Safety Quiz',
    description:
      '10 fresh questions on strong passwords, two-factor authentication, social media account protection, identity theft, and cybercrime prevention.',
  },
];

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;
const SEEN_STORAGE_KEY = 'cyberrakshak_seen_quiz_questions_v1';
const MAX_SEEN_STORED = 80;

function createEmptySession(quizId: QuizId): QuizSession {
  return {
    quizId,
    sessionId: '',
    questions: [],
    currentIndex: 0,
    answers: {},
    submitted: false,
    loading: false,
    error: '',
    savingScore: false,
    scoreSaved: false,
    saveError: '',
  };
}

function readSeenQuestions(): string[] {
  try {
    const raw = window.localStorage.getItem(SEEN_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((q): q is string => typeof q === 'string' && q.trim().length > 0).slice(-MAX_SEEN_STORED)
      : [];
  } catch {
    return [];
  }
}

function saveSeenQuestions(newQuestions: string[]) {
  try {
    const existing = readSeenQuestions();
    const seenNormalized = new Set(existing.map((q) => q.toLowerCase().trim()));
    const merged = [...existing];
    for (const q of newQuestions) {
      const trimmed = q.trim().slice(0, 200);
      const norm = trimmed.toLowerCase();
      if (trimmed && !seenNormalized.has(norm)) {
        seenNormalized.add(norm);
        merged.push(trimmed);
      }
    }
    window.localStorage.setItem(
      SEEN_STORAGE_KEY,
      JSON.stringify(merged.slice(-MAX_SEEN_STORED)),
    );
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}

export function UpiSafetyPage({ onNavigate }: UpiSafetyPageProps) {
  const { user, refreshProfile, notify } = useAuth();
  const [activeQuizId, setActiveQuizId] = useState<QuizId>('upi-safety-quiz');
  const [sessions, setSessions] = useState<Record<QuizId, QuizSession>>(() => ({
    'upi-safety-quiz': createEmptySession('upi-safety-quiz'),
    'phishing-scams-quiz': createEmptySession('phishing-scams-quiz'),
    'password-cyber-quiz': createEmptySession('password-cyber-quiz'),
  }));

  // Per-quiz request tokens prevent stale async responses from mixing into another session
  const requestTokensRef = useRef<Record<QuizId, number>>({
    'upi-safety-quiz': 0,
    'phishing-scams-quiz': 0,
    'password-cyber-quiz': 0,
  });
  const savedSessionsRef = useRef<Set<string>>(new Set());

  const activeDef =
    QUIZ_DEFINITIONS.find((q) => q.id === activeQuizId) || QUIZ_DEFINITIONS[0];
  const activeSession = sessions[activeQuizId];

  const scrollToQuiz = () => {
    document.getElementById('upi-quiz')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const updateQuizSession = (
    quizId: QuizId,
    updater: (prev: QuizSession) => QuizSession,
  ) => {
    setSessions((prev) => ({
      ...prev,
      [quizId]: updater(prev[quizId]),
    }));
  };

  const handleSwitchQuiz = (quizId: QuizId) => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setActiveQuizId(quizId);
  };

  const startFreshQuiz = async (quizId: QuizId) => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    const nextToken = (requestTokensRef.current[quizId] || 0) + 1;
    requestTokensRef.current[quizId] = nextToken;

    const currentQuizQuestions = sessions[quizId].questions.map((q) => q.question);
    const excludeQuestions = Array.from(
      new Set([...readSeenQuestions(), ...currentQuizQuestions]),
    ).slice(-60);

    const attemptNonce = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

    updateQuizSession(quizId, () => ({
      ...createEmptySession(quizId),
      loading: true,
    }));

    try {
      const res = await fetch('/api/quiz/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quizId,
          excludeQuestions,
          attemptNonce,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (requestTokensRef.current[quizId] !== nextToken) {
        return;
      }

      if (!res.ok) {
        throw new Error(data.error || 'Could not generate fresh quiz questions.');
      }

      const rawQuestions = Array.isArray(data.questions) ? data.questions : [];
      const validated: QuizQuestion[] = rawQuestions
        .filter(
          (q: unknown): q is QuizQuestion =>
            Boolean(q) &&
            typeof q === 'object' &&
            typeof (q as QuizQuestion).id === 'string' &&
            typeof (q as QuizQuestion).question === 'string' &&
            Array.isArray((q as QuizQuestion).options) &&
            (q as QuizQuestion).options.length === 4 &&
            Number.isInteger((q as QuizQuestion).correctIndex) &&
            (q as QuizQuestion).correctIndex >= 0 &&
            (q as QuizQuestion).correctIndex <= 3 &&
            typeof (q as QuizQuestion).explanation === 'string',
        )
        .map((q: QuizQuestion) => ({
          ...q,
          quizId,
        }))
        .slice(0, 10);

      if (validated.length !== 10) {
        throw new Error('Quiz generator did not return 10 valid questions. Please try again.');
      }

      saveSeenQuestions(validated.map((q) => q.question));

      updateQuizSession(quizId, () => ({
        quizId,
        sessionId: typeof data.sessionId === 'string' && data.sessionId ? data.sessionId : `${quizId}-${attemptNonce}`,
        questions: validated,
        currentIndex: 0,
        answers: {},
        submitted: false,
        loading: false,
        error: '',
        savingScore: false,
        scoreSaved: false,
        saveError: '',
      }));
    } catch (err) {
      if (requestTokensRef.current[quizId] !== nextToken) {
        return;
      }
      const message =
        err instanceof Error ? err.message : 'Unable to generate quiz questions right now.';
      updateQuizSession(quizId, (prev) => ({
        ...prev,
        loading: false,
        error: message,
      }));
      notify('error', message);
    }
  };

  const handleSelectOption = (quizId: QuizId, questionId: string, optionIdx: number) => {
    if (quizId !== activeQuizId) return;
    if (optionIdx < 0 || optionIdx > 3) return;
    updateQuizSession(quizId, (prev) => {
      if (prev.submitted || prev.loading) return prev;
      const belongsToQuiz = prev.questions.some(
        (q) => q.id === questionId && q.quizId === quizId,
      );
      if (!belongsToQuiz) return prev;
      return {
        ...prev,
        answers: {
          ...prev.answers,
          [questionId]: optionIdx,
        },
      };
    });
  };

  const handleGoToQuestion = (quizId: QuizId, index: number) => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    updateQuizSession(quizId, (prev) => {
      const clamped = Math.min(Math.max(index, 0), Math.max(prev.questions.length - 1, 0));
      return { ...prev, currentIndex: clamped };
    });
  };

  const handleSubmitQuiz = async (quizId: QuizId) => {
    const session = sessions[quizId];
    const def = QUIZ_DEFINITIONS.find((d) => d.id === quizId) || QUIZ_DEFINITIONS[0];
    if (!session || session.submitted || session.loading || session.questions.length !== 10) {
      return;
    }

    const firstUnansweredIndex = session.questions.findIndex(
      (q) => !(q.id in session.answers),
    );
    if (firstUnansweredIndex !== -1) {
      updateQuizSession(quizId, (prev) => ({ ...prev, currentIndex: firstUnansweredIndex }));
      notify('info', `Please answer Question ${firstUnansweredIndex + 1} before submitting.`);
      return;
    }

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    const total = session.questions.length;
    const answersSnapshot = session.questions.map((q) => {
      const selectedIndex = session.answers[q.id];
      const isCorrect = selectedIndex === q.correctIndex;
      return {
        questionId: q.id,
        topic: q.topic,
        question: q.question,
        selectedIndex,
        correctIndex: q.correctIndex,
        isCorrect,
        marks: isCorrect ? 1 : 0,
      };
    });
    const correctCount = answersSnapshot.filter((a) => a.isCorrect).length;
    const wrongCountForSave = Math.max(0, total - correctCount);
    const scoreOutOf10 = total === 10 ? correctCount : null;
    const submittedAt = new Date().toISOString();

    updateQuizSession(quizId, (prev) => ({
      ...prev,
      submitted: true,
      saveError: '',
      savingScore: Boolean(user) && !savedSessionsRef.current.has(prev.sessionId),
    }));

    if (user && !savedSessionsRef.current.has(session.sessionId)) {
      savedSessionsRef.current.add(session.sessionId);
      try {
        const res = await authFetch('/api/quiz/complete', {
          method: 'POST',
          body: JSON.stringify({
            quizName: def.title,
            score: correctCount,
            totalQuestions: total,
            correctAnswers: correctCount,
            wrongAnswers: wrongCountForSave,
            scoreOutOf10,
            answersSnapshot,
            submittedAt,
          }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || 'Could not save quiz score.');
        }
        await refreshProfile();
        updateQuizSession(quizId, (prev) =>
          prev.sessionId === session.sessionId
            ? { ...prev, savingScore: false, scoreSaved: true, saveError: '' }
            : prev,
        );
        notify('success', `Quiz result saved to Supabase (${correctCount}/${total}).`);
      } catch (err) {
        savedSessionsRef.current.delete(session.sessionId);
        const msg = err instanceof Error ? err.message : 'Could not save quiz score.';
        updateQuizSession(quizId, (prev) =>
          prev.sessionId === session.sessionId
            ? { ...prev, savingScore: false, scoreSaved: false, saveError: msg }
            : prev,
        );
        notify('error', msg);
      }
    }
  };

  const hasQuestions = activeSession.questions.length === 10;
  const safeIndex = hasQuestions
    ? Math.min(Math.max(activeSession.currentIndex, 0), activeSession.questions.length - 1)
    : 0;
  const currentQuestion = hasQuestions ? activeSession.questions[safeIndex] : null;
  const answeredCount = hasQuestions
    ? activeSession.questions.filter((q) => q.id in activeSession.answers).length
    : 0;
  const selectedOption =
    currentQuestion && currentQuestion.id in activeSession.answers
      ? activeSession.answers[currentQuestion.id]
      : null;
  const correctCount = hasQuestions
    ? activeSession.questions.reduce(
        (sum, q) => sum + (activeSession.answers[q.id] === q.correctIndex ? 1 : 0),
        0,
      )
    : 0;
  const wrongCount = hasQuestions ? activeSession.questions.length - correctCount : 0;
  const finalPercent = hasQuestions
    ? Math.round((correctCount / activeSession.questions.length) * 100)
    : 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 space-y-16">
      {/* Header Split */}
      <section className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center border-b border-slate-800/80 pb-12">
        <div className="lg:col-span-7 space-y-4">
          <p className="text-sm font-medium text-emerald-400">UPI Fraud Protection</p>
          <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Stop UPI scams before entering your PIN.
          </h1>
          <p className="text-base leading-relaxed text-slate-300 max-w-xl">
            Instant payments leave little room for error. Learn the six most common UPI fraud patterns and test your judgment with our interactive 10-question safety quizzes.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={scrollToQuiz}
              className="inline-flex min-h-[44px] items-center rounded-md bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-500 transition-colors cursor-pointer"
            >
              Take Safety Quiz
            </button>
            <button
              type="button"
              onClick={() => onNavigate('emergency')}
              className="inline-flex min-h-[44px] items-center rounded-md border border-slate-700 px-5 py-2.5 text-sm font-medium text-slate-200 hover:border-slate-500 hover:text-white transition-colors cursor-pointer"
            >
              Lost Money? Emergency Help
            </button>
          </div>
        </div>
        <div className="overflow-hidden rounded-xl border border-slate-800/80 lg:col-span-5">
          <ImageWithFallback
            src="/src/assets/images/upi_safety_editorial_1798175303822.jpg"
            alt="Smartphone beside sapphire glass representing secure digital payments"
            title="UPI Safety"
            className="h-64 w-full object-cover lg:h-72"
          />
        </div>
      </section>

      {/* Six UPI Fraud Patterns */}
      <section className="space-y-8">
        <div>
          <h2 className="text-2xl font-semibold text-white">Six UPI fraud tactics to recognize</h2>
          <p className="mt-2 text-sm text-slate-400">
            Golden rule: your UPI PIN is strictly for approving outgoing payments.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {UPI_SCAMS.map((scam) => (
            <article
              key={scam.number}
              className="flex flex-col justify-between rounded-xl border border-slate-800/80 bg-[#0B1324] p-6"
            >
              <div className="space-y-2.5">
                <p className="font-mono text-xs tabular-nums text-slate-400">{scam.number}.</p>
                <h3 className="text-lg font-semibold text-white">{scam.title}</h3>
                <p className="text-sm leading-relaxed text-slate-300">{scam.description}</p>
              </div>
              <p className="mt-5 border-t border-slate-800/80 pt-3.5 text-xs font-medium text-emerald-400">
                {scam.rule}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Interactive Quizzes */}
      <section
        id="upi-quiz"
        data-quiz-id={activeDef.id}
        className="rounded-xl border border-slate-800/90 bg-[#0B1324] p-6 sm:p-10 space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
          <div>
            <p className="text-xs font-medium text-blue-400">Interactive Knowledge Check</p>
            <h2 className="mt-1 text-2xl font-semibold text-white">{activeDef.title}</h2>
          </div>
          {hasQuestions && !activeSession.submitted && !activeSession.loading && (
            <div className="text-right">
              <p className="font-mono text-sm tabular-nums text-slate-200">
                Question {safeIndex + 1} of 10
              </p>
              <p className="font-mono text-xs tabular-nums text-slate-400">
                {answeredCount} / 10 answered
              </p>
            </div>
          )}
        </div>

        {/* Independent Quiz Selector Tabs */}
        <div
          role="tablist"
          aria-label="Cybersecurity quizzes"
          className="flex flex-wrap gap-2"
        >
          {QUIZ_DEFINITIONS.map((quiz) => {
            const isActive = quiz.id === activeQuizId;
            return (
              <button
                key={quiz.id}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => handleSwitchQuiz(quiz.id)}
                className={`rounded-md border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'border-blue-500 bg-blue-600 text-white'
                    : 'border-slate-800 bg-[#080F1E] text-slate-300 hover:border-slate-600 hover:text-white'
                }`}
              >
                {quiz.label}
              </button>
            );
          })}
        </div>

        {/* Loading State */}
        {activeSession.loading && (
          <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-blue-400" />
            <p className="text-sm font-medium text-white">
              Generating 10 fresh questions for {activeDef.title}…
            </p>
            <p className="text-xs text-slate-400">
              Checking against previously shown questions to avoid repeats.
            </p>
          </div>
        )}

        {/* Error State */}
        {!activeSession.loading && activeSession.error && !hasQuestions && (
          <div className="space-y-4 rounded-lg border border-rose-500/30 bg-rose-950/20 p-6 text-center">
            <AlertCircle className="mx-auto h-7 w-7 text-rose-400" />
            <p className="text-sm text-rose-200">{activeSession.error}</p>
            <button
              type="button"
              onClick={() => startFreshQuiz(activeDef.id)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-500 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Try Again
            </button>
          </div>
        )}

        {/* Initial Start State for Each Independent Quiz */}
        {!activeSession.loading && !activeSession.error && !hasQuestions && (
          <div className="space-y-5 rounded-lg border border-slate-800/80 bg-[#080F1E] p-6 sm:p-8">
            <div className="space-y-2">
              <h3 className="text-lg font-semibold text-white">
                Ready to start {activeDef.title}?
              </h3>
              <p className="max-w-2xl text-sm leading-relaxed text-slate-300">
                {activeDef.description}
              </p>
              <p className="text-xs text-slate-400">
                10 questions = 10 marks · +1 mark per correct answer · 0 for wrong (no negative marking) · Options A, B, C, D
              </p>
            </div>
            <button
              type="button"
              onClick={() => startFreshQuiz(activeDef.id)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-500 transition-colors cursor-pointer"
            >
              Start New Quiz
            </button>
          </div>
        )}

        {/* Submitted Results + Full Answer Review */}
        {!activeSession.loading && hasQuestions && activeSession.submitted && (
          <div key={`${activeSession.sessionId}-results`} className="space-y-8">
            <div className="space-y-5 py-4 text-center border-b border-slate-800/80 pb-8">
              <ShieldCheck className="mx-auto h-12 w-12 text-emerald-400" strokeWidth={1.5} />
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-400">{activeDef.title} — Final Score</p>
                <p className="font-mono text-3xl font-semibold tabular-nums text-white">
                  {correctCount} / 10 Marks
                </p>
                <p className="font-mono text-xs tabular-nums text-slate-400">
                  {correctCount} correct (+{correctCount} marks) · {wrongCount} wrong (0 marks) · No negative marking
                </p>
                <p className="mx-auto max-w-md text-sm text-slate-300">
                  {finalPercent >= 80
                    ? 'Strong instinct. You recognize the critical red flags across online scams and payment fraud.'
                    : 'Good effort. Review the correct answers and explanations below, then start a fresh 10-question quiz to sharpen your defenses.'}
                </p>
                {activeSession.savingScore && (
                  <p className="text-xs text-slate-400">Saving your result to Supabase…</p>
                )}
                {activeSession.scoreSaved && (
                  <p className="text-xs text-emerald-400">
                    Result saved to your Supabase quiz history.
                  </p>
                )}
                {activeSession.saveError && (
                  <p className="text-xs text-rose-300">{activeSession.saveError}</p>
                )}
                {!user && (
                  <p className="text-xs text-slate-400">
                    Sign in to save quiz results inside your Security Awareness Dashboard.
                  </p>
                )}
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => startFreshQuiz(activeDef.id)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-500 transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  Start Fresh Quiz (10 New Questions)
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate(user ? 'dashboard' : 'auth')}
                  className="inline-flex min-h-[44px] items-center rounded-md border border-slate-700 px-5 py-2.5 text-sm font-medium text-slate-200 hover:border-slate-500 cursor-pointer"
                >
                  {user ? 'View Dashboard' : 'Sign In to Save Score'}
                </button>
              </div>
            </div>

            {/* Complete Answer Review (1–10) */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-white">
                Correct Answers & Explanations
              </h3>
              <div className="space-y-4">
                {activeSession.questions.map((q, qIdx) => {
                  const chosen = activeSession.answers[q.id];
                  const isCorrect = chosen === q.correctIndex;
                  return (
                    <article
                      key={`${activeSession.sessionId}-review-${q.id}`}
                      className={`rounded-lg border p-5 space-y-3 ${
                        isCorrect
                          ? 'border-emerald-500/30 bg-emerald-950/15'
                          : 'border-rose-500/30 bg-rose-950/15'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <p className="font-mono text-xs text-slate-400">
                            Q{qIdx + 1} · {q.topic}
                          </p>
                          <h4 className="text-sm font-medium leading-relaxed text-white sm:text-base">
                            {q.question}
                          </h4>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 mt-0.5">
                          <span
                            className={`font-mono text-xs tabular-nums ${
                              isCorrect ? 'text-emerald-400' : 'text-slate-400'
                            }`}
                          >
                            {isCorrect ? '+1 mark' : '0 marks'}
                          </span>
                          {isCorrect ? (
                            <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                          ) : (
                            <XCircle className="h-5 w-5 text-rose-400" />
                          )}
                        </div>
                      </div>

                      <div className="space-y-1.5 text-sm">
                        <p className={isCorrect ? 'text-emerald-300' : 'text-rose-300'}>
                          <strong className="font-medium">Your answer:</strong>{' '}
                          {chosen !== undefined
                            ? `${OPTION_LETTERS[chosen]}) ${q.options[chosen]}`
                            : 'Not answered'}
                        </p>
                        {!isCorrect && (
                          <p className="text-emerald-300">
                            <strong className="font-medium">Correct answer:</strong>{' '}
                            {OPTION_LETTERS[q.correctIndex]}) {q.options[q.correctIndex]}
                          </p>
                        )}
                        <p className="text-slate-300 leading-relaxed pt-1">
                          <strong className="text-white font-medium">Explanation:</strong>{' '}
                          {q.explanation}
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Active Question View */}
        {!activeSession.loading && hasQuestions && !activeSession.submitted && currentQuestion && (
          <div
            key={`${activeSession.sessionId}-q-${currentQuestion.id}`}
            data-question-id={currentQuestion.id}
            className="space-y-6"
          >
            {/* Compact Question Jump Strip (1-10) */}
            <div className="flex flex-wrap gap-1.5" aria-label="Question progress">
              {activeSession.questions.map((q, idx) => {
                const isCurrent = idx === safeIndex;
                const isAnswered = q.id in activeSession.answers;
                return (
                  <button
                    key={`${activeSession.sessionId}-nav-${q.id}`}
                    type="button"
                    onClick={() => handleGoToQuestion(activeDef.id, idx)}
                    className={`h-8 w-8 rounded-md border font-mono text-xs tabular-nums transition-colors cursor-pointer ${
                      isCurrent
                        ? 'border-blue-500 bg-blue-600 text-white'
                        : isAnswered
                          ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300 hover:border-emerald-400/60'
                          : 'border-slate-800 bg-[#080F1E] text-slate-400 hover:border-slate-600 hover:text-white'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-blue-400">{currentQuestion.topic}</p>
              <h3 className="text-lg font-medium leading-relaxed text-white">
                {currentQuestion.question}
              </h3>
            </div>

            <div className="space-y-3">
              {currentQuestion.options.map((option, idx) => {
                const isSelected = selectedOption === idx;
                const letter = OPTION_LETTERS[idx];

                return (
                  <button
                    key={`${activeSession.sessionId}-${currentQuestion.id}-opt-${letter}`}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectOption(activeDef.id, currentQuestion.id, idx)}
                    className={`flex w-full min-h-[52px] items-center gap-3.5 rounded-lg border px-4 py-3 text-left text-sm transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-blue-500 bg-blue-600/15 text-white'
                        : 'border-slate-800 bg-[#080F1E] text-slate-200 hover:border-blue-500/60'
                    }`}
                  >
                    <span
                      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-semibold ${
                        isSelected
                          ? 'border-blue-400 bg-blue-600 text-white'
                          : 'border-slate-700 bg-[#0B1324] text-slate-300'
                      }`}
                    >
                      {letter}
                    </span>
                    <span className="leading-snug">{option}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safeIndex === 0}
                  onClick={() => handleGoToQuestion(activeDef.id, safeIndex - 1)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 hover:border-slate-500 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => startFreshQuiz(activeDef.id)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-800 px-3.5 py-2 text-xs font-medium text-slate-400 hover:border-slate-600 hover:text-slate-200 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  New Set
                </button>
              </div>

              {safeIndex < activeSession.questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => handleGoToQuestion(activeDef.id, safeIndex + 1)}
                  className="inline-flex min-h-[44px] items-center rounded-md bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-500 transition-colors cursor-pointer"
                >
                  Next Question
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSubmitQuiz(activeDef.id)}
                  className="inline-flex min-h-[44px] items-center rounded-md bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 transition-colors cursor-pointer"
                >
                  Submit Quiz ({answeredCount}/10)
                </button>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
