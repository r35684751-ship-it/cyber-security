import { useState, type ReactNode } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Info,
  Menu,
  Phone,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import type { AppRoute } from '../types/index.ts';

interface LayoutProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  children: ReactNode;
}

const PRIMARY_NAV: Array<{ label: string; route: AppRoute }> = [
  { label: 'Link Checker', route: 'link-checker' },
  { label: 'Messages', route: 'message-detector' },
  { label: 'UPI Safety', route: 'upi-safety' },
  { label: 'Awareness', route: 'awareness' },
  { label: 'Report', route: 'report' },
];

export function Layout({ route, onNavigate, children }: LayoutProps) {
  const { user, isAdmin, toasts, dismissToast } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const go = (target: AppRoute) => {
    setMobileOpen(false);
    onNavigate(target);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#060B16] text-slate-100">
      {/* Top Bar Contract: strictly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#060B16]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            type="button"
            onClick={() => go('home')}
            className="text-lg font-semibold tracking-tight text-white hover:text-blue-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-500"
          >
            CyberRakshak
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300"
          >
            {PRIMARY_NAV.map((item) => {
              const active = route === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => go(item.route)}
                  className={`relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-500 ${
                    active ? 'text-white' : 'text-slate-300'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-blue-500" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => go(user ? 'dashboard' : 'auth')}
              className="hidden md:inline-flex items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
            >
              {user ? 'Dashboard' : 'Sign In'}
            </button>
            <button
              type="button"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex md:hidden items-center justify-center rounded-md border border-slate-800 p-2 text-slate-200 hover:bg-slate-900 cursor-pointer min-h-[44px] min-w-[44px]"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile navigation drawer */}
        {mobileOpen && (
          <div className="md:hidden border-t border-slate-800/80 bg-[#080F1E] px-4 py-4">
            <div className="flex flex-col gap-1">
              {[
                { label: 'Home', route: 'home' as AppRoute },
                ...PRIMARY_NAV,
                { label: 'AI Assistant', route: 'assistant' as AppRoute },
                { label: 'Emergency Help', route: 'emergency' as AppRoute },
                ...(user
                  ? [
                      { label: 'Dashboard', route: 'dashboard' as AppRoute },
                      { label: 'Profile', route: 'profile' as AppRoute },
                    ]
                  : [{ label: 'Sign In / Sign Up', route: 'auth' as AppRoute }]),
                ...(isAdmin ? [{ label: 'Admin Console', route: 'admin' as AppRoute }] : []),
              ].map((item) => (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => go(item.route)}
                  className={`flex min-h-[44px] items-center rounded-md px-3 text-left text-sm font-medium transition-colors cursor-pointer ${
                    route === item.route
                      ? 'bg-blue-600/15 text-white'
                      : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Quiet Institutional Footer */}
      <footer className="border-t border-slate-800/80 bg-[#050A14]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
            <div className="md:col-span-1 space-y-3">
              <button
                type="button"
                onClick={() => go('home')}
                className="text-lg font-semibold text-white cursor-pointer"
              >
                CyberRakshak
              </button>
              <p className="text-sm text-slate-400 leading-relaxed">
                Your Digital Safety Shield. Practical tools and guidance to prevent phishing, scam messages, and payment fraud.
              </p>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-200">Prevention Tools</h3>
              <ul className="space-y-2 text-sm text-slate-400">
                <li>
                  <button type="button" onClick={() => go('link-checker')} className="hover:text-white cursor-pointer">
                    AI Scam Link Checker
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => go('message-detector')} className="hover:text-white cursor-pointer">
                    Fake Message Detector
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => go('upi-safety')} className="hover:text-white cursor-pointer">
                    UPI Fraud Protection
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => go('assistant')} className="hover:text-white cursor-pointer">
                    AI Cyber Assistant
                  </button>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-200">Support & Account</h3>
              <ul className="space-y-2 text-sm text-slate-400">
                <li>
                  <button type="button" onClick={() => go('report')} className="hover:text-white cursor-pointer">
                    Report Cyber Crime
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => go('awareness')} className="hover:text-white cursor-pointer">
                    Safety Awareness Guides
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => go('dashboard')} className="hover:text-white cursor-pointer">
                    User Dashboard
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => go('admin')} className="hover:text-white cursor-pointer">
                    Admin Console
                  </button>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-200">Emergency Helpline (India)</h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                For financial cyber fraud, call immediately to improve chances of freezing stolen funds.
              </p>
              <div className="flex flex-col gap-2 pt-1 text-sm">
                <a
                  href="tel:1930"
                  className="inline-flex items-center gap-2 font-medium text-emerald-400 hover:text-emerald-300"
                >
                  <Phone className="h-4 w-4" />
                  <span className="tabular-nums">Call 1930 (National Helpline)</span>
                </a>
                <a
                  href="https://cybercrime.gov.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-400 hover:text-blue-300"
                >
                  cybercrime.gov.in
                </a>
              </div>
            </div>
          </div>

          <div className="mt-12 flex flex-col gap-3 border-t border-slate-800/80 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <span>© {new Date().getFullYear()} CyberRakshak · Your Digital Safety Shield</span>
            <span>AI analysis can make mistakes and does not guarantee safety or replace official authorities.</span>
          </div>
        </div>
      </footer>

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="flex items-start gap-3 rounded-lg border border-slate-700/80 bg-[#0D1628] p-3.5 text-sm text-slate-100 shadow-lg"
            >
              {toast.type === 'success' && (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
              )}
              {toast.type === 'error' && (
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
              )}
              {toast.type === 'info' && (
                <Info className="h-4 w-4 shrink-0 text-blue-400 mt-0.5" />
              )}
              <span className="flex-1 leading-snug">{toast.text}</span>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismissToast(toast.id)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
