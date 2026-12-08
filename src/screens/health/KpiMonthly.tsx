import { useCallback, useState } from "react";
import { TrendingDown } from "lucide-react";
import type { KpiRow, PlantId } from "../../data/types";
import { KPI_KEYS, kpiSeries, latestKpi, type KpiKey } from "../../data/selectors";
import { fmtInrCompact, fmtInrFull, fmtMonth, fmtNum1, fmtQty, PLANT_NAME } from "../../data/format";
import { Chart, type ChartTheme } from "../../components/Chart";
import { Kpi } from "../../components/Kpi";
import { Panel } from "../../components/Panel";
import { TrendFlag } from "../../components/Badges";
import { EmptyState } from "../../components/States";

const fmt = (k: KpiKey, v: number | null): string => {
  if (v == null) return "–";
  if (k === "gross_inventory_value_inr") return fmtInrCompact(v);
  if (k === "stockout_lines") return fmtQty(v);
  return fmtNum1(v);
};
const UNIT: Record<KpiKey, string> = {
  inventory_turnover: "x per year",
  days_of_cover: "days",
  stockout_lines: "lines",
  critical_spare_availability_pct: "%",
  gross_inventory_value_inr: "",
};
const WORSE_NAME: Record<string, string> = Object.fromEntries(KPI_KEYS.map((k) => [k.key, k.label]));

export function KpiMonthly({ rows, plants, trendRules }: { rows: KpiRow[]; plants: PlantId[]; trendRules: Record<string, string> }) {
  const [sel, setSel] = useState<KpiKey>("days_of_cover");
  const meta = KPI_KEYS.find((k) => k.key === sel)!;

  const build = useCallback(
    (t: ChartTheme) => {
      const series = plants.map((p, i) => {
        const s = kpiSeries(rows, p).filter((r) => r[sel] != null);
        return {
          name: PLANT_NAME[p],
          type: "line",
          showSymbol: false,
          lineStyle: { width: 2 },
          itemStyle: { color: p === "HZL_DEMO_01" ? t.palette[0] : t.palette[1] },
          data: s.map((r) => [r.month, r[sel]]),
          z: i,
        };
      });
      return {
        grid: { left: 8, right: 16, top: 40, bottom: 8, containLabel: true },
        legend: { top: 0, left: 0, textStyle: { color: t.muted } },
        tooltip: {
          trigger: "axis",
          backgroundColor: t.surface,
          borderColor: t.border,
          textStyle: { color: t.text },
          valueFormatter: (v: number) => (sel === "gross_inventory_value_inr" ? fmtInrFull(v) : fmtNum1(v)),
        },
        xAxis: { type: "category", axisLabel: { color: t.muted, formatter: (v: string) => fmtMonth(v) }, axisLine: { lineStyle: { color: t.border } } },
        yAxis: {
          type: "value",
          scale: sel !== "stockout_lines",
          name: `${meta.label}${UNIT[sel] ? ` (${UNIT[sel]})` : " (₹)"}`,
          nameTextStyle: { color: t.muted, align: "left" },
          axisLabel: { color: t.muted, formatter: (v: number) => (sel === "gross_inventory_value_inr" ? fmtInrCompact(v).replace("₹ ", "") : fmtNum1(v)) },
          splitLine: { lineStyle: { color: t.grid } },
        },
        series,
      };
    },
    [rows, plants, sel, meta.label],
  );

  const latest = plants.map((p) => ({ p, row: latestKpi(rows, p) })).filter((x): x is { p: PlantId; row: KpiRow } => !!x.row);
  if (!latest.length) return <EmptyState title="No monthly KPIs for this plant" />;
  const month = latest[0].row.month;

  return (
    <div className="stack">
      {latest.map(({ p, row }) => (
        <div key={p} className="stack" style={{ gap: "var(--space-3)" }}>
          <div className="plant-head">
            <span className={`dot ${p === "HZL_DEMO_01" ? "dot--p1" : "dot--p2"}`} aria-hidden />
            <strong>{PLANT_NAME[p]}</strong>
            <span className="muted">latest month {fmtMonth(row.month)}</span>
            {row.worsening_kpis.length ? (
              <span className="badge badge--worse">
                <TrendingDown size={14} aria-hidden />
                Worsening: {row.worsening_kpis.map((k) => WORSE_NAME[k] ?? k).join(", ")}
              </span>
            ) : (
              <span className="badge badge--ok">No KPI worsened this month</span>
            )}
          </div>
          <div className="grid grid--kpi5">
            {KPI_KEYS.map((k) => (
              <Kpi
                key={k.key}
                label={k.label}
                value={fmt(k.key, row[k.key])}
                unit={UNIT[k.key]}
                sub={k.key === "gross_inventory_value_inr" && row[k.key] != null ? fmtInrFull(row[k.key]) : undefined}
                foot={<TrendFlag trend={row[k.trend]} />}
                pressed={sel === k.key}
                onClick={() => setSel(k.key)}
              />
            ))}
          </div>
        </div>
      ))}
      <Panel
        title={`${meta.label} by month`}
        caption={`Plant level, ${plants.map((p) => PLANT_NAME[p]).join(" and ")}, Dec 22 – ${fmtMonth(month)}. Source values, not added or averaged. Rule: ${trendRules[sel] ?? "–"}; a change within 1% counts as flat. Earlier months are empty in the source.`}
      >
        <Chart build={build} label={`${meta.label} by month for ${plants.map((p) => PLANT_NAME[p]).join(" and ")}`} />
      </Panel>
    </div>
  );
}
