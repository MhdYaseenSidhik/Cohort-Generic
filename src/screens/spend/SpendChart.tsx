import { useCallback } from "react";
import { Chart, type ChartTheme } from "../../components/Chart";
import { Panel } from "../../components/Panel";
import { ChartKey } from "../../components/Basis";
import { fmtInrCompact, fmtInrFull, fmtMonth } from "../../data/format";
import type { SpendMonth } from "../../data/spendSelectors";
import { tooltipBase } from "../shared/chartParts";

export function SpendChart({ months, title }: { months: SpendMonth[]; title: string }) {
  const build = useCallback(
    (t: ChartTheme) => ({
      grid: { left: 8, right: 16, top: 16, bottom: 8, containLabel: true },
      tooltip: { ...tooltipBase(t), valueFormatter: (v: number) => fmtInrFull(v) },
      xAxis: { type: "category", data: months.map((m) => m.month), axisLabel: { color: t.muted, formatter: (v: string) => fmtMonth(v), hideOverlap: true }, axisLine: { lineStyle: { color: t.border } } },
      yAxis: { type: "value", name: "Spend (₹)", nameTextStyle: { color: t.muted, align: "left" }, axisLabel: { color: t.muted, formatter: (v: number) => fmtInrCompact(v) }, splitLine: { lineStyle: { color: t.grid } } },
      series: [
        { name: "Planned", type: "bar", itemStyle: { color: t.plan }, data: months.map((m) => m.plan) },
        { name: "Actual PO", type: "bar", itemStyle: { color: t.palette[2] }, data: months.map((m) => m.actualPo) },
        { name: "Variance (plan − actual)", type: "line", showSymbol: true, symbolSize: 5, lineStyle: { width: 2 }, itemStyle: { color: t.text }, data: months.map((m) => m.variance) },
      ],
    }),
    [months],
  );
  return (
    <Panel title={title} caption="Rupees per month. Bars: planned and actual PO spend; line: variance (above zero = under plan, below zero = over plan).">
      <ChartKey items={[{ label: "Planned", kind: "plan" }, { label: "Actual PO", kind: "po" }, { label: "Variance (plan − actual)", kind: "actual" }]} />
      <Chart build={build} label={title} className="chart--tall" />
    </Panel>
  );
}
