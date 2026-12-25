import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Loader2,
  Send,
  Shield,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { authFetch, optionalAuthFetch } from '../lib/supabase.ts';
import type { ChatMessage } from '../types/index.ts';

const SUGGESTED_QUESTIONS = [
  'How can I identify a fake website?',
  'What should I do after UPI fraud?',
  'Someone is asking for my OTP. What should I do?',
  'How can I protect my Instagram account?',
];

export function AssistantPage() {
  const { user, notify } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [saveHistory, setSaveHistory] = useState(true);
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  const loadHistory = useCallback(async () => {
    if (!user) {
      setMessages([]);
      return;
    }
    setHistoryLoading(true);
    try {
      const res = await authFetch('/api/chat/history');
      if (res.ok) {
        const data = (await res.json()) as { messages: ChatMessage[] };
        setMessages(data.messages || []);
      }
    } catch {
      // ignore
    } finally {
      setHistoryLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading]);

  const askQuestion = async (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (!question || loading) return;

    setError('');
    setInput('');
    const nextHistory = [...messages, { role: 'user' as const, content: question }];
    setMessages(nextHistory);
    setLoading(true);

    try {
      const res = await optionalAuthFetch('/api/chat', {
        method: 'POST',
        body: JSON.stringify({
          question,
          saveHistory,
          history: messages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to get response from AI Cyber Assistant.');
      }
      setMessages((prev) => [...prev, { role: 'assistant', content: data.answer }]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Assistant request failed.';
      setError(msg);
      notify('error', msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    askQuestion(input);
  };

  const handleClear = async () => {
    if (user) {
      try {
        await authFetch('/api/chat/history', { method: 'DELETE' });
      } catch {
        notify('error', 'Could not clear saved conversation.');
        return;
      }
    }
    setMessages([]);
    setError('');
    notify('info', 'Conversation cleared.');
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-6">
        <div className="space-y-2">
          <p className="text-sm font-medium text-blue-400">Guidance & Education</p>
          <h1 className="text-3xl font-semibold tracking-tight text-white">
            AI Cyber Assistant
          </h1>
          <p className="text-sm text-slate-300 max-w-2xl">
            Ask cybersecurity questions about phishing, UPI fraud, OTP scams, password hygiene, and social media account recovery. Never share real OTPs, PINs, or passwords.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          {user && (
            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={saveHistory}
                onChange={(e) => setSaveHistory(e.target.checked)}
                className="h-4 w-4 rounded border-slate-600 bg-[#080F1E] accent-blue-600"
              />
              <span>Save chat history</span>
            </label>
          )}
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-300 hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Chat
            </button>
          )}
        </div>
      </div>

      {/* Chat Viewport */}
      <div className="flex min-h-[420px] max-h-[600px] flex-col rounded-xl border border-slate-800/90 bg-[#0B1324]">
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {historyLoading ? (
            <div className="py-12 text-center text-sm text-slate-400">
              Loading saved conversation…
            </div>
          ) : messages.length === 0 ? (
            <div className="space-y-6 py-6">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-blue-600/20 text-blue-400">
                  <Shield className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-white">CyberRakshak Assistant</p>
                  <p className="text-sm leading-relaxed text-slate-300 max-w-xl">
                    Ask how to verify a suspicious message, respond after accidental payment, or lock down compromised accounts. Choose a starter question below or type your own.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => askQuestion(q)}
                    className="rounded-lg border border-slate-800 bg-[#080F1E] p-4 text-left text-sm text-slate-200 hover:border-blue-500/60 hover:text-white transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-lg px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-800 bg-[#080F1E] text-slate-200'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="flex items-center gap-2 text-sm text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
              <span>Preparing cybersecurity guidance…</span>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-md border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Input */}
        <form
          onSubmit={handleSubmit}
          className="border-t border-slate-800/80 p-4 flex items-center gap-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a cybersecurity question…"
            className="h-11 flex-1 rounded-md border border-slate-700 bg-[#080F1E] px-4 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex h-11 items-center gap-2 rounded-md bg-blue-600 px-5 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50 transition-colors cursor-pointer shrink-0"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>

      <p className="text-xs leading-relaxed text-slate-400">
        AI guidance can make mistakes and is provided for educational awareness. For active financial cyber fraud in India, call <strong className="text-slate-200">1930</strong> immediately and file a report at{' '}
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
  );
}
