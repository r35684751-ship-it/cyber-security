import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import type { RiskLevel } from '../types/index.ts';

interface RiskDisplayProps {
  level: RiskLevel;
  score: number;
  labelPrefix?: string;
}

export function getRiskTextColor(level: RiskLevel): string {
  if (level === 'High') return 'text-rose-400';
  if (level === 'Medium') return 'text-amber-400';
  return 'text-emerald-400';
}

export function getRiskBarColor(level: RiskLevel): string {
  if (level === 'High') return 'bg-rose-500';
  if (level === 'Medium') return 'bg-amber-400';
  return 'bg-emerald-500';
}

export function RiskIndicator({ level, score, labelPrefix = 'Risk Level' }: RiskDisplayProps) {
  const Icon =
    level === 'High' ? ShieldAlert : level === 'Medium' ? AlertTriangle : CheckCircle2;
  const color = getRiskTextColor(level);
  const barColor = getRiskBarColor(level);
  const clamped = Math.min(100, Math.max(0, score));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className={`flex items-center gap-2 font-semibold ${color}`}>
          <Icon className="h-5 w-5 shrink-0" strokeWidth={1.75} />
          <span>
            {labelPrefix}: {level}
          </span>
        </div>
        <span className="font-mono text-sm tabular-nums text-slate-300">
          Score {clamped} / 100
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800/90">
        <div
          className={`h-full rounded-full transition-transform duration-300 ease-out origin-left ${barColor}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
