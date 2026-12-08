import { useCallback } from "react";
import { Chart, type ChartTheme } from "../../components/Chart";
import { Panel } from "../../components/Panel";
import { BacktestTag } from "../../components/Basis";
import { fmtNum1, PLANT_NAME } from "../../data/format";
import type { PlantId } from "../../data/types";
import type { DayTypePair } from "../../data/spendSelectors";
import { tooltipBase } from "../shared/chartParts";

export function ShutdownVsNormal({ groups, note }: { groups: { plant: PlantId; pairs: DayTypePair[] }[]; note: string }) {
  const cats = groups.flatMap((g) => g.pairs.map((p) => ({ label: `${groups.length > 1 ? `${PLANT_NAME[g.plant]} ` : ""}${p.label}`, p })));
  const build = useCallback(
    (t: ChartTheme) => ({
      grid: { left: 8, right: 16, top: 36, bottom: 8, containLabel: true },
      legend: { top: 0, left: 0, textStyle: { color: t.muted } },
      tooltip: { ...tooltipBase(t), valueFormatter: (v: number) => `${fmtNum1(v)}%` },
      xAxis: { type: "category", data: cats.map((c) => c.label), axisLabel: { color: t.muted, hideOverlap: true }, axisLine: { lineStyle: { color: t.border } } },
      yAxis: { type: "value", name: "Daily error, WAPE (%)", nameTextStyle: { color: t.muted, align: "left" }, axisLabel: { color: t.muted }, splitLine: { lineStyle: { color: t.grid } } },
      series: [
        { name: "Shutdown days", type: "bar", itemStyle: { color: t.shutdownLine }, data: cats.map((c) => c.p.shutdown?.wape_pct ?? null) },
        { name: "Normal days", type: "bar", itemStyle: { color: t.palette[0] }, data: cats.map((c) => c.p.normal?.wape_pct ?? null) },
      ],
    }),
    [cats],
  );
  return (
    <Panel flush title="Shutdown days against normal days" caption={note} actions={<BacktestTag />}>
      <div style={{ padding: "0 var(--space-4)" }}><Chart build={build} label="Backtest daily error on shutdown days against normal days" className="chart--sm-tall" /></div>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Shutdown days against normal days">
        <table className="tbl" data-testid="shutdown-accuracy">
          <thead>
            <tr><th>Plant</th><th>Material type</th><th>Day type</th><th className="num">Series-days</th><th className="num">Daily error (WAPE %)</th><th className="num">Bias (%)</th><th className="num">Inside 80% band (%)</th></tr>
          </thead>
          <tbody>
            {groups.flatMap((g) =>
              g.pairs.flatMap((p) =>
                [p.shutdown, p.normal].map((r, i) => (
                  <tr key={`${g.plant}${p.label}${i}`}>
                    <td>{PLANT_NAME[g.plant]}</td><td>{p.label}</td><td>{i === 0 ? "Shutdown" : "Normal"}</td>
                    <td className="num">{r?.days ?? "–"}</td><td className="num">{fmtNum1(r?.wape_pct)}</td><td className="num">{fmtNum1(r?.bias_pct)}</td><td className="num">{fmtNum1(r?.interval_coverage_pct)}</td>
                  </tr>
                )),
              ),
            )}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
