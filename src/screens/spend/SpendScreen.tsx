import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { useDataset } from "../../data/useDataset";
import { spendByMonth, spendLines, spendRowsInScope, spendTotal, splitByType, type SpendLine } from "../../data/spendSelectors";
import { fmtDate, fmtInrCompact, fmtInrFull, fmtMonth, fmtNum1, PLANT_NAME } from "../../data/format";
import type { PlantId, SpendRow } from "../../data/types";
import { plantsInScope, type Selection } from "../../state/selection";
import { Await } from "../../components/Await";
import { DataTable } from "../../components/DataTable";
import { EmptyState, LoadingChart, LoadingKpis, LoadingTable, Notice } from "../../components/States";
import { Kpi } from "../../components/Kpi";
import { Panel } from "../../components/Panel";
import { PlantHead } from "../../components/Basis";
import { SectionHead } from "../shared/SectionHead";
import { SpendChart } from "./SpendChart";

const Loading = () => <div className="stack"><LoadingKpis /><LoadingChart /><LoadingTable /></div>;
const pctTxt = (v: number | null) => (v == null ? "–" : `${v > 0 ? "+" : ""}${fmtNum1(v)}%`);

export function SpendScreen({ selection }: { selection: Selection }) {
  const spend = useDataset("spend_plan_vs_actual");
  const gaps = useDataset("data_gaps");
  return (
    <Await states={[spend, gaps]} what="spend data" loading={<Loading />}>
      {([sp, g]) => {
        const plants = plantsInScope(selection);
        const rows = spendRowsInScope(sp.rows, selection);
        const gap = g.gaps.find((x) => /spend/i.test(x.question));
        return (
          <div className="stack">
            <SectionHead title="Are we spending to plan?" sub={`Planned against actual purchase-order spend by month, ${fmtDate(`${sp.months[0]}-01`).slice(2)} to ${fmtDate(`${sp.months[1]}-01`).slice(2)}. History only: there is no 2026 plan in the data.`} />
            <Notice>
              <strong>Rupees only.</strong> The source holds no planned quantity, so spend is shown in ₹ (the quantity view is on the Consumption and Forecast screens). Variance = plan − actual PO spend: positive means under plan, negative means over plan. {gap ? gap.detail : ""}
            </Notice>
            {selection.material ? <Notice warn>Spend is stored by material type, not by material, so the selected material cannot be split out. Figures below are for {selection.type === "all" ? "both material types" : selection.type} in the selected plant.</Notice> : null}
            {rows.length === 0 ? <EmptyState title="No spend rows for this selection">There is no planned or actual spend for this plant and type.</EmptyState> : (
              <>
                {plants.map((p) => <PlantSpend key={p} plant={p} rows={rows.filter((r) => r.plant_id === p)} monthly={sp.monthly_totals.filter((r) => r.plant_id === p)} showHead={plants.length > 1} selection={selection} />)}
                <VarianceTable lines={spendLines(selectLines(sp.monthly_totals, selection))} />
              </>
            )}
          </div>
        );
      }}
    </Await>
  );
}

/** monthly_totals already combines shutdown-driven and other lines per plant x type x month. */
function selectLines(monthly: SpendRow[], s: Selection): SpendRow[] {
  return spendRowsInScope(monthly, s);
}

function PlantSpend({ plant, rows, monthly, showHead, selection }: { plant: PlantId; rows: SpendRow[]; monthly: SpendRow[]; showHead: boolean; selection: Selection }) {
  const total = useMemo(() => spendTotal(rows), [rows]);
  const months = useMemo(() => spendByMonth(rows), [rows]);
  const byType = useMemo(() => splitByType(spendRowsInScope(monthly, selection), plant), [monthly, selection, plant]);
  const worst = useMemo(() => spendLines(spendRowsInScope(monthly, selection).filter((r) => r.plant_id === plant)).slice(0, 3), [monthly, selection, plant]);
  const over = total.variance < 0;
  return (
    <div className="stack" style={{ gap: "var(--space-4)" }}>
      {showHead ? <PlantHead plant={plant} name={PLANT_NAME[plant]} /> : null}
      <div className="grid grid--kpi">
        <Kpi hero label="Actual PO spend, 24 months" value={fmtInrCompact(total.actualPo)} sub={fmtInrFull(total.actualPo)} />
        <Kpi label="Planned spend, 24 months" value={fmtInrCompact(total.plan)} sub={fmtInrFull(total.plan)} />
        <Kpi label={over ? "Over plan by" : "Under plan by"} value={fmtInrCompact(Math.abs(total.variance))} sub={`${pctTxt(total.variancePct)} of plan · plan − actual PO = ${fmtInrFull(total.variance)}`} icon={over ? <ArrowUpRight size={16} aria-hidden /> : <ArrowDownRight size={16} aria-hidden />} />
        <Kpi label="Goods received value" value={fmtInrCompact(total.actualGr)} sub={`${fmtInrFull(total.actualGr)} · receipts, not compared with plan`} />
      </div>
      <SpendChart months={months} title={`${PLANT_NAME[plant]}: planned against actual spend by month`} />
      <Panel flush title={`${PLANT_NAME[plant]}: by material type`} caption="Rupees add across types; variance % = (plan − actual PO) ÷ plan of the same rows.">
        <div className="table-wrap" tabIndex={0} role="region" aria-label={`${PLANT_NAME[plant]} spend by material type`}>
          <table className="tbl" data-testid="spend-by-type">
            <thead><tr><th>Material type</th><th className="num">Planned (₹)</th><th className="num">Actual PO (₹)</th><th className="num">Variance (₹)</th><th className="num">Variance (% of plan)</th></tr></thead>
            <tbody>
              {byType.map((t) => (
                <tr key={t.type}><td>{t.type}</td><td className="num">{fmtInrFull(t.total.plan)}</td><td className="num">{fmtInrFull(t.total.actualPo)}</td><td className={`num ${t.total.variance < 0 ? "neg" : ""}`}>{fmtInrFull(t.total.variance)}</td><td className={`num ${t.total.variance < 0 ? "neg" : ""}`}>{pctTxt(t.total.variancePct)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      {worst.length ? <Notice warn><strong>Biggest gaps in {PLANT_NAME[plant]}:</strong> {worst.map((w) => `${w.type} ${fmtMonth(w.month)} ${w.variance < 0 ? "over" : "under"} plan by ${fmtInrCompact(Math.abs(w.variance))} (${pctTxt(w.variancePct)})`).join("; ")}.</Notice> : null}
    </div>
  );
}

const cols: ColumnDef<SpendLine>[] = [
  { accessorFn: (r) => Math.abs(r.variance), id: "abs", header: "Direction", cell: (c) => (c.row.original.variance < 0 ? <span className="badge badge--over">Over plan</span> : <span className="badge badge--under">Under plan</span>) },
  { accessorKey: "plant", header: "Plant", cell: (c) => PLANT_NAME[c.getValue<string>()] },
  { accessorKey: "type", header: "Type" },
  { accessorKey: "month", header: "Month", cell: (c) => fmtMonth(c.getValue<string>()) },
  { accessorKey: "plan", header: "Planned (₹)", meta: { num: true }, cell: (c) => fmtInrFull(c.getValue<number>()) },
  { accessorKey: "actualPo", header: "Actual PO (₹)", meta: { num: true }, cell: (c) => fmtInrFull(c.getValue<number>()) },
  { accessorKey: "variance", header: "Variance (₹)", meta: { num: true }, cell: (c) => <span className={c.getValue<number>() < 0 ? "neg" : ""}>{fmtInrFull(c.getValue<number>())}</span> },
  { accessorKey: "variancePct", header: "Variance (% of plan)", meta: { num: true }, cell: (c) => pctTxt(c.getValue<number | null>()) },
];

function VarianceTable({ lines }: { lines: SpendLine[] }) {
  return (
    <Panel flush title="Biggest differences between plan and actual" caption="Every plant x type x month in the selection, largest absolute variance first. Sort any column.">
      <DataTable data={lines} columns={cols} label="Plan against actual by plant, type and month" pageSize={12} initialSort={[{ id: "abs", desc: true }]} rowKey={(r) => `${r.plant}|${r.type}|${r.month}`} empty={<EmptyState title="No months to compare">Nothing in this selection.</EmptyState>} />
    </Panel>
  );
}
