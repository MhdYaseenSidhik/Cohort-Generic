import { Archive, CircleCheck, OctagonAlert, PauseCircle, Turtle, TriangleAlert, ArrowDown, ArrowUp, Minus } from "lucide-react";
import type { Trend, Urgency } from "../data/types";
import type { StockClass } from "../data/selectors";

const U: Record<Urgency, { label: string; cls: string; Icon: typeof OctagonAlert }> = {
  CRITICAL: { label: "Critical", cls: "badge--critical", Icon: OctagonAlert },
  HIGH: { label: "High", cls: "badge--high", Icon: TriangleAlert },
  MEDIUM: { label: "Medium", cls: "badge--medium", Icon: TriangleAlert },
  LOW: { label: "Low", cls: "badge--low", Icon: CircleCheck },
};
export function UrgencyBadge({ urgency }: { urgency: Urgency }) {
  const { label, cls, Icon } = U[urgency];
  return (
    <span className={`badge ${cls}`}>
      <Icon size={14} strokeWidth={1.75} aria-hidden />
      {label}
    </span>
  );
}

const C: Record<StockClass, { label: string; cls: string; Icon: typeof Turtle }> = {
  SLOW_MOVING: { label: "Slow-moving", cls: "badge--slow", Icon: Turtle },
  NON_MOVING: { label: "Non-moving", cls: "badge--nonmoving", Icon: PauseCircle },
  OBSOLETE: { label: "Obsolete", cls: "badge--obsolete", Icon: Archive },
};
export const CLASS_LABEL: Record<StockClass, string> = { SLOW_MOVING: "Slow-moving", NON_MOVING: "Non-moving", OBSOLETE: "Obsolete" };
export function ClassBadge({ cls }: { cls: StockClass }) {
  const { label, cls: c, Icon } = C[cls];
  return (
    <span className={`badge ${c}`}>
      <Icon size={14} strokeWidth={1.75} aria-hidden />
      {label}
    </span>
  );
}

/** Trend flag coloured by good/bad, never by up/down. */
export function TrendFlag({ trend }: { trend: Trend }) {
  if (trend === "worse")
    return (
      <span className="trend trend--worse">
        <ArrowDown size={14} aria-hidden />
        Worse than last month
      </span>
    );
  if (trend === "better")
    return (
      <span className="trend trend--better">
        <ArrowUp size={14} aria-hidden />
        Better than last month
      </span>
    );
  if (trend === "flat")
    return (
      <span className="trend trend--flat">
        <Minus size={14} aria-hidden />
        Flat vs last month
      </span>
    );
  return <span className="trend trend--flat">No trend in the data</span>;
}
