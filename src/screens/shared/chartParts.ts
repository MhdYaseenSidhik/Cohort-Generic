import type { ChartTheme } from "../../components/Chart";
import { addDays } from "../../data/units";
import type { Span } from "../../data/dailySelectors";

/** Shaded spans on a time axis for planned shutdown days. */
export function shutdownArea(spans: Span[], start: string, t: ChartTheme, name = "Shutdown") {
  return {
    silent: true,
    itemStyle: { color: t.shutdownFill, borderColor: t.shutdownLine, borderWidth: 1, borderType: "dashed" },
    label: { show: false },
    data: spans.map((s) => [{ name, xAxis: addDays(start, s.start) }, { xAxis: addDays(start, s.end) }]),
  };
}

export function baseAxes(t: ChartTheme, yName: string, yFmt: (v: number) => string) {
  return {
    xAxis: { type: "time", axisLabel: { color: t.muted, hideOverlap: true }, axisLine: { lineStyle: { color: t.border } }, splitLine: { show: false } },
    yAxis: { type: "value", name: yName, nameTextStyle: { color: t.muted, align: "left" }, axisLabel: { color: t.muted, formatter: yFmt }, splitLine: { lineStyle: { color: t.grid } } },
  };
}

export const tooltipBase = (t: ChartTheme) => ({ trigger: "axis", backgroundColor: t.surface, borderColor: t.border, textStyle: { color: t.text }, confine: true });

export const plantColour = (t: ChartTheme, plant: string): string => (plant === "HZL_DEMO_01" ? t.palette[0] : t.palette[1]);
