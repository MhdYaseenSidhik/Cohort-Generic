import { FlaskConical, TrendingUp } from "lucide-react";

/** Fixed labels so a backtest is never mistaken for a forecast. */
export function BacktestTag({ children }: { children?: string }) {
  return (
    <span className="tag tag--backtest">
      <FlaskConical size={14} aria-hidden />
      {children ?? "Backtest on 2025 (not a forecast)"}
    </span>
  );
}
export function ForecastTag({ children }: { children?: string }) {
  return (
    <span className="tag tag--forecast">
      <TrendingUp size={14} aria-hidden />
      {children ?? "Forecast"}
    </span>
  );
}

export function ChartKey({ items }: { items: { label: string; kind: "line" | "band" | "shutdown" | "tick" | "backtest" | "actual" | "plan" | "po" }[] }) {
  return (
    <div className="legend" aria-label="Chart key">
      {items.map((i) => (
        <span key={i.label}>
          <i className={`swatch swatch--${i.kind}`} aria-hidden />
          {i.label}
        </span>
      ))}
    </div>
  );
}

export function PlantHead({ plant, name }: { plant: string; name: string }) {
  return (
    <div className="plant-head">
      <span className={`dot ${plant === "HZL_DEMO_01" ? "dot--p1" : "dot--p2"}`} aria-hidden />
      <strong>{name}</strong>
      <span className="muted">{plant}</span>
    </div>
  );
}
