import { Panel } from "../../components/Panel";
import { BacktestTag } from "../../components/Basis";
import { fmtDate, fmtNum1, fmtQty } from "../../data/format";
import { HORIZONS, unitsIn, type AccuracyCell } from "../../data/totalsSelectors";

const signed = (v: number | null) => (v == null ? "–" : `${v > 0 ? "+" : ""}${fmtNum1(v)}%`);

/** Backtest totals over the first 3, 6 and 12 months of 2025: actual, predicted and the error, per unit. */
export function TotalsPanel({ cells, plantName }: { cells: AccuracyCell[]; plantName?: string }) {
  const units = unitsIn(cells);
  return (
    <Panel flush title={`${plantName ? `${plantName}: ` : ""}Backtest totals: 3, 6 and 12 months`} caption="Sum of the model's daily point forecast against what was consumed, 2025 held out of training. Error = predicted − actual; negative = under-forecast." actions={<BacktestTag />}>
      <div className="table-wrap" tabIndex={0} role="region" aria-label={`${plantName ?? ""} backtest totals`}>
        <table className="tbl" data-testid="accuracy-totals">
          <thead>
            <tr><th>Unit</th><th>Window</th><th className="num">Materials</th><th className="num">Actual</th><th className="num">Predicted</th><th className="num">Error</th><th className="num">Error (% of actual)</th></tr>
          </thead>
          <tbody>
            {units.flatMap((u) =>
              HORIZONS.map((h) => {
                const c = cells.find((x) => x.uom === u && x.horizon === h);
                if (!c) return null;
                return (
                  <tr key={`${u}${h}`} data-unit={u} data-horizon={h}>
                    <td>{u}</td>
                    <td>{h} months <span className="cell-range">{fmtDate(c.windowStart)} – {fmtDate(c.windowEnd)}</span></td>
                    <td className="num">{c.materials}</td>
                    <td className="num" data-cell="actual">{fmtQty(c.actual)}</td>
                    <td className="num" data-cell="predicted">{fmtQty(c.predicted)}</td>
                    <td className={`num ${c.error < 0 ? "neg" : ""}`} data-cell="error">{fmtQty(c.error)}</td>
                    <td className={`num ${c.pctError != null && c.pctError < 0 ? "neg" : ""}`} data-cell="pct">{signed(c.pctError)}</td>
                  </tr>
                );
              }),
            )}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
