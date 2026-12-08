import { useCallback } from "react";
import { Chart, type ChartTheme } from "../../components/Chart";
import { Panel } from "../../components/Panel";
import { ChartKey } from "../../components/Basis";
import { fmtDate, fmtQty } from "../../data/format";
import { flagSpans } from "../../data/dailySelectors";
import { dateRange, rolling } from "../../data/units";
import { baseAxes, shutdownArea, tooltipBase } from "../shared/chartParts";

export function DailyChart({ daily, flags, start, unit, title }: { daily: number[]; flags: string; start: string; unit: string; title: string }) {
  const build = useCallback(
    (t: ChartTheme) => {
      const dates = dateRange(start, daily.length);
      const avg = rolling(daily, 30);
      const ax = baseAxes(t, `Quantity per day (${unit})`, (v: number) => fmtQty(v));
      return {
        grid: { left: 8, right: 16, top: 36, bottom: 64, containLabel: true },
        tooltip: { ...tooltipBase(t), valueFormatter: (v: number) => `${fmtQty(v)} ${unit}` },
        ...ax,
        dataZoom: [{ type: "inside" }, { type: "slider", height: 20, bottom: 8, start: 60, end: 100, borderColor: t.border, textStyle: { color: t.muted } }],
        series: [
          { name: "Daily consumption", type: "line", showSymbol: false, lineStyle: { width: 1, opacity: 0.55 }, itemStyle: { color: t.palette[0] }, data: dates.map((d, i) => [d, daily[i]]), markArea: shutdownArea(flagSpans(flags), start, t) },
          { name: "30-day average", type: "line", showSymbol: false, lineStyle: { width: 2 }, itemStyle: { color: t.palette[2] }, data: dates.map((d, i) => [d, Math.round(avg[i] * 10) / 10]) },
        ],
      };
    },
    [daily, flags, start, unit],
  );
  return (
    <Panel title={title} caption={`Net issued quantity per day in ${unit}, ${fmtDate(start)} to ${fmtDate(dateRangeEnd(start, daily.length))}. Shaded = planned shutdown days. Drag the slider or scroll to zoom.`}>
      <ChartKey items={[{ label: "Daily consumption", kind: "line" }, { label: "30-day average", kind: "plan" }, { label: "Shutdown days", kind: "shutdown" }]} />
      <Chart build={build} label={`${title}, daily quantity in ${unit} with shutdown days shaded`} className="chart--tall" />
    </Panel>
  );
}
const dateRangeEnd = (start: string, n: number): string => dateRange(start, n)[n - 1];
