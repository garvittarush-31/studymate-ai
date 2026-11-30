import { AlertCircle } from "lucide-react";

export function Logo({ className = "" }) {
  return (
    <span className={`inline-flex items-center gap-2 font-display text-lg font-extrabold text-graphite ${className}`}>
      <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="7" fill="#8E1B2E" />
        <rect x="7" y="17" width="18" height="6" rx="1.5" fill="#F5F5F6" />
        <path d="M9 11h14M9 15h10" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      StudyMate
    </span>
  );
}

export function Spinner({ className = "h-5 w-5" }) {
  return (
    <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.2" strokeWidth="3" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function PageLoader() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center text-ink" role="status" aria-label="Loading">
      <Spinner className="h-8 w-8" />
    </div>
  );
}

export function ErrorNote({ children }) {
  if (!children) return null;
  return (
    <div role="alert" className="flex items-start gap-2 rounded-lg border border-pen/30 bg-pen-soft px-3.5 py-2.5 text-sm text-pen">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </div>
  );
}

export function SubjectTag({ children }) {
  return (
    <span className="inline-block rounded-md bg-ink-soft px-2 py-0.5 text-xs font-bold text-ink">{children}</span>
  );
}

export function ScoreBadge({ value }) {
  if (value === null || value === undefined) return <span className="text-sm text-muted">Not attempted</span>;
  const tone = value >= 75 ? "bg-ok-soft text-ok" : value >= 50 ? "bg-hl/15 text-hl" : "bg-pen-soft text-pen";
  return <span className={`rounded-md px-2 py-0.5 text-sm font-bold tabular-nums ${tone}`}>{value}%</span>;
}

export function PageHeader({ title, subtitle, action }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-extrabold text-graphite sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-2 max-w-xl text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
