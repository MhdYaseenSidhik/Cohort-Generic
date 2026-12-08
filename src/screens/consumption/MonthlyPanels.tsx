import { useCallback } from "react";
import { Chart, type ChartTheme } from "../../components/Chart";
import { Panel } from "../../components/Panel";
import { fmtMonth, fmtNum1, fmtQty } from "../../data/format";
import type { MonthPoint, SeasonLine } from "../../data/dailySelectors";
import { yearOnYear } from "../../data/dailySelectors";
import { tooltipBase } from "../shared/chartParts";

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function MonthlyChart({ points, unit }: { points: MonthPoint[]; unit: string }) {
  const build = useCallback(
    (t: ChartTheme) => ({
      grid: { left: 8, right: 16, top: 16, bottom: 8, containLabel: true },
      tooltip: { ...tooltipBase(t), valueFormatter: (v: number) => `${fmtQty(v)} ${unit}` },
      xAxis: { type: "category", data: points.map((p) => p.month), axisLabel: { color: t.muted, formatter: (v: string) => fmtMonth(v), hideOverlap: true }, axisLine: { lineStyle: { color: t.border } } },
      yAxis: { type: "value", name: `Quantity per month (${unit})`, nameTextStyle: { color: t.muted, align: "left" }, axisLabel: { color: t.muted, formatter: (v: number) => fmtQty(v) }, splitLine: { lineStyle: { color: t.grid } } },
      series: [{ name: "Monthly consumption", type: "bar", itemStyle: { color: t.palette[0] }, data: points.map((p) => p.qty) }],
    }),
    [points, unit],
  );
  return (
    <Panel title="Consumption by month" caption={`Total net issued quantity per calendar month, in ${unit}.`}>
      <Chart build={build} label={`Monthly consumption in ${unit}`} />
    </Panel>
  );
}

export function YearOnYear({ points, unit }: { points: MonthPoint[]; unit: string }) {
  const rows = yearOnYear(points).slice(-12);
  return (
    <Panel title="Last 12 months against the same month a year before" caption={`Quantity in ${unit}; change is (this − last year) ÷ last year for that month.`}>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Year on year change by month">
        <table className="tbl">
          <thead>
            <tr><th>Month</th><th className="num">Quantity ({unit})</th><th className="num">Same month last year ({unit})</th><th className="num">Change (%)</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.month}>
                <td>{fmtMonth(r.month)}</td>
                <td className="num">{fmtQty(r.qty)}</td>
                <td className="num">{fmtQty(r.prevYear)}</td>
                <td className={`num ${r.changePct != null && r.changePct < 0 ? "neg" : ""}`}>{r.changePct == null ? "–" : `${r.changePct > 0 ? "+" : ""}${fmtNum1(r.changePct)}%`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

export function SeasonChart({ lines }: { lines: SeasonLine[] }) {
  const multi = new Set(lines.map((l) => l.plant)).size > 1;
  const build = useCallback(
    (t: ChartTheme) => ({
      grid: { left: 8, right: 16, top: 40, bottom: 8, containLabel: true },
      legend: { top: 0, left: 0, textStyle: { color: t.muted } },
      tooltip: { ...tooltipBase(t), valueFormatter: (v: number) => (v == null ? "–" : v.toFixed(2)) },
      xAxis: { type: "category", data: MON, axisLabel: { color: t.muted }, axisLine: { lineStyle: { color: t.border } } },
      yAxis: { type: "value", scale: true, name: "Seasonal index (1.0 = average month)", nameTextStyle: { color: t.muted, align: "left" }, axisLabel: { color: t.muted }, splitLine: { lineStyle: { color: t.grid } } },
      series: lines.map((l, i) => ({
        name: `${multi ? (l.plant === "HZL_DEMO_01" ? "Plant 1 " : "Plant 2 ") : ""}${l.label}`,
        type: "line",
        showSymbol: true,
        symbolSize: 6,
        lineStyle: { width: 2, type: i % 2 ? "dashed" : "solid" },
        itemStyle: { color: t.palette[i % t.palette.length] },
        data: l.index,
        markLine: i === 0 ? { silent: true, symbol: "none", label: { show: false }, lineStyle: { color: t.border, type: "dotted" }, data: [{ yAxis: 1 }] } : undefined,
      })),
    }),
    [lines, multi],
  );
  const src = [...new Set(lines.map((l) => l.source))].join("; ");
  return (
    <Panel title="Seasonal pattern" caption={`Average of that calendar month over 2022–2025 ÷ the average month (1.0). A value of 0.7 means a month about 30% below average. Source: ${src}.`}>
      <Chart build={build} label="Seasonal index by calendar month" />
    </Panel>
  );
}
