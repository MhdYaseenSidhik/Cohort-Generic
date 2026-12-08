import { useCallback } from "react";
import { Chart, type ChartTheme } from "../../components/Chart";
import { Panel } from "../../components/Panel";
import { EmptyState, Notice } from "../../components/States";
import { fmtDate, fmtNum1, fmtQty } from "../../data/format";
import type { ShutdownEvent } from "../../data/types";
import type { DuringOutside, ShutdownEffect } from "../../data/dailySelectors";
import { tooltipBase } from "../shared/chartParts";

const pct = (r: number | null) => (r == null ? "–" : `${fmtNum1(r * 100)}%`);

export function ShutdownPanel({ effects, summary, planned, unit, plantName }: { effects: ShutdownEffect[]; summary: DuringOutside; planned: ShutdownEvent[]; unit: string; plantName: string }) {
  const build = useCallback(
    (t: ChartTheme) => ({
      grid: { left: 8, right: 16, top: 36, bottom: 8, containLabel: true },
      legend: { top: 0, left: 0, textStyle: { color: t.muted } },
      tooltip: { ...tooltipBase(t), trigger: "axis", valueFormatter: (v: number) => `${fmtQty(v)} ${unit} per day` },
      xAxis: { type: "category", data: effects.map((e) => fmtDate(e.event.start_date)), axisLabel: { color: t.muted, hideOverlap: true }, axisLine: { lineStyle: { color: t.border } } },
      yAxis: { type: "value", name: `Average per day (${unit})`, nameTextStyle: { color: t.muted, align: "left" }, axisLabel: { color: t.muted, formatter: (v: number) => fmtQty(v) }, splitLine: { lineStyle: { color: t.grid } } },
      series: [
        { name: "Days just before", type: "bar", itemStyle: { color: t.palette[0] }, data: effects.map((e) => e.beforeAvg) },
        { name: "During shutdown", type: "bar", itemStyle: { color: t.shutdownLine }, data: effects.map((e) => e.duringAvg) },
      ],
    }),
    [effects, unit],
  );
  return (
    <Panel title={`${plantName}: consumption during planned shutdowns`} caption={`Average quantity per day inside each completed shutdown against the same number of days just before it, in ${unit}.`}>
      {summary.shutdownDays ? (
        <p className="kpi__sub">
          Across all history: <strong>{fmtQty(summary.duringAvg, 1)} {unit}/day</strong> on {summary.shutdownDays} shutdown days against <strong>{fmtQty(summary.outsideAvg, 1)} {unit}/day</strong> on {fmtQty(summary.normalDays)} other days — during a shutdown consumption is <strong>{pct(summary.ratio)}</strong> of a normal day.
        </p>
      ) : null}
      {effects.length ? <Chart build={build} label={`${plantName} average daily ${unit} before and during each completed shutdown`} /> : <EmptyState title="No completed shutdown in the data">There is no shutdown with consumption history for this plant.</EmptyState>}
      {effects.length ? (
        <div className="table-wrap" tabIndex={0} role="region" aria-label={`${plantName} completed shutdowns`}>
          <table className="tbl">
            <thead>
              <tr><th>Shutdown</th><th>Dates</th><th className="num">Days</th><th className="num">Before ({unit}/day)</th><th className="num">During ({unit}/day)</th><th className="num">During as % of before</th></tr>
            </thead>
            <tbody>
              {effects.map((e) => (
                <tr key={e.event.event_id}>
                  <td>{e.event.event_id}</td>
                  <td>{fmtDate(e.event.start_date)} – {fmtDate(e.event.end_date)}</td>
                  <td className="num">{e.event.days}</td>
                  <td className="num">{fmtQty(e.beforeAvg, 1)}</td>
                  <td className="num">{fmtQty(e.duringAvg, 1)}</td>
                  <td className="num">{pct(e.ratio)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {planned.length ? (
        <Notice>
          <strong>Planned in 2026, no consumption yet:</strong> {planned.map((e) => `${e.event_id} ${fmtDate(e.start_date)} – ${fmtDate(e.end_date)} (${e.days} days)`).join("; ")}. Their effect is on the Forecast screen.
        </Notice>
      ) : null}
    </Panel>
  );
}
