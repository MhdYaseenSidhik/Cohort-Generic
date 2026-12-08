import { useMemo } from "react";
import { useDataset } from "../../data/useDataset";
import { accuracyDailySum, accuracyUnits, dailyAccuracy } from "../../data/dailySelectors";
import { accuracyByUnit } from "../../data/totalsSelectors";
import { materialRows, shutdownPairs } from "../../data/spendSelectors";
import { uomMap, type UomMap } from "../../data/units";
import { fmtDate, PLANT_NAME } from "../../data/format";
import type { AccuracyDaily, AccuracyShutdown, AccuracyTotals, DatasetName, PlantId } from "../../data/types";
import { plantsInScope, type Selection } from "../../state/selection";
import { Await } from "../../components/Await";
import { EmptyState, LoadingChart, LoadingKpis, LoadingTable, Notice } from "../../components/States";
import { UnitSwitch } from "../../components/UnitSwitch";
import { PlantHead } from "../../components/Basis";
import { SectionHead } from "../shared/SectionHead";
import { useUnit } from "../shared/useUnit";
import { AccuracyKpis, BacktestChart } from "./DailyAccuracyPanel";
import { TotalsPanel } from "./TotalsPanel";
import { ShutdownVsNormal } from "./ShutdownVsNormal";
import { MaterialsPanel, RatingCards } from "./MaterialsPanel";

const Loading = () => <div className="stack"><LoadingKpis n={3} /><LoadingChart /><LoadingTable /></div>;

export function AccuracyScreen({ selection }: { selection: Selection }) {
  const totals = useDataset("accuracy_totals");
  const shut = useDataset("accuracy_shutdown");
  const mat = useDataset("accuracy_by_material");
  const meta = useDataset("forecast_meta");
  const stock = useDataset("stock_current");
  return (
    <Await states={[totals, shut, mat, meta, stock]} what="accuracy data" loading={<Loading />}>
      {([t, s, m, fm, st]) => {
        const plants = plantsInScope(selection);
        const rows = materialRows(m.rows, selection);
        const uoms = uomMap(st.rows);
        return (
          <div className="stack">
            <SectionHead title="Can we trust the forecast?" sub="Every figure on this screen is a backtest: the model was trained without 2025 and asked to predict 2025, which is then compared with what was consumed." />
            <Notice>
              <strong>Backtest, not a forecast.</strong> Window {fmtDate("2025-01-01")} to {fmtDate("2025-12-31")}. Experiment {fm.experiment_id}, model {fm.best_model}. {fm.caveats.find((c) => c.includes("under-forecasting")) ?? ""} Errors are measured per material, so quantities of different units are never added.
            </Notice>
            {rows.length === 0 ? (
              <EmptyState title="No accuracy results for this selection">This material has no backtest in the selected plant and type. Clear the material or change plant.</EmptyState>
            ) : (
              <>
                <RatingCards rows={rows} />
                {plants.map((p) => <PlantAccuracy key={p} plant={p} selection={selection} totals={t} uoms={uoms} showHead={plants.length > 1} />)}
                <Shutdown s={s} selection={selection} />
                <MaterialsPanel rows={rows} />
              </>
            )}
          </div>
        );
      }}
    </Await>
  );
}

function Shutdown({ s, selection }: { s: AccuracyShutdown; selection: Selection }) {
  const groups = shutdownPairs(s.rows, selection);
  const single = !!selection.material;
  return (
    <div className="stack" style={{ gap: "var(--space-3)" }}>
      {single ? <Notice>Shutdown against normal days is published per plant and material type, so it is shown for the type of the selected material. The per-material split is in the table below (error on shutdown days and on normal days).</Notice> : null}
      <ShutdownVsNormal groups={groups} note="Daily error (WAPE) on days when the plant was in a planned shutdown against all other days of 2025. 2026 shutdowns have no actuals yet." />
    </div>
  );
}

function PlantAccuracy({ plant, selection, totals, uoms, showHead }: { plant: PlantId; selection: Selection; totals: AccuracyTotals; uoms: UomMap; showHead: boolean }) {
  const f = useDataset(`accuracy_daily_${plant}` as DatasetName & `accuracy_daily_${PlantId}`);
  const cells = useMemo(() => accuracyByUnit(totals.rows, selection, plant, uoms), [totals, selection, plant, uoms]);
  return (
    <div className="stack" style={{ gap: "var(--space-4)" }}>
      {showHead ? <PlantHead plant={plant} name={PLANT_NAME[plant]} /> : null}
      <Await states={[f]} what={`accuracy_daily_${plant}.json`} loading={<div className="stack"><LoadingKpis n={2} /><LoadingChart /></div>}>
        {([daily]) => <Daily daily={daily} plant={plant} selection={selection} uoms={uoms} />}
      </Await>
      <TotalsPanel cells={cells} plantName={PLANT_NAME[plant]} />
    </div>
  );
}

function Daily({ daily, plant, selection, uoms }: { daily: AccuracyDaily; plant: PlantId; selection: Selection; uoms: UomMap }) {
  const one = useMemo(() => ({ ...selection, plant: (plant === "HZL_DEMO_01" ? "1" : "2") as Selection["plant"] }), [selection, plant]);
  const units = useMemo(() => accuracyUnits(daily, one, uoms), [daily, one, uoms]);
  const [unit, setUnit] = useUnit(units);
  const acc = useMemo(() => dailyAccuracy(daily, one, uoms), [daily, one, uoms]);
  const sums = useMemo(() => accuracyDailySum(daily, one, uoms, unit), [daily, one, uoms, unit]);
  const single = selection.material ? daily.series.find((x) => x.material_id === selection.material) : null;
  return (
    <div className="stack" style={{ gap: "var(--space-4)" }}>
      <AccuracyKpis rows={acc} />
      {units.length > 1 ? <div className="toolbar"><span className="field">Daily chart unit</span><UnitSwitch units={units} value={unit} onChange={setUnit} /></div> : null}
      <BacktestChart
        title={`${PLANT_NAME[plant]}: daily actual against backtest prediction`}
        start={daily.start_date}
        actual={single ? single.actual : sums.actual}
        predicted={single ? single.predicted : sums.predicted}
        low={single?.low}
        high={single?.high}
        flags={daily.shutdown_flags}
        unit={single ? uoms.get(single.material_id) ?? unit : unit}
      />
    </div>
  );
}
