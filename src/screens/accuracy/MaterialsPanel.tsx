import type { ColumnDef } from "@tanstack/react-table";
import { CircleCheck, CircleDot, OctagonAlert } from "lucide-react";
import { DataTable } from "../../components/DataTable";
import { EmptyState } from "../../components/States";
import { Panel } from "../../components/Panel";
import { BacktestTag } from "../../components/Basis";
import { Kpi } from "../../components/Kpi";
import { fmtNum1, PLANT_NAME } from "../../data/format";
import type { AccuracyMaterialRow, Rating } from "../../data/types";
import { ratingCounts } from "../../data/spendSelectors";
import { useSelection } from "../../state/SelectionContext";

const R: Record<Rating, { label: string; cls: string; Icon: typeof CircleCheck }> = {
  good: { label: "Good", cls: "badge--good", Icon: CircleCheck },
  fair: { label: "Fair", cls: "badge--fair", Icon: CircleDot },
  poor: { label: "Poor", cls: "badge--poor", Icon: OctagonAlert },
};
export function RatingBadge({ rating }: { rating: Rating }) {
  const { label, cls, Icon } = R[rating];
  return <span className={`badge ${cls}`}><Icon size={14} strokeWidth={1.75} aria-hidden />{label}</span>;
}
const SEV: Record<Rating, number> = { good: 0, fair: 1, poor: 2 };

export function RatingCards({ rows }: { rows: AccuracyMaterialRow[] }) {
  const c = ratingCounts(rows);
  return (
    <div className="grid grid--3" data-testid="rating-cards">
      <Kpi label="Forecast well (error under 4%)" value={String(c.good)} unit="materials" icon={<RatingBadge rating="good" />} />
      <Kpi label="Fair (error 4% to under 7%)" value={String(c.fair)} unit="materials" icon={<RatingBadge rating="fair" />} />
      <Kpi label="Forecast poorly (error 7% or more)" value={String(c.poor)} unit="materials" icon={<RatingBadge rating="poor" />} />
    </div>
  );
}

export function MaterialsPanel({ rows }: { rows: AccuracyMaterialRow[] }) {
  const { update } = useSelection();
  const cols: ColumnDef<AccuracyMaterialRow>[] = [
    { accessorKey: "rank", header: "Rank (1 = best)", meta: { num: true } },
    { accessorKey: "plant_id", header: "Plant", cell: (c) => PLANT_NAME[c.getValue<string>()] },
    { id: "m", accessorFn: (r) => r.material_id, header: "Material", cell: (c) => <><button type="button" className="linkbtn" aria-label={`Show only ${c.row.original.material_id}`} onClick={() => update({ material: c.row.original.material_id })}>{c.row.original.material_id}</button><span className="sub">{c.row.original.material_type}</span></> },
    { id: "rating", accessorFn: (r) => SEV[r.rating], header: "Rating", cell: (c) => <RatingBadge rating={c.row.original.rating} /> },
    { accessorKey: "wape_pct", header: "Daily error (WAPE %)", meta: { num: true }, cell: (c) => fmtNum1(c.getValue<number | null>()) },
    { accessorKey: "bias_pct", header: "Bias (%)", meta: { num: true }, cell: (c) => fmtNum1(c.getValue<number | null>()) },
    { accessorKey: "wape_shutdown_pct", header: "Error, shutdown days (%)", meta: { num: true }, cell: (c) => fmtNum1(c.getValue<number | null>()) },
    { accessorKey: "wape_normal_pct", header: "Error, normal days (%)", meta: { num: true }, cell: (c) => fmtNum1(c.getValue<number | null>()) },
    { accessorKey: "interval_coverage_pct", header: "Inside band (%)", meta: { num: true }, cell: (c) => fmtNum1(c.getValue<number | null>()) },
  ];
  return (
    <Panel flush title="Which materials are forecast well and which are not" caption="Rating from the daily error over 2025: good under 4%, fair 4% to under 7%, poor 7% or more. Sort any column; select a material code to filter the dashboard to it." actions={<BacktestTag />}>
      <DataTable data={rows} columns={cols} label="Backtest accuracy by material" pageSize={15} initialSort={[{ id: "rank", desc: false }]} rowKey={(r) => `${r.plant_id}|${r.material_id}`} empty={<EmptyState title="No accuracy rows for this selection">No backtest exists for this material in this plant.</EmptyState>} />
    </Panel>
  );
}
