import { useCallback } from "react";
import { Chart, type ChartTheme } from "../../components/Chart";
import { Panel } from "../../components/Panel";
import { ChartKey, ForecastTag } from "../../components/Basis";
import { fmtDate, fmtQty } from "../../data/format";
import { flagSpans } from "../../data/dailySelectors";
import { addDays, dateRange } from "../../data/units";
import { baseAxes, shutdownArea, tooltipBase } from "../shared/chartParts";
import type { ReactNode } from "react";

interface Props {
  title: string;
  caption: ReactNode;
  start: string;
  mean: number[];
  /** Present only for ONE material: bounds of different materials are never added. */
  low?: number[];
  high?: number[];
  flags: number[];
  maintenance: number[];
  unit: string;
  actions?: ReactNode;
}

export function ForecastChart({ title, caption, start, mean, low, high, flags, maintenance, unit, actions }: Props) {
  const band = !!low && !!high;
  const build = useCallback(
    (t: ChartTheme) => {
      const dates = dateRange(start, mean.length);
      const ax = baseAxes(t, `Forecast per day (${unit})`, (v: number) => fmtQty(v));
      const top = Math.max(...(band ? high! : mean), 1);
      const series: unknown[] = [];
      if (band) {
        series.push(
          { name: "Low (10th percentile)", type: "line", showSymbol: false, lineStyle: { width: 0 }, stack: "band", data: dates.map((d, i) => [d, low![i]]), tooltip: { show: true } },
          { name: "Range (80% band)", type: "line", showSymbol: false, lineStyle: { width: 0 }, stack: "band", areaStyle: { color: t.forecastBand }, data: dates.map((d, i) => [d, Math.max(0, high![i] - low![i])]), tooltip: { show: false } },
        );
      }
      series.push({ name: "Forecast (mean)", type: "line", showSymbol: false, lineStyle: { width: 2 }, itemStyle: { color: t.forecastLine }, data: dates.map((d, i) => [d, mean[i]]), markArea: shutdownArea(flagSpans(flags), start, t, "Planned shutdown") });
      series.push({
        name: "Planned maintenance requirement",
        type: "scatter",
        symbol: "diamond",
        symbolSize: 7,
        itemStyle: { color: t.shutdownLine },
        data: maintenance.map((q, i) => (q > 0 ? [dates[i], 0] : null)).filter(Boolean),
        tooltip: { show: false },
      });
      return {
        grid: { left: 8, right: 16, top: 36, bottom: 64, containLabel: true },
        tooltip: {
          ...tooltipBase(t),
          formatter: (ps: { axisValue?: number; seriesName: string; value: [string | number, number]; marker: string }[]) => {
            const lead = ps.find((p) => p.seriesName === "Forecast (mean)");
            if (!lead) return "";
            const day = new Date(lead.value[0] as number).toISOString().slice(0, 10);
            const j = Math.round((Date.parse(day) - Date.parse(start)) / 86400000);
            const lines = [`<strong>${fmtDate(day)}</strong>`, `${lead.marker}Forecast ${fmtQty(mean[j], 1)} ${unit}`];
            if (band) lines.push(`Range ${fmtQty(low![j], 1)} – ${fmtQty(high![j], 1)} ${unit}`);
            if (flags[j] === 1) lines.push("Planned shutdown day");
            if (maintenance[j] > 0) lines.push("Planned maintenance requirement due");
            return lines.join("<br/>");
          },
        },
        ...ax,
        yAxis: { ...ax.yAxis, min: 0, max: Math.ceil(top * 1.08) },
        dataZoom: [{ type: "inside" }, { type: "slider", height: 20, bottom: 8, borderColor: t.border, textStyle: { color: t.muted } }],
        series,
      };
    },
    [start, mean, low, high, flags, maintenance, unit, band],
  );
  const end = addDays(start, mean.length - 1);
  return (
    <Panel title={title} caption={caption} actions={actions ?? <ForecastTag>{`Forecast ${fmtDate(start)} – ${fmtDate(end)}`}</ForecastTag>}>
      <ChartKey items={[{ label: "Forecast (daily mean)", kind: "line" }, ...(band ? [{ label: "Range (80% band, 10th–90th percentile)", kind: "band" as const }] : []), { label: "Planned shutdown days", kind: "shutdown" }, { label: "Planned maintenance requirement due", kind: "tick" }]} />
      <Chart build={build} label={`${title}, daily forecast in ${unit}${band ? " with range band" : ""}, planned shutdowns shaded`} className="chart--tall" />
    </Panel>
  );
}
