export type RiskLevel = 'Low' | 'Medium' | 'High';

export type ReportStatus = 'Submitted' | 'Under Review' | 'Escalated' | 'Resolved';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: 'user' | 'admin';
  awarenessScore: number;
  quizzesCompleted: number;
  createdAt: string;
  updatedAt: string;
}

export interface LinkCheckResult {
  id?: number;
  url: string;
  domain: string;
  riskLevel: RiskLevel;
  riskScore: number;
  indicators: string[];
  explanation: string;
  recommendations: string[];
  threatIntelNote: string;
  aiAssisted?: boolean;
  saved?: boolean;
  userEmail?: string;
  createdAt?: string;
}

export interface MessageCheckResult {
  id?: number;
  channel: string;
  messagePreview: string;
  scamType: string;
  riskLevel: RiskLevel;
  riskScore: number;
  suspiciousPhrases: string[];
  reasons: string[];
  recommendations: string[];
  saved?: boolean;
  userEmail?: string;
  createdAt?: string;
}

export interface CyberReport {
  id: number;
  reportCode: string;
  userId: string | null;
  fullName: string;
  email: string;
  phone: string;
  crimeCategory: string;
  incidentDescription: string;
  incidentDate: string;
  financialLoss: string | null;
  status: ReportStatus;
  adminNotes: string | null;
  evidenceFilename: string | null;
  evidenceMimeType: string | null;
  evidenceSize: number | null;
  hasEvidence?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TrackedReportSummary {
  reportCode: string;
  crimeCategory: string;
  status: ReportStatus;
  incidentDate: string;
  adminNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserActivity {
  id: number;
  userId: string;
  action: string;
  category: string;
  details: string;
  createdAt: string;
  userEmail?: string;
  userName?: string;
}

export interface SafetyTip {
  id: number;
  slug: string;
  category: string;
  title: string;
  summary: string;
  content: string;
  checklist: string[];
  severity: string;
  published: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id?: number;
  userId?: string;
  userEmail?: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt?: string;
}

export interface QuizResultRecord {
  id: number;
  userId: string;
  userEmail?: string;
  quizName: string;
  score: number;
  correctAnswers: number;
  wrongAnswers: number;
  totalQuestions: number;
  scoreOutOf10: number | null;
  canRecalculate: boolean;
  recalculationNote: string;
  hasOriginalAnswers: boolean;
  submittedAt: string;
  createdAt: string;
}

export interface DashboardSummary {
  profile: UserProfile;
  stats: {
    totalChecks: number;
    linkChecksCount: number;
    messageChecksCount: number;
    highRiskCount: number;
    reportsCount: number;
    awarenessScore: number;
    quizzesCompleted: number;
  };
  riskBreakdown: Array<{ name: string; count: number }>;
  recentActivities: UserActivity[];
  recentLinkChecks: LinkCheckResult[];
  recentMessageChecks: MessageCheckResult[];
  recentReports: CyberReport[];
  recentQuizResults?: QuizResultRecord[];
}

export interface AdminOverview {
  totals: {
    users: number;
    reports: number;
    openReports: number;
    linkChecks: number;
    messageChecks: number;
    highRiskLinks: number;
    safetyTips: number;
    activities: number;
    chatMessages: number;
    quizResults: number;
  };
  reportsByCategory: Array<{ category: string; count: number }>;
  reportsByStatus: Array<{ status: string; count: number }>;
  linkRisks: Array<{ level: string; count: number }>;
  activityTimeline: Array<{ date: string; checks: number; reports: number }>;
}

export type AppRoute =
  | 'home'
  | 'link-checker'
  | 'message-detector'
  | 'upi-safety'
  | 'assistant'
  | 'report'
  | 'emergency'
  | 'awareness'
  | 'dashboard'
  | 'admin'
  | 'auth'
  | 'profile';
