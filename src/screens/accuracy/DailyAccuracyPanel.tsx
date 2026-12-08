import { useCallback } from "react";
import { Chart, type ChartTheme } from "../../components/Chart";
import { Panel } from "../../components/Panel";
import { BacktestTag, ChartKey } from "../../components/Basis";
import { Kpi } from "../../components/Kpi";
import { fmtDate, fmtNum1, fmtQty } from "../../data/format";
import type { DailyAccuracy } from "../../data/dailySelectors";
import { flagSpans } from "../../data/dailySelectors";
import { dateRange } from "../../data/units";
import { baseAxes, shutdownArea, tooltipBase } from "../shared/chartParts";

export function AccuracyKpis({ rows }: { rows: DailyAccuracy[] }) {
  return (
    <div className="grid grid--kpi" data-testid="daily-accuracy">
      {rows.map((r, i) => (
        <Kpi
          key={r.unit}
          hero={i === 0}
          label={`Daily error (WAPE), ${r.unit}`}
          value={r.wapePct == null ? "–" : `${fmtNum1(r.wapePct)}%`}
          sub={`Bias ${r.biasPct == null ? "–" : `${r.biasPct > 0 ? "+" : ""}${fmtNum1(r.biasPct)}%`} · actual inside the 80% band on ${fmtNum1(r.coveragePct)}% of ${fmtQty(r.seriesDays)} material-days (${r.materials} materials)`}
        />
      ))}
    </div>
  );
}

export function BacktestChart({ title, start, actual, predicted, low, high, flags, unit }: { title: string; start: string; actual: number[]; predicted: number[]; low?: number[]; high?: number[]; flags: number[]; unit: string }) {
  const band = !!low && !!high;
  const build = useCallback(
    (t: ChartTheme) => {
      const dates = dateRange(start, actual.length);
      const ax = baseAxes(t, `Quantity per day (${unit})`, (v: number) => fmtQty(v));
      const series: unknown[] = [];
      if (band) {
        series.push(
          { name: "Low", type: "line", showSymbol: false, lineStyle: { width: 0 }, stack: "band", data: dates.map((d, i) => [d, low![i]]) },
          { name: "Range (80% band)", type: "line", showSymbol: false, lineStyle: { width: 0 }, stack: "band", areaStyle: { color: t.backtestBand }, data: dates.map((d, i) => [d, Math.max(0, high![i] - low![i])]), tooltip: { show: false } },
        );
      }
      series.push(
        { name: "Actual", type: "line", showSymbol: false, lineStyle: { width: 1.5 }, itemStyle: { color: t.actual }, data: dates.map((d, i) => [d, actual[i]]), markArea: shutdownArea(flagSpans(flags), start, t) },
        { name: "Backtest prediction", type: "line", showSymbol: false, lineStyle: { width: 2, type: "dashed" }, itemStyle: { color: t.backtestLine }, data: dates.map((d, i) => [d, predicted[i]]) },
      );
      return {
        grid: { left: 8, right: 16, top: 36, bottom: 64, containLabel: true },
        tooltip: { ...tooltipBase(t), valueFormatter: (v: number) => `${fmtQty(v, 1)} ${unit}` },
        ...ax,
        dataZoom: [{ type: "inside" }, { type: "slider", height: 20, bottom: 8, borderColor: t.border, textStyle: { color: t.muted } }],
        series,
      };
    },
    [start, actual, predicted, low, high, flags, unit, band],
  );
  return (
    <Panel title={title} caption={`Day by day, 2025: what was consumed against what the model predicted without seeing 2025. ${band ? "Band = 10th–90th percentile for this one material." : "Bands are shown for one material only (bounds of different materials are never added)."} Shaded = 2025 shutdown days.`} actions={<BacktestTag>{`Backtest ${fmtDate(start)} – ${fmtDate(dateRange(start, actual.length)[actual.length - 1])}`}</BacktestTag>}>
      <ChartKey items={[{ label: "Actual consumption", kind: "actual" }, { label: "Backtest prediction", kind: "backtest" }, ...(band ? [{ label: "Range (80% band)", kind: "band" as const }] : []), { label: "Shutdown days", kind: "shutdown" }]} />
      <Chart build={build} label={`${title}: actual and backtest prediction in ${unit}`} className="chart--tall" />
    </Panel>
  );
}
