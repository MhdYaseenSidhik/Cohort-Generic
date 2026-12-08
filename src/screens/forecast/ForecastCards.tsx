import { Kpi } from "../../components/Kpi";
import { fmtDate, fmtQty } from "../../data/format";
import { HORIZONS, unitsIn, type ForecastCell, type Horizon } from "../../data/totalsSelectors";

export const HORIZON_LABEL: Record<Horizon, string> = { 3: "Next 3 months", 6: "Next 6 months", 12: "Next 12 months" };

/** One card per horizon: quantity per unit first, then its backtest-calibrated range. */
export function ForecastCards({ cells, shutdown }: { cells: ForecastCell[]; shutdown: Record<Horizon, number | null> }) {
  const units = unitsIn(cells);
  return (
    <div className="grid grid--3" data-testid="forecast-cards">
      {HORIZONS.map((h) => {
        const hc = cells.filter((c) => c.horizon === h);
        const w = hc[0];
        return (
          <Kpi
            key={h}
            hero={h === 12}
            label={HORIZON_LABEL[h]}
            value={hc.length ? "" : "–"}
            sub={w ? `${fmtDate(w.windowStart)} – ${fmtDate(w.windowEnd)}${shutdown[h] != null ? ` · ${shutdown[h]} shutdown days` : ""}` : "No forecast for this selection"}
            foot={
              <span className="kpi__lines kpi__lines--stack">
                {units.map((u) => {
                  const c = hc.find((x) => x.uom === u);
                  if (!c) return null;
                  return (
                    <span key={u} className="kpi__line" data-unit={u} data-horizon={h}>
                      <span>{u}</span>
                      <span>{fmtQty(c.forecast)}</span>
                      <small>range {fmtQty(c.low)} – {fmtQty(c.high)}</small>
                    </span>
                  );
                })}
              </span>
            }
          />
        );
      })}
    </div>
  );
}
