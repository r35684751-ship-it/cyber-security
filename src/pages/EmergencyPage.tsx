import {
  Building2,
  ExternalLink,
  Lock,
  Phone,
  ShieldAlert,
} from 'lucide-react';
import type { AppRoute } from '../types/index.ts';

interface EmergencyPageProps {
  onNavigate: (route: AppRoute) => void;
}

const IMMEDIATE_STEPS = [
  {
    step: '01',
    title: 'Call 1930 within the first hour',
    detail:
      'Keep transaction ID, date, time, amount, bank name, and the recipient UPI ID or account number ready. Rapid reporting helps freeze the funds across banking channels.',
  },
  {
    step: '02',
    title: 'File on the National Cyber Crime Portal',
    detail:
      'Submit your official complaint with screenshots and SMS alerts at https://cybercrime.gov.in/. Keep the generated acknowledgement number safe.',
  },
  {
    step: '03',
    title: 'Notify your bank and freeze instruments',
    detail:
      'Call the official helpline printed on the back of your debit/credit card or inside your bank app. Request immediate temporary blocking of compromised cards, UPI, or net banking.',
  },
  {
    step: '04',
    title: 'Preserve all digital evidence',
    detail:
      'Do not delete suspicious chats, SMS messages, emails, call logs, or payment screenshots. Record the scammer’s phone number, handles, and URLs verbatim.',
  },
  {
    step: '05',
    title: 'Uninstall remote-access apps and secure devices',
    detail:
      'If you installed AnyDesk, TeamViewer, or unknown APKs during the call, disconnect from the internet immediately, remove those apps, and run a security scan.',
  },
];

export function EmergencyPage({ onNavigate }: EmergencyPageProps) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 space-y-12">
      {/* Primary Action Block */}
      <section className="rounded-xl border border-rose-500/35 bg-[#150E1B] p-8 sm:p-10 space-y-6">
        <div className="flex items-center gap-2 text-rose-400 text-sm font-medium">
          <ShieldAlert className="h-5 w-5" />
          <span>Emergency Cyber Fraud Help (India)</span>
        </div>
        <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          Act immediately after financial fraud or account compromise.
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-slate-300">
          Every minute matters when unauthorized UPI, card, or bank transfers happen. Use the official national helpline and portal first, then lock down your bank and digital accounts.
        </p>

        <div className="flex flex-wrap gap-3 pt-2">
          <a
            href="tel:1930"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-md bg-rose-600 px-6 py-3 text-sm font-semibold text-white hover:bg-rose-500 transition-colors"
          >
            <Phone className="h-4 w-4" />
            Call 1930 Helpline
          </a>
          <a
            href="https://cybercrime.gov.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-md bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
          >
            Official Cyber Crime Portal
            <ExternalLink className="h-4 w-4" />
          </a>
          <button
            type="button"
            onClick={() => onNavigate('report')}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-md border border-slate-700 px-5 py-3 text-sm font-medium text-slate-100 hover:border-slate-500 cursor-pointer"
          >
            Log Report in CyberRakshak
          </button>
        </div>
      </section>

      {/* Immediate Steps */}
      <section className="space-y-6">
        <h2 className="text-2xl font-semibold text-white">Immediate steps after financial fraud</h2>
        <div className="divide-y divide-slate-800/80 rounded-xl border border-slate-800/80 bg-[#0B1324]">
          {IMMEDIATE_STEPS.map((item) => (
            <div key={item.step} className="grid grid-cols-1 gap-3 p-6 sm:grid-cols-12">
              <p className="font-mono text-sm tabular-nums text-blue-400 sm:col-span-1">
                {item.step}.
              </p>
              <div className="sm:col-span-11 space-y-1.5">
                <h3 className="text-lg font-semibold text-white">{item.title}</h3>
                <p className="text-sm leading-relaxed text-slate-300">{item.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Bank & Account Security Split */}
      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-slate-800/80 bg-[#0B1324] p-6 space-y-4">
          <div className="flex items-center gap-2 text-blue-400 font-semibold">
            <Building2 className="h-5 w-5" />
            <h2>Bank Contact Guidance</h2>
          </div>
          <ul className="space-y-2.5 text-sm leading-relaxed text-slate-300">
            <li>Never search random search-engine ads for bank customer care numbers.</li>
            <li>Use only the toll-free number on the reverse of your card, monthly statement, or official bank app.</li>
            <li>Ask for a written dispute reference number when reporting unauthorized debit transactions.</li>
            <li>If your SIM suddenly loses signal unexpectedly, contact your telecom provider immediately to rule out SIM swap fraud.</li>
          </ul>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0B1324] p-6 space-y-4">
          <div className="flex items-center gap-2 text-emerald-400 font-semibold">
            <Lock className="h-5 w-5" />
            <h2>Account Security Recovery</h2>
          </div>
          <ul className="space-y-2.5 text-sm leading-relaxed text-slate-300">
            <li>Change passwords for your primary email first, then banking, UPI, and social media accounts from a clean device.</li>
            <li>Enable Two-Factor Authentication using an authenticator app or passkey.</li>
            <li>Sign out of all active sessions on Google, WhatsApp, Instagram, and email settings.</li>
            <li>Warn family and close contacts if your social account was hijacked so they do not send money to impersonators.</li>
          </ul>
        </div>
      </section>
    </div>
  );
}
