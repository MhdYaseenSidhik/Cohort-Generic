import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { useDataset } from "../../data/useDataset";
import { forecastSeriesTable, type SeriesTotals } from "../../data/totalsSelectors";
import { uomMap } from "../../data/units";
import { fmtDate, fmtQty, PLANT_NAME } from "../../data/format";
import { plantsInScope, type Selection } from "../../state/selection";
import { useSelection } from "../../state/SelectionContext";
import { Await } from "../../components/Await";
import { DataTable } from "../../components/DataTable";
import { EmptyState, LoadingChart, LoadingKpis, LoadingTable, Notice } from "../../components/States";
import { Panel } from "../../components/Panel";
import { SectionHead } from "../shared/SectionHead";
import { PlantForecast } from "./PlantForecast";
import { TypeTable, typeRows } from "./TypeTable";

const Loading = () => <div className="stack"><LoadingKpis n={3} /><LoadingChart /><LoadingTable /></div>;

export function ForecastScreen({ selection }: { selection: Selection }) {
  const totals = useDataset("forecast_totals");
  const meta = useDataset("forecast_meta");
  const sh = useDataset("shutdowns");
  const stock = useDataset("stock_current");
  return (
    <Await states={[totals, meta, sh, stock]} what="forecast data" loading={<Loading />}>
      {([t, m, s, st]) => {
        const uoms = uomMap(st.rows);
        const plants = plantsInScope(selection);
        const rows = forecastSeriesTable(t.rows, selection, uoms);
        const win = t.rows[0];
        return (
          <div className="stack">
            <SectionHead title="How much we will need" sub={`Forecast ${fmtDate(m.forecast_window.start)} to ${fmtDate(m.forecast_window.end)}, day by day with a range. It starts right after the data cut-off (${fmtDate(m.training_window.end)}), not at today's date.`} />
            <Notice>
              <strong>Forecast, not history.</strong> Context Flow experiment {m.experiment_id} ({m.preset} preset), model {m.best_model}. {m.model_note} The range on a total applies how far the 2025 backtest was off to that total, so it is not a statistical interval; because the backtest under-forecast, the whole range sits above the point figure — read it as "likely higher than the point forecast". {m.caveats.find((c) => c.includes("simulated")) ?? ""}
            </Notice>
            {rows.length === 0 ? (
              <EmptyState title="No forecast for this selection">This material has no forecast series in the selected plant and type. Clear the material or change plant.</EmptyState>
            ) : (
              <>
                {plants.map((p) => <PlantForecast key={p} plant={p} selection={selection} totals={t.rows} sh={s} uoms={uoms} showHead={plants.length > 1} />)}
                <TypeTable rows={typeRows(t.rows, selection, plants, uoms)} />
                <MaterialTable rows={rows} windows={win ? `3 months to ${fmtDate(t.rows.find((r) => r.horizon_months === 3)?.window_end)}, 6 months to ${fmtDate(t.rows.find((r) => r.horizon_months === 6)?.window_end)}, 12 months to ${fmtDate(t.rows.find((r) => r.horizon_months === 12)?.window_end)}` : ""} />
              </>
            )}
          </div>
        );
      }}
    </Await>
  );
}

const q = (key: "forecast" | "low" | "high", h: 3 | 6 | 12) => (r: SeriesTotals) => r[key][h];

function MaterialTable({ rows, windows }: { rows: SeriesTotals[]; windows: string }) {
  const { update } = useSelection();
  const cols = useMemo<ColumnDef<SeriesTotals>[]>(
    () => [
      { accessorKey: "plant_id", header: "Plant", cell: (c) => PLANT_NAME[c.getValue<string>()] },
      { id: "m", accessorFn: (r) => r.material_id, header: "Material", cell: (c) => <><button type="button" className="linkbtn" aria-label={`Show only ${c.row.original.material_id}`} onClick={() => update({ material: c.row.original.material_id })}>{c.row.original.material_id}</button><span className="sub">{c.row.original.material_type}</span></> },
      { accessorKey: "uom", header: "Unit" },
      ...([3, 6, 12] as const).map<ColumnDef<SeriesTotals>>((h) => ({
        id: `h${h}`,
        accessorFn: q("forecast", h),
        header: `${h} months`,
        meta: { num: true },
        cell: (c) => <>{fmtQty(c.getValue<number>())}<span className="cell-range">{fmtQty(q("low", h)(c.row.original))} – {fmtQty(q("high", h)(c.row.original))}</span></>,
      })),
    ],
    [update],
  );
  return (
    <Panel flush title="Expected quantity by material" caption={`Each material in its own unit. Under each figure: backtest-calibrated range. Windows: ${windows}.`}>
      <DataTable data={rows} columns={cols} label="Expected quantity by material" pageSize={15} initialSort={[{ id: "h12", desc: true }]} rowKey={(r) => `${r.plant_id}|${r.material_id}`} empty={<EmptyState title="No materials">Nothing to show.</EmptyState>} />
    </Panel>
  );
}
