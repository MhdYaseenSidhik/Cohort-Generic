import type { ReactNode } from "react";
import { AlertTriangle, Inbox, Info } from "lucide-react";

export function LoadingKpis({ n = 4 }: { n?: number }) {
  return (
    <div className="grid grid--kpi" aria-busy="true" aria-label="Loading figures">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="skel skel--kpi" />
      ))}
    </div>
  );
}
export function LoadingChart() {
  return <div className="skel skel--chart" aria-busy="true" aria-label="Loading chart" />;
}
export function LoadingTable({ rows = 6 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading table" style={{ display: "flex", flexDirection: "column", gap: "var(--space-1)" }}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skel skel--row" />
      ))}
    </div>
  );
}

export function ErrorState({ what, error, onRetry }: { what: string; error: string; onRetry: () => void }) {
  return (
    <div className="panel state state--error" role="alert">
      <AlertTriangle size={20} className="state__icon" aria-hidden />
      <p className="state__title">Could not load {what}</p>
      <p>{error}. The other panels still work.</p>
      <button type="button" className="btn" onClick={onRetry}>
        Retry
      </button>
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="state">
      <Inbox size={20} className="state__icon" aria-hidden />
      <p className="state__title">{title}</p>
      {children ? <p>{children}</p> : null}
      {action}
    </div>
  );
}

export function Notice({ children, warn }: { children: ReactNode; warn?: boolean }) {
  return (
    <div className={`notice ${warn ? "notice--warn" : ""}`} role="note">
      {warn ? <AlertTriangle size={16} aria-hidden /> : <Info size={16} aria-hidden />}
      <div>{children}</div>
    </div>
  );
}
