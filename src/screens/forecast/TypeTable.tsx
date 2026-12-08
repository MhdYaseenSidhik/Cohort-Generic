import { Panel } from "../../components/Panel";
import { fmtQty, PLANT_NAME } from "../../data/format";
import type { ForecastTotalRow, MaterialType, PlantId } from "../../data/types";
import { forecastByUnit, HORIZONS, type ForecastCell } from "../../data/totalsSelectors";
import type { Selection } from "../../state/selection";
import type { UomMap } from "../../data/units";

export interface TypeRow {
  plant: PlantId;
  type: MaterialType;
  uom: string;
  byH: Record<number, ForecastCell | undefined>;
}
/** Plant x type x unit rows, from the published series rows (units never mixed). */
export function typeRows(totals: ForecastTotalRow[], s: Selection, plants: PlantId[], uoms: UomMap): TypeRow[] {
  const out: TypeRow[] = [];
  for (const plant of plants)
    for (const type of ["ZSPR", "ZSPN"] as MaterialType[]) {
      if (s.type !== "all" && s.type !== type) continue;
      const cells = forecastByUnit(totals, { ...s, type }, plant, uoms);
      for (const uom of [...new Set(cells.map((c) => c.uom))]) out.push({ plant, type, uom, byH: Object.fromEntries(HORIZONS.map((h) => [h, cells.find((c) => c.uom === uom && c.horizon === h)])) });
    }
  return out;
}

export function TypeTable({ rows }: { rows: TypeRow[] }) {
  return (
    <Panel flush title="Expected quantity by plant and material type" caption="Quantity per unit of measure, from the published per-material totals; ranges are backtest-calibrated, not statistical intervals.">
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Expected quantity by plant and material type">
        <table className="tbl" data-testid="type-table">
          <thead>
            <tr>
              <th>Plant</th><th>Type</th><th>Unit</th><th className="num">Materials</th>
              {HORIZONS.map((h) => <th key={h} className="num">{h} months</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.plant}|${r.type}|${r.uom}`}>
                <td>{PLANT_NAME[r.plant]}</td><td>{r.type}</td><td>{r.uom}</td>
                <td className="num">{r.byH[12]?.materials ?? 0}</td>
                {HORIZONS.map((h) => {
                  const c = r.byH[h];
                  return (
                    <td key={h} className="num" data-horizon={h}>
                      {c ? <>{fmtQty(c.forecast)}<span className="cell-range">{fmtQty(c.low)} – {fmtQty(c.high)}</span></> : "–"}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
