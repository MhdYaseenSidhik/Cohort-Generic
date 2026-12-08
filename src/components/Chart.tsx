import { useEffect, useRef } from "react";
import * as echarts from "echarts/core";
import { BarChart, LineChart, ScatterChart } from "echarts/charts";
import { DataZoomComponent, GridComponent, LegendComponent, MarkAreaComponent, MarkLineComponent, TooltipComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import { token, useThemeVersion } from "./theme";

echarts.use([BarChart, LineChart, ScatterChart, GridComponent, LegendComponent, TooltipComponent, MarkLineComponent, MarkAreaComponent, DataZoomComponent, CanvasRenderer]);

export interface ChartTheme {
  text: string;
  muted: string;
  grid: string;
  surface: string;
  border: string;
  palette: string[];
  accent: string;
  forecastLine: string;
  forecastBand: string;
  backtestLine: string;
  backtestBand: string;
  shutdownFill: string;
  shutdownLine: string;
  actual: string;
  plan: string;
  danger: string;
  success: string;
  font: string;
  animMs: number;
}

export function readChartTheme(): ChartTheme {
  return {
    text: token("--text"),
    muted: token("--text-muted"),
    grid: token("--grid-line"),
    surface: token("--surface"),
    border: token("--border-strong"),
    palette: [1, 2, 3, 4, 5, 6, 7, 8].map((i) => token(`--chart-${i}`)),
    accent: token("--accent"),
    forecastLine: token("--forecast-line"),
    forecastBand: token("--forecast-band"),
    backtestLine: token("--backtest-line"),
    backtestBand: token("--backtest-band"),
    shutdownFill: token("--shutdown-fill"),
    shutdownLine: token("--shutdown-line"),
    actual: token("--chart-actual"),
    plan: token("--chart-plan"),
    danger: token("--danger"),
    success: token("--success"),
    font: token("--font-sans"),
    animMs: Number(token("--chart-animation-ms")) || 0,
  };
}

interface Props {
  /** Builds the ECharts option from the current theme tokens. */
  build: (t: ChartTheme) => echarts.EChartsCoreOption;
  label: string;
  className?: string;
}

/** ECharts canvas that re-reads design tokens on theme change and resizes with its box. */
export function Chart({ build, label, className }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const inst = useRef<echarts.ECharts | null>(null);
  const themeVersion = useThemeVersion();

  useEffect(() => {
    if (!ref.current) return;
    const chart = echarts.init(ref.current, undefined, { renderer: "canvas" });
    inst.current = chart;
    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(ref.current);
    return () => {
      ro.disconnect();
      chart.dispose();
      inst.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = inst.current;
    if (!chart) return;
    const t = readChartTheme();
    chart.setOption(
      {
        animationDuration: t.animMs,
        animationDurationUpdate: 0,
        textStyle: { fontFamily: t.font, color: t.muted },
        ...build(t),
      },
      true,
    );
  }, [build, themeVersion]);

  return <div ref={ref} className={`chart ${className ?? ""}`} role="img" aria-label={label} />;
}
