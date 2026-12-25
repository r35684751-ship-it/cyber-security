import { useEffect, useState } from 'react';
import {
  ArrowRight,
  ExternalLink,
  Link2,
  MessageSquareWarning,
  Phone,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { ImageWithFallback } from '../components/ImageWithFallback.tsx';
import type { AppRoute, SafetyTip } from '../types/index.ts';

interface HomePageProps {
  onNavigate: (route: AppRoute) => void;
}

interface PublicStats {
  linkChecks: number;
  messageChecks: number;
  reportsSubmitted: number;
  safetyGuides: number;
}

const THREATS = [
  {
    number: '01',
    title: 'Phishing & Fake Websites',
    summary:
      'Spoofed banking, courier, and government portals steal passwords and card details through urgent SMS and email links.',
    actionLabel: 'Check a Link',
    route: 'link-checker' as AppRoute,
  },
  {
    number: '02',
    title: 'UPI & Instant Payment Fraud',
    summary:
      'Collect requests disguised as refunds, fake QR codes, and altered payment screenshots drain accounts when a PIN is entered.',
    actionLabel: 'Explore UPI Safety',
    route: 'upi-safety' as AppRoute,
  },
  {
    number: '03',
    title: 'OTP, KYC & Job Scams',
    summary:
      'WhatsApp and SMS messages impersonate banks, employers, or utility officers to harvest OTPs and upfront registration fees.',
    actionLabel: 'Scan a Message',
    route: 'message-detector' as AppRoute,
  },
  {
    number: '04',
    title: 'Account Takeover & Identity Theft',
    summary:
      'Reused passwords and shared verification codes let attackers hijack WhatsApp, Instagram, and email accounts to target contacts.',
    actionLabel: 'Read Prevention Guides',
    route: 'awareness' as AppRoute,
  },
];

export function HomePage({ onNavigate }: HomePageProps) {
  const [stats, setStats] = useState<PublicStats>({
    linkChecks: 0,
    messageChecks: 0,
    reportsSubmitted: 0,
    safetyGuides: 8,
  });
  const [tips, setTips] = useState<SafetyTip[]>([]);

  useEffect(() => {
    let active = true;
    fetch('/api/public-stats')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data) setStats(data);
      })
      .catch(() => {});

    fetch('/api/safety-tips')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.tips)) {
          setTips(data.tips.slice(0, 4));
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="bg-[#060B16]">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-800/70">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-stretch gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:gap-14 lg:px-8 lg:py-24">
          <div className="flex flex-col justify-center lg:col-span-7 animate-fade-up">
            <p className="text-sm font-medium text-blue-400">
              CyberRakshak · Your Digital Safety Shield
            </p>
            <h1 className="mt-4 max-w-2xl text-4xl font-semibold tracking-tight text-white sm:text-5xl lg:text-[3.5rem] lg:leading-[1.08]">
              Stay Safe. Stay Smart. Stay Cyber Protected.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Prevent phishing, fake message scams, and UPI fraud before any loss occurs. Inspect suspicious URLs passively, analyze scam texts with AI, file trackable cyber incident reports, and follow immediate recovery steps.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Get Started
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('link-checker')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-slate-700 bg-[#0B1324] px-5 py-2.5 text-sm font-medium text-slate-100 hover:border-blue-500/70 hover:bg-[#101C34] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Link2 className="h-4 w-4 text-blue-400" />
                Check Suspicious Link
              </button>
              <button
                type="button"
                onClick={() => onNavigate('report')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-slate-800 px-5 py-2.5 text-sm font-medium text-slate-200 hover:border-slate-600 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Report Cyber Crime
              </button>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-400">
              <span>AI-assisted pattern screening</span>
              <span aria-hidden="true">·</span>
              <span>Links are never opened automatically</span>
              <span aria-hidden="true">·</span>
              <span>Helpline 1930 (India)</span>
            </div>
          </div>

          <div className="relative lg:col-span-5">
            <div className="relative h-full min-h-[300px] overflow-hidden rounded-xl border border-slate-800/80 bg-[#070D1B]">
              <ImageWithFallback
                src="/src/assets/images/hero_cyber_shield_1798175299552.jpg"
                alt="Translucent geometric glass shield symbolizing digital protection"
                title="CyberRakshak Shield"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#060B16]/90 via-transparent to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6">
                <p className="text-xs font-medium text-emerald-400">Passive Defense Principle</p>
                <p className="mt-1 text-sm text-slate-200">
                  Verify every unexpected payment request, KYC alert, or login link before taking action.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Statistics Strip (Real live platform counts + clear context) */}
      <section className="border-b border-slate-800/70 bg-[#080F1E]">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
            <div className="space-y-1">
              <p className="font-mono text-2xl font-semibold tabular-nums text-white sm:text-3xl">
                {stats.linkChecks}
              </p>
              <p className="text-sm text-slate-400">URLs screened on platform</p>
            </div>
            <div className="space-y-1">
              <p className="font-mono text-2xl font-semibold tabular-nums text-white sm:text-3xl">
                {stats.messageChecks}
              </p>
              <p className="text-sm text-slate-400">Scam messages analyzed</p>
            </div>
            <div className="space-y-1">
              <p className="font-mono text-2xl font-semibold tabular-nums text-white sm:text-3xl">
                {stats.reportsSubmitted}
              </p>
              <p className="text-sm text-slate-400">Cyber reports logged</p>
            </div>
            <div className="space-y-1">
              <p className="font-mono text-2xl font-semibold tabular-nums text-emerald-400 sm:text-3xl">
                1930
              </p>
              <p className="text-sm text-slate-400">India fraud helpline (24×7)</p>
            </div>
          </div>
        </div>
      </section>

      {/* Common Cyber Threats Section */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7 space-y-3">
            <h2 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Common threats targeting everyday users
            </h2>
            <p className="max-w-2xl text-base text-slate-300 leading-relaxed">
              Most online fraud relies on urgency, impersonation, and confusion rather than complex hacking. Knowing the patterns stops the scam early.
            </p>
          </div>
          <div className="lg:col-span-5 lg:text-right">
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="inline-flex min-h-[40px] items-center gap-2 text-sm font-medium text-blue-400 hover:text-blue-300 cursor-pointer"
            >
              Ask the AI Cyber Assistant
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Editorial Media Anchor */}
          <div className="overflow-hidden rounded-xl border border-slate-800/80 bg-[#0B1324] lg:col-span-5 flex flex-col">
            <div className="h-60 sm:h-72 overflow-hidden">
              <ImageWithFallback
                src="/src/assets/images/threat_phishing_editorial_1798175301172.jpg"
                alt="Dark metallic laptop and frosted prism symbolizing phishing inspection"
                title="Phishing & Link Defense"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex-1 p-6 flex flex-col justify-between gap-5">
              <div>
                <p className="text-xs font-medium text-blue-400">Featured Safety Tool</p>
                <h3 className="mt-2 text-xl font-semibold text-white">
                  Inspect suspicious URLs and texts safely
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">
                  Paste any link or SMS message to uncover lookalike domains, urgent manipulation phrases, and recommended protective steps—without visiting the site.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('link-checker')}
                  className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 transition-colors cursor-pointer"
                >
                  <Link2 className="h-4 w-4" />
                  Link Checker
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('message-detector')}
                  className="inline-flex items-center gap-2 rounded-md border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 hover:border-slate-500 hover:text-white transition-colors cursor-pointer"
                >
                  <MessageSquareWarning className="h-4 w-4" />
                  Message Detector
                </button>
              </div>
            </div>
          </div>

          {/* 4 Structured Threat Blocks */}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:col-span-7">
            {THREATS.map((threat) => (
              <div
                key={threat.number}
                className="flex flex-col justify-between rounded-xl border border-slate-800/80 bg-[#0B1324] p-6 transition-colors hover:border-slate-700"
              >
                <div>
                  <p className="font-mono text-xs tabular-nums text-slate-400">{threat.number}.</p>
                  <h3 className="mt-2 text-lg font-semibold text-white">{threat.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">{threat.summary}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(threat.route)}
                  className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-blue-400 hover:text-blue-300 cursor-pointer self-start"
                >
                  {threat.actionLabel}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* UPI Protection Spotlight */}
      <section className="border-y border-slate-800/70 bg-[#080F1E]">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-stretch gap-10 px-4 py-20 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="overflow-hidden rounded-xl border border-slate-800/80 lg:col-span-6">
            <ImageWithFallback
              src="/src/assets/images/upi_safety_editorial_1798175303822.jpg"
              alt="Smartphone next to frosted glass card symbolizing safe digital payments"
              title="UPI Safety"
              className="h-full min-h-[280px] w-full object-cover"
            />
          </div>
          <div className="flex flex-col justify-center lg:col-span-6 space-y-5">
            <p className="text-sm font-medium text-emerald-400">UPI Fraud Protection</p>
            <h2 className="text-3xl font-semibold tracking-tight text-white">
              Your UPI PIN sends money. It never receives money.
            </h2>
            <p className="text-base leading-relaxed text-slate-300">
              Learn how scammers exploit fake QR codes, collect requests, screen-sharing apps, and doctored payment screenshots. Test your awareness with our interactive 10-question cybersecurity quizzes.
            </p>
            <div className="grid grid-cols-1 gap-3 pt-1 text-sm text-slate-300 sm:grid-cols-2">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" />
                <span>Decline unexpected collect requests immediately</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Smartphone className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" />
                <span>Never install AnyDesk or TeamViewer for refunds</span>
              </div>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigate('upi-safety')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-500 transition-colors cursor-pointer"
              >
                Open UPI Safety & Quiz
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Safety Awareness Tips Preview */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight text-white">
              Safety awareness essentials
            </h2>
            <p className="mt-2 text-base text-slate-300">
              Concise guides curated to help you defend devices, payments, and personal identity.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('awareness')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-400 hover:text-blue-300 cursor-pointer whitespace-nowrap shrink-0"
          >
            View all guides
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-x-8 gap-y-8 border-t border-slate-800/80 pt-10 md:grid-cols-2">
          {tips.length > 0 ? (
            tips.map((tip) => (
              <div key={tip.id} className="space-y-2 border-b border-slate-800/60 pb-6">
                <p className="text-xs text-slate-400">
                  {tip.category} <span aria-hidden="true">·</span> {tip.severity}
                </p>
                <h3 className="text-lg font-semibold text-white">{tip.title}</h3>
                <p className="text-sm leading-relaxed text-slate-300">{tip.summary}</p>
              </div>
            ))
          ) : (
            <div className="md:col-span-2 text-sm text-slate-400">
              Explore all eight cyber safety modules—including Phishing, UPI Scams, Identity Theft, and Two-Factor Authentication—in our Awareness Library.
            </div>
          )}
        </div>
      </section>

      {/* Emergency Support Section */}
      <section className="border-t border-slate-800/80 bg-[#081020]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="rounded-xl border border-rose-500/25 bg-[#120E19] p-8 sm:p-10">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-8 space-y-3">
                <p className="text-sm font-medium text-rose-400">Emergency Cyber Fraud Response</p>
                <h2 className="text-2xl font-semibold text-white sm:text-3xl">
                  For financial cyber fraud in India, call 1930 immediately.
                </h2>
                <p className="max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
                  Reporting within the first hour helps banks and law enforcement freeze unauthorized transfers before funds leave the network. Submit the official complaint at{' '}
                  <a
                    href="https://cybercrime.gov.in/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-400 underline underline-offset-4 hover:text-blue-300"
                  >
                    https://cybercrime.gov.in/
                  </a>
                  .
                </p>
              </div>
              <div className="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
                <a
                  href="tel:1930"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-rose-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-rose-500 transition-colors whitespace-nowrap"
                >
                  <Phone className="h-4 w-4" />
                  Call 1930 Now
                </a>
                <button
                  type="button"
                  onClick={() => onNavigate('emergency')}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-slate-700 px-5 py-2.5 text-sm font-medium text-slate-100 hover:border-slate-500 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                >
                  Emergency Steps
                  <ExternalLink className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
