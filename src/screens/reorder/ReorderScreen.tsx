import { useMemo, useState } from "react";
import { ClipboardList, Download } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { useDataset } from "../../data/useDataset";
import { filterByScope, filterUrgency, sortReorder, urgencyCounts, URGENCY_ORDER } from "../../data/selectors";
import { fmtDate, fmtInrCompact, fmtInrFull, fmtNum1, fmtQty, PLANT_NAME } from "../../data/format";
import type { ReorderRow, Urgency } from "../../data/types";
import type { Selection } from "../../state/selection";
import { useSelection } from "../../state/SelectionContext";
import { UrgencyBadge } from "../../components/Badges";
import { DataTable } from "../../components/DataTable";
import { EmptyState, ErrorState, LoadingKpis, LoadingTable, Notice } from "../../components/States";
import { Kpi } from "../../components/Kpi";
import { Panel } from "../../components/Panel";
import { toCsv } from "./csv";

const LABEL: Record<Urgency, string> = { CRITICAL: "Critical", HIGH: "High", MEDIUM: "Medium", LOW: "Low" };
const SEV: Record<Urgency, number> = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

const qty = (v: number, uom: string) => (
  <>
    {fmtQty(v)}
    <span className="unit">{uom}</span>
  </>
);

const columns: ColumnDef<ReorderRow>[] = [
  { id: "urgency", accessorFn: (r) => SEV[r.urgency], header: "Urgency", cell: (c) => <UrgencyBadge urgency={c.row.original.urgency} /> },
  { accessorKey: "plant_id", header: "Plant", cell: (c) => PLANT_NAME[c.getValue<string>()] },
  {
    id: "material",
    accessorFn: (r) => r.material_id,
    header: "Material",
    cell: (c) => (
      <>
        <span className="code">{c.row.original.material_id}</span>
        <span className="sub">{c.row.original.description} · {c.row.original.material_type}</span>
      </>
    ),
  },
  { accessorKey: "available_qty", header: "In stock", meta: { num: true }, cell: (c) => qty(c.getValue<number>(), c.row.original.uom) },
  { accessorKey: "reorder_point_qty", header: "Reorder level", meta: { num: true }, cell: (c) => qty(c.getValue<number>(), c.row.original.uom) },
  { accessorKey: "days_on_hand", header: "Days of cover", meta: { num: true }, cell: (c) => fmtNum1(c.getValue<number | null>()) },
  { accessorKey: "lead_time_days", header: "Lead time (days)", meta: { num: true } },
  { accessorKey: "projected_runout_date", header: "Runs out", cell: (c) => fmtDate(c.getValue<string | null>()) },
  { accessorKey: "suggested_qty", header: "Order qty", meta: { num: true }, cell: (c) => <strong>{qty(c.getValue<number>(), c.row.original.uom)}</strong> },
  { accessorKey: "estimated_cost_inr", header: "Cost (₹)", meta: { num: true }, cell: (c) => fmtInrFull(c.getValue<number>()) },
  { accessorKey: "reason", header: "Why it is on the list", meta: { wrap: true }, enableSorting: false },
];

function Detail({ r }: { r: ReorderRow }) {
  const items: [string, string][] = [
    ["Safety stock", `${fmtQty(r.safety_stock_qty)} ${r.uom}`],
    ["Max stock", `${fmtQty(r.max_stock_qty)} ${r.uom}`],
    ["Open purchase orders", `${fmtQty(r.open_po_qty)} ${r.uom}`],
    ["Open purchase requests", `${fmtQty(r.open_pr_qty)} ${r.uom}`],
    ["Average daily demand", r.avg_daily_demand_qty == null ? "–" : `${fmtNum1(r.avg_daily_demand_qty)} ${r.uom}`],
    ["Latest order date", fmtDate(r.latest_order_date)],
    ["Criticality", r.criticality],
    ["Unit cost", fmtInrFull(r.unit_cost_inr)],
    ["Order quantity basis", r.suggested_qty_source],
  ];
  return (
    <dl className="detail__grid">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ReorderScreen({ selection }: { selection: Selection }) {
  const data = useDataset("reorder_list");
  const { reset } = useSelection();
  const [urg, setUrg] = useState<Urgency[]>([]);
  const [toast, setToast] = useState(false);

  const scoped = useMemo(() => (data.status === "ready" ? sortReorder(filterByScope(data.data.rows, selection)) : []), [data, selection]);
  const shown = useMemo(() => filterUrgency(scoped, urg), [scoped, urg]);
  const counts = urgencyCounts(scoped);

  if (data.status === "loading")
    return (
      <div className="stack">
        <LoadingKpis />
        <LoadingTable rows={8} />
      </div>
    );
  if (data.status === "error") return <ErrorState what="reorder_list.json" error={data.error} onRetry={data.retry} />;

  const toggle = (u: Urgency) => setUrg((cur) => (cur.includes(u) ? cur.filter((x) => x !== u) : [...cur, u]));
  const exportCsv = () => {
    const blob = new Blob([toCsv(shown)], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "reorder-list.csv";
    a.click();
    URL.revokeObjectURL(a.href);
    setToast(true);
    setTimeout(() => setToast(false), 4000);
  };
  const cost = shown.reduce((t, r) => t + r.estimated_cost_inr, 0);
  const calculated = shown.filter((r) => r.suggested_qty_source.startsWith("calculated")).length;

  return (
    <div className="stack">
      <div>
        <h2 className="section-title"><ClipboardList size={20} aria-hidden /> What to reorder</h2>
        <p className="section-sub">Materials below reorder level, or that will run out before a new delivery can arrive. Quantity first, rupees second.</p>
      </div>
      <p className="section-sub" id="urgency-hint">You can select more than one urgency card to see those urgencies together; select a selected card again to remove it.</p>
      <div className="grid grid--kpi5" role="group" aria-describedby="urgency-hint" aria-label="Filter by urgency">
        <Kpi hero label="Materials to reorder" value={fmtQty(scoped.length)} unit="materials" sub={`${counts.CRITICAL} critical · ${counts.HIGH} high`} />
        {URGENCY_ORDER.map((u) => (
          <Kpi key={u} label={`${LABEL[u]} urgency`} icon={<UrgencyBadge urgency={u} />} value={fmtQty(counts[u])} unit="materials" sub={urg.includes(u) ? "Included in the list · select to remove" : urg.length ? "Select to add to the list" : "Select to filter the list"} pressed={urg.includes(u)} onClick={() => toggle(u)} />
        ))}
      </div>
      {data.data.urgency_rules ? (
        <Notice>
          <strong>How urgency is set.</strong> {URGENCY_ORDER.map((u) => `${LABEL[u]}: ${data.data.urgency_rules[u]}.`).join(" ")} Run-out uses days of cover and ignores open purchase orders — those are shown in the row details.
        </Notice>
      ) : null}
      <Panel
        title={`Reorder list (${shown.length}${urg.length ? ` of ${scoped.length}` : ""})`}
        caption={`Estimated cost of the lines shown: ${fmtInrCompact(cost)} (${fmtInrFull(cost)}). Order quantity is quantity per material in its own unit; ${calculated} of ${shown.length} quantities are calculated (order up to max stock, net of open PR/PO, rounded to MOQ and multiple), the rest come from the source recommendation.`}
        actions={
          <div className="seg-bar">
            {urg.length ? (
              <button type="button" className="btn btn--sm" onClick={() => setUrg([])}>Clear urgency filter</button>
            ) : null}
            <button type="button" className="btn btn--sm" onClick={exportCsv} disabled={!shown.length}>
              <Download size={14} aria-hidden /> Export CSV
            </button>
          </div>
        }
        flush
      >
        <DataTable
          data={shown}
          columns={columns}
          label="Reorder list"
          rowKey={(r) => `${r.plant_id}-${r.material_id}`}
          pageSize={20}
          renderDetail={(r) => <Detail r={r} />}
          empty={
            <EmptyState
              title="Nothing to reorder for this selection"
              action={<button type="button" className="btn" onClick={() => { setUrg([]); reset(); }}>Clear filters</button>}
            >
              No material in {selection.material || "this plant and type"} is below its reorder level or running out before delivery.
            </EmptyState>
          }
        />
      </Panel>
      {toast ? <div className="toast" role="status"><span>CSV exported ({shown.length} rows)</span></div> : null}
    </div>
  );
}
