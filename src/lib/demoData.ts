import type {
  DashboardSummary,
  LinkCheckResult,
  MessageCheckResult,
} from '../types/index.ts';

export const DEMO_LINK_EXAMPLES = [
  {
    label: 'Fake KYC Bank Link',
    url: 'http://sbi-kyc-update-alert.xyz/verify-account/login?urgent=1',
  },
  {
    label: 'URL Shortener Redirect',
    url: 'https://bit.ly/claim-refund-bonus-2026',
  },
  {
    label: 'Official Government Portal',
    url: 'https://cybercrime.gov.in/',
  },
];

export const DEMO_MESSAGE_EXAMPLES = [
  {
    label: 'Bank KYC Scam SMS',
    channel: 'SMS' as const,
    message:
      'URGENT: Your bank account KYC expires tonight at 11 PM. Your account will be BLOCKED immediately. Update PAN now at http://kyc-bank-verify.top/pan to avoid suspension.',
  },
  {
    label: 'Fake Job Task WhatsApp',
    channel: 'WhatsApp' as const,
    message:
      'Hello! Part-time work from home job available. Earn Rs 3,500 to 8,000 daily by rating hotels and liking videos. Pay Rs 1,000 refundable registration fee to join Telegram VIP group.',
  },
  {
    label: 'OTP Impersonation Call Follow-up',
    channel: 'SMS' as const,
    message:
      'Dear customer, your electricity bill is overdue and power will be disconnected in 2 hours. Call officer immediately at 98XXXXXXXX and share the 6-digit verification OTP.',
  },
];

export const DEMO_LINK_RESULT: LinkCheckResult = {
  url: 'http://sbi-kyc-update-alert.xyz/verify-account/login?urgent=1',
  domain: 'sbi-kyc-update-alert.xyz',
  riskLevel: 'High',
  riskScore: 88,
  indicators: [
    'Uses unencrypted HTTP instead of HTTPS.',
    'Uses top-level domain ".xyz", frequently abused in disposable scam campaigns.',
    'Hostname contains multiple hyphens, commonly seen in spoofed phishing domains.',
    'References sensitive brand "sbi" on an unofficial domain.',
    'Contains high-pressure keywords: kyc, verify, login, urgent.',
  ],
  explanation:
    'This demonstration URL combines multiple classic banking phishing signals: it impersonates a major bank on an unrelated disposable domain, relies on unencrypted HTTP, and uses urgent KYC language designed to rush victims into entering credentials.',
  recommendations: [
    'Do not open the link or enter your net-banking username, password, or OTP.',
    'Banks never ask customers to update KYC via third-party SMS links.',
    'Check your real account status only inside the official bank app or branch.',
  ],
  threatIntelNote: 'Demo preview data — run a live scan to inspect any URL with AI.',
  aiAssisted: true,
  saved: false,
  createdAt: new Date().toISOString(),
};

export const DEMO_MESSAGE_RESULT: MessageCheckResult = {
  channel: 'SMS',
  messagePreview:
    'URGENT: Your bank account KYC expires tonight at 11 PM. Your account will be BLOCKED immediately. Update PAN now at http://kyc-bank-verify.top/pan…',
  scamType: 'Bank KYC Scam',
  riskLevel: 'High',
  riskScore: 91,
  suspiciousPhrases: [
    'URGENT',
    'expires tonight at 11 PM',
    'BLOCKED immediately',
    'http://kyc-bank-verify.top/pan',
  ],
  reasons: [
    'Creates severe time pressure to prevent independent verification.',
    'Directs you to an unofficial ".top" domain instead of an official bank portal.',
    'Threatens immediate account blocking unless PAN details are submitted via link.',
  ],
  recommendations: [
    'Do not click the embedded link or reply to the sender.',
    'Block and report the sender number on your phone or official DND reporting tools.',
    'Verify account KYC directly inside your bank’s official mobile application.',
  ],
  saved: false,
  createdAt: new Date().toISOString(),
};

export const DEMO_DASHBOARD: DashboardSummary = {
  profile: {
    id: 'demo',
    email: 'demo.preview@cyberrakshak.app',
    fullName: 'Demo Preview User',
    phone: '+91 90000 00000',
    role: 'user',
    awarenessScore: 76,
    quizzesCompleted: 2,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  stats: {
    totalChecks: 14,
    linkChecksCount: 8,
    messageChecksCount: 6,
    highRiskCount: 5,
    reportsCount: 2,
    awarenessScore: 76,
    quizzesCompleted: 2,
  },
  riskBreakdown: [
    { name: 'Low', count: 5 },
    { name: 'Medium', count: 4 },
    { name: 'High', count: 5 },
  ],
  recentActivities: [
    {
      id: 1,
      userId: 'demo',
      action: 'Checked suspicious link (High risk)',
      category: 'link_check',
      details: 'sbi-kyc-update-alert.xyz',
      createdAt: new Date(Date.now() - 1000 * 60 * 35).toISOString(),
    },
    {
      id: 2,
      userId: 'demo',
      action: 'Scanned SMS message (High risk)',
      category: 'message_check',
      details: 'Bank KYC Scam',
      createdAt: new Date(Date.now() - 1000 * 60 * 140).toISOString(),
    },
    {
      id: 3,
      userId: 'demo',
      action: 'Completed UPI Safety Quiz',
      category: 'quiz',
      details: 'Scored 5/6 (83%).',
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 18).toISOString(),
    },
    {
      id: 4,
      userId: 'demo',
      action: 'Submitted report CR-2026-DEMO01',
      category: 'report',
      details: 'UPI / Financial Fraud',
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 44).toISOString(),
    },
  ],
  recentLinkChecks: [DEMO_LINK_RESULT],
  recentMessageChecks: [DEMO_MESSAGE_RESULT],
  recentReports: [
    {
      id: 1,
      reportCode: 'CR-2026-DEMO01',
      userId: 'demo',
      fullName: 'Demo Preview User',
      email: 'demo.preview@cyberrakshak.app',
      phone: '+91 90000 00000',
      crimeCategory: 'UPI / Financial Fraud',
      incidentDescription: 'Sample demo report showing how submitted incidents appear in tracking history.',
      incidentDate: new Date().toISOString().slice(0, 10),
      financialLoss: '4500.00',
      status: 'Under Review',
      adminNotes: 'Sample demo status note — sign in to file and track real reports.',
      evidenceFilename: 'sample_receipt.png',
      evidenceMimeType: 'image/png',
      evidenceSize: 184200,
      hasEvidence: true,
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 44).toISOString(),
      updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 12).toISOString(),
    },
  ],
  recentQuizResults: [
    {
      id: 1,
      userId: 'demo',
      quizName: 'UPI Safety Quiz',
      score: 9,
      correctAnswers: 9,
      wrongAnswers: 1,
      totalQuestions: 10,
      scoreOutOf10: 9,
      canRecalculate: true,
      recalculationNote: '',
      hasOriginalAnswers: true,
      submittedAt: new Date(Date.now() - 1000 * 60 * 60 * 18).toISOString(),
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 18).toISOString(),
    },
    {
      id: 2,
      userId: 'demo',
      quizName: 'Phishing & Scams Quiz',
      score: 8,
      correctAnswers: 8,
      wrongAnswers: 2,
      totalQuestions: 10,
      scoreOutOf10: 8,
      canRecalculate: true,
      recalculationNote: '',
      hasOriginalAnswers: true,
      submittedAt: new Date(Date.now() - 1000 * 60 * 60 * 42).toISOString(),
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 42).toISOString(),
    },
  ],
};

export interface UpiQuizQuestion {
  id: number;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const UPI_QUIZ_QUESTIONS: UpiQuizQuestion[] = [
  {
    id: 1,
    question: 'A buyer on a classified app sends you a QR code and says scanning it will transfer ₹5,000 into your bank account. What should you do?',
    options: [
      'Scan the QR code and enter your UPI PIN to receive the money.',
      'Refuse immediately — scanning a QR code and entering a PIN always debits money.',
      'Scan it with a smaller bank account first to test.',
      'Send ₹1 first to activate the incoming payment.',
    ],
    correctIndex: 1,
    explanation: 'You never need to scan a QR code or enter your UPI PIN to receive money. Entering a PIN always authorizes a debit.',
  },
  {
    id: 2,
    question: 'You receive a sudden UPI Collect Request titled "Cashback Refund ₹2,400 — Approve PIN". What does approving it actually do?',
    options: [
      'Credits ₹2,400 cashback to your primary bank account.',
      'Debits ₹2,400 from your bank account to the requester.',
      'Updates your UPI KYC status automatically.',
      'Opens your bank passbook for confirmation.',
    ],
    correctIndex: 1,
    explanation: 'A UPI Collect Request asks you to pay money out. Scammers disguise the message title to look like a refund.',
  },
  {
    id: 3,
    question: 'A customer at your shop shows a screenshot claiming their UPI payment succeeded, but you did not receive any alert. What is the safest step?',
    options: [
      'Trust the green checkmark screenshot and hand over the goods.',
      'Accept it if the transaction ID looks realistic.',
      'Open your own UPI app or bank passbook to verify the credit directly.',
      'Ask the customer to forward the SMS screenshot.',
    ],
    correctIndex: 2,
    explanation: 'Fake payment screenshot apps generate convincing replicas in seconds. Always confirm incoming funds inside your own bank or UPI app.',
  },
  {
    id: 4,
    question: 'A caller posing as bank support asks you to install AnyDesk or TeamViewer to fix a failed UPI transfer. What is the real risk?',
    options: [
      'It only improves your mobile internet speed.',
      'They can view your screen live, steal OTPs, and authorize fraudulent transfers.',
      'It safely encrypts your banking PIN.',
      'Banks routinely require screen-sharing apps for refunds.',
    ],
    correctIndex: 1,
    explanation: 'Legitimate banks never ask customers to install remote screen-sharing apps. Attackers use them to capture OTPs and control banking apps.',
  },
  {
    id: 5,
    question: 'Where should you find customer care numbers for a UPI app or bank?',
    options: [
      'The first sponsored phone number in a general search result.',
      'Comments under social media posts.',
      'Inside the official app Help section, official website, or back of your debit card.',
      'From a caller who contacts you first about a refund.',
    ],
    correctIndex: 2,
    explanation: 'Scammers plant fake helpline numbers in search ads and social media comments. Always verify numbers inside the official app or website.',
  },
  {
    id: 6,
    question: 'If money is stolen via UPI or online banking fraud in India, what should you do first?',
    options: [
      'Wait 7 days to see if it auto-reverses.',
      'Call 1930 immediately, report at cybercrime.gov.in, and notify your bank.',
      'Share the incident on public forums with your OTP and card details.',
      'Uninstall your UPI app without telling the bank.',
    ],
    correctIndex: 1,
    explanation: 'Reporting within the golden hour via helpline 1930 and cybercrime.gov.in maximizes the chance of freezing the fraudulent transfer.',
  },
];
