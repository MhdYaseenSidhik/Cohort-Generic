import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { useDataset } from "../../data/useDataset";
import { consumptionDaily, consumptionUnits, duringVsOutside, lastAvg, materialConsumption, monthlyConsumption, seasonLines, shutdownEffects, type MaterialConsumption } from "../../data/dailySelectors";
import { uomMap } from "../../data/units";
import { fmtNum1, fmtQty, PLANT_NAME } from "../../data/format";
import { plantsInScope, type Selection } from "../../state/selection";
import { useSelection } from "../../state/SelectionContext";
import { Await } from "../../components/Await";
import { DataTable } from "../../components/DataTable";
import { EmptyState, LoadingChart, LoadingKpis, LoadingTable } from "../../components/States";
import { Kpi } from "../../components/Kpi";
import { Panel } from "../../components/Panel";
import { UnitSwitch } from "../../components/UnitSwitch";
import { PlantHead } from "../../components/Basis";
import { SectionHead } from "../shared/SectionHead";
import { useUnit } from "../shared/useUnit";
import { DailyChart } from "./DailyChart";
import { MonthlyChart, SeasonChart, YearOnYear } from "./MonthlyPanels";
import { ShutdownPanel } from "./ShutdownPanel";

const Loading = () => (
  <div className="stack">
    <LoadingKpis />
    <LoadingChart />
    <LoadingTable />
  </div>
);

export function ConsumptionScreen({ selection }: { selection: Selection }) {
  const daily = useDataset("consumption_daily");
  const monthly = useDataset("consumption_monthly");
  const season = useDataset("seasonality");
  const shut = useDataset("shutdowns");
  const stock = useDataset("stock_current");
  return (
    <Await states={[daily, monthly, season, shut, stock]} what="consumption data" loading={<Loading />}>
      {([d, m, se, sh, st]) => <Body selection={selection} d={d} m={m} se={se} sh={sh} uoms={uomMap(st.rows)} />}
    </Await>
  );
}

type P = { selection: Selection; d: import("../../data/types").ConsumptionDaily; m: import("../../data/types").ConsumptionMonthly; se: import("../../data/types").Seasonality; sh: import("../../data/types").ShutdownsFile; uoms: Map<string, string> };

function Body({ selection, d, m, se, sh, uoms }: P) {
  const plants = plantsInScope(selection);
  const units = useMemo(() => consumptionUnits(d, selection, uoms), [d, selection, uoms]);
  const [unit, setUnit] = useUnit(units);
  const lines = useMemo(() => seasonLines(se.rows, m, selection, plants, uoms), [se, m, selection, plants, uoms]);
  const table = useMemo(() => materialConsumption(d, selection, uoms), [d, selection, uoms]);

  if (!units.length) return <EmptyState title="No consumption for this selection">This material has no consumption series in the selected plant. Clear the material or switch plant.</EmptyState>;

  return (
    <div className="stack">
      <div className="toolbar">
        <SectionHead title="How much we consume" sub={`History ${d.start_date} to ${d.end_date}. Quantities are in each material's unit; one unit is shown at a time because units are never added.`} />
        <span className="grow" />
        <UnitSwitch units={units} value={unit} onChange={setUnit} />
      </div>
      {plants.map((p) => {
        const series = consumptionDaily(d, selection, p, uoms, unit);
        const pts = monthlyConsumption(m, selection, p, uoms, unit);
        const flags = d.shutdown_flags[p];
        const dv = duringVsOutside(series, flags);
        const effects = shutdownEffects(series, d.start_date, sh.shutdown_events.filter((e) => e.plant_id === p), unit);
        const planned = sh.shutdown_events.filter((e) => e.plant_id === p && e.status === "PLANNED");
        const empty = !series.some((v) => v > 0);
        return (
          <div key={p} className="stack" style={{ gap: "var(--space-4)" }}>
            {plants.length > 1 ? <PlantHead plant={p} name={PLANT_NAME[p]} /> : null}
            <div className="grid grid--kpi">
              <Kpi hero label="Average per day, last 365 days" value={fmtQty(lastAvg(series, 365), 1)} unit={unit} sub="2025, net issues" />
              <Kpi label="Average per day, last 30 days" value={fmtQty(lastAvg(series, 30), 1)} unit={unit} sub="Dec 2025" />
              <Kpi label="On a shutdown day" value={dv.duringAvg == null ? "–" : fmtQty(dv.duringAvg, 1)} unit={dv.duringAvg == null ? "" : unit} sub={dv.shutdownDays ? `${dv.shutdownDays} shutdown days in history` : "No shutdown days"} />
              <Kpi label="On a normal day" value={fmtQty(dv.outsideAvg, 1)} unit={unit} sub={dv.ratio == null ? "" : `Shutdown days run at ${fmtNum1(dv.ratio * 100)}% of this`} />
            </div>
            {empty ? (
              <EmptyState title={`No consumption in ${unit} for ${PLANT_NAME[p]}`}>The selected materials have no issues recorded in this unit.</EmptyState>
            ) : (
              <>
                <DailyChart daily={series} flags={flags} start={d.start_date} unit={unit} title={`${PLANT_NAME[p]}: daily consumption`} />
                <div className="grid grid--2">
                  <MonthlyChart points={pts} unit={unit} />
                  <YearOnYear points={pts} unit={unit} />
                </div>
                <ShutdownPanel effects={effects} summary={dv} planned={planned} unit={unit} plantName={PLANT_NAME[p]} />
              </>
            )}
          </div>
        );
      })}
      {lines.length ? <SeasonChart lines={lines} /> : null}
      <MaterialTable rows={table} unitFilter={unit} />
    </div>
  );
}

const cols: ColumnDef<MaterialConsumption>[] = [
  { accessorKey: "plant", header: "Plant", cell: (c) => PLANT_NAME[c.getValue<string>()] },
  { id: "m", accessorFn: (r) => r.material_id, header: "Material", cell: (c) => <><span className="code">{c.row.original.material_id}</span><span className="sub">{c.row.original.type}</span></> },
  { accessorKey: "avgLast365", header: "Avg per day, 2025", meta: { num: true }, cell: (c) => <>{fmtQty(c.getValue<number>(), 1)}<span className="unit">{c.row.original.unit}</span></> },
  { accessorKey: "total2025", header: "Total 2025", meta: { num: true }, cell: (c) => <>{fmtQty(c.getValue<number>())}<span className="unit">{c.row.original.unit}</span></> },
  { accessorKey: "changePct", header: "2025 vs 2024", meta: { num: true }, cell: (c) => (c.getValue<number | null>() == null ? "–" : `${c.getValue<number>() > 0 ? "+" : ""}${fmtNum1(c.getValue<number>())}%`) },
  { accessorKey: "outsideAvg", header: "Normal day", meta: { num: true }, cell: (c) => fmtQty(c.getValue<number | null>(), 1) },
  { accessorKey: "duringAvg", header: "Shutdown day", meta: { num: true }, cell: (c) => fmtQty(c.getValue<number | null>(), 1) },
  { accessorKey: "ratio", header: "Shutdown ÷ normal", meta: { num: true }, cell: (c) => (c.getValue<number | null>() == null ? "–" : `${fmtNum1(c.getValue<number>() * 100)}%`) },
];

function MaterialTable({ rows, unitFilter }: { rows: MaterialConsumption[]; unitFilter: string }) {
  const { update } = useSelection();
  const shown = rows.filter((r) => r.unit === unitFilter);
  const columns: ColumnDef<MaterialConsumption>[] = cols.map((c) =>
    "id" in c && c.id === "m"
      ? { ...c, cell: (x) => <><button type="button" className="linkbtn" onClick={() => update({ material: x.row.original.material_id })} aria-label={`Show only ${x.row.original.material_id}`}>{x.row.original.material_id}</button><span className="sub">{x.row.original.type}</span></> }
      : c,
  );
  return (
    <Panel flush title="Consumption by material" caption={`Per-day figures in ${unitFilter}. Select a material code to filter the whole dashboard to it.`}>
      <DataTable data={shown} columns={columns} label="Consumption by material" pageSize={15} initialSort={[{ id: "avgLast365", desc: true }]} rowKey={(r) => `${r.plant}|${r.material_id}`} empty={<EmptyState title="No materials in this unit">Choose another unit above.</EmptyState>} />
    </Panel>
  );
}
