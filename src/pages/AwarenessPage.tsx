import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Search } from 'lucide-react';
import { ImageWithFallback } from '../components/ImageWithFallback.tsx';
import type { SafetyTip } from '../types/index.ts';

export function AwarenessPage() {
  const [tips, setTips] = useState<SafetyTip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/safety-tips')
      .then(async (r) => {
        if (!r.ok) throw new Error('Could not load safety guides.');
        return r.json();
      })
      .then((data) => {
        if (active) {
          const list = (data.tips || []) as SafetyTip[];
          setTips(list);
          if (list.length > 0) setExpandedId(list[0].id);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load guides.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(tips.map((t) => t.category)));
    return ['All', ...unique];
  }, [tips]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tips.filter((tip) => {
      const matchesCat = category === 'All' || tip.category === category;
      const matchesQ =
        !q ||
        tip.title.toLowerCase().includes(q) ||
        tip.summary.toLowerCase().includes(q) ||
        tip.category.toLowerCase().includes(q) ||
        tip.content.toLowerCase().includes(q);
      return matchesCat && matchesQ;
    });
  }, [tips, category, query]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 space-y-12">
      {/* Header */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center border-b border-slate-800/80 pb-10">
        <div className="lg:col-span-7 space-y-3">
          <p className="text-sm font-medium text-blue-400">Safety Awareness Library</p>
          <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Practical cyber defense guides
          </h1>
          <p className="text-base leading-relaxed text-slate-300 max-w-xl">
            Clear, actionable playbooks covering phishing, identity theft, UPI scams, social media hacking, online shopping fraud, fake job offers, password hygiene, and two-factor authentication.
          </p>
        </div>
        <div className="overflow-hidden rounded-xl border border-slate-800/80 lg:col-span-5">
          <ImageWithFallback
            src="/src/assets/images/awareness_security_editorial_1798175303747.jpg"
            alt="Modern glass security operations gallery at blue hour"
            title="Safety Awareness"
            className="h-56 w-full object-cover"
          />
        </div>
      </section>

      {/* Search & Category Filter */}
      <div className="space-y-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search guides (for example: Aadhaar, OTP, password)…"
            className="h-11 w-full rounded-md border border-slate-700 bg-[#0B1324] pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                category === cat
                  ? 'border-blue-500 bg-blue-600 text-white'
                  : 'border-slate-800 bg-[#0B1324] text-slate-300 hover:border-slate-600 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Guides Accordion List */}
      {loading ? (
        <div className="rounded-xl border border-slate-800/80 bg-[#0B1324] p-10 text-center text-sm text-slate-400">
          Loading safety awareness guides…
        </div>
      ) : error ? (
        <div className="rounded-xl border border-rose-500/30 bg-rose-950/20 p-6 text-sm text-rose-200">
          {error}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-800/80 bg-[#0B1324] p-10 text-center text-sm text-slate-400">
          No safety guides match your search filter.
        </div>
      ) : (
        <div className="divide-y divide-slate-800/80 rounded-xl border border-slate-800/80 bg-[#0B1324]">
          {filtered.map((tip) => {
            const expanded = expandedId === tip.id;
            return (
              <article key={tip.id} className="p-6">
                <button
                  type="button"
                  onClick={() => setExpandedId(expanded ? null : tip.id)}
                  className="flex w-full items-start justify-between gap-4 text-left cursor-pointer"
                >
                  <div className="space-y-1.5">
                    <p className="text-xs text-slate-400">
                      {tip.category} <span aria-hidden="true">·</span> {tip.severity}
                    </p>
                    <h2 className="text-lg font-semibold text-white">{tip.title}</h2>
                    <p className="text-sm text-slate-300">{tip.summary}</p>
                  </div>
                  {expanded ? (
                    <ChevronUp className="h-5 w-5 shrink-0 text-slate-400 mt-1" />
                  ) : (
                    <ChevronDown className="h-5 w-5 shrink-0 text-slate-400 mt-1" />
                  )}
                </button>

                {expanded && (
                  <div className="mt-5 space-y-5 border-t border-slate-800/70 pt-5">
                    <p className="text-sm leading-relaxed text-slate-300 max-w-3xl">
                      {tip.content}
                    </p>
                    {Array.isArray(tip.checklist) && tip.checklist.length > 0 && (
                      <div className="space-y-2.5">
                        <h3 className="text-sm font-semibold text-white">Action Checklist</h3>
                        <ul className="space-y-2 text-sm text-slate-300">
                          {tip.checklist.map((item, idx) => (
                            <li key={idx} className="flex items-start gap-2.5">
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
