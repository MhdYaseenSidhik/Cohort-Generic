import type { ColumnDef } from "@tanstack/react-table";
import { Archive, CalendarClock } from "lucide-react";
import type { MovementRow } from "../../data/types";
import { classSummary, longestSinceReceipt, rowsInClass, STOCK_CLASSES, type StockClass } from "../../data/selectors";
import { fmtDate, fmtInrCompact, fmtInrFull, fmtQty, PLANT_NAME } from "../../data/format";
import { CLASS_LABEL } from "../../components/Badges";
import { DataTable } from "../../components/DataTable";
import { Kpi } from "../../components/Kpi";
import { Notice } from "../../components/States";
import { Panel } from "../../components/Panel";

const qtyCell = (c: { getValue: () => unknown; row: { original: MovementRow } }) => (
  <>
    {fmtQty(c.getValue() as number)}
    <span className="unit">{c.row.original.uom}</span>
  </>
);

const cols: ColumnDef<MovementRow>[] = [
  { accessorKey: "plant_id", header: "Plant", cell: (c) => PLANT_NAME[c.getValue<string>()] },
  { accessorKey: "material_id", header: "Material", cell: (c) => <span className="code">{c.getValue<string>()}</span> },
  { accessorKey: "description", header: "Description" },
  { accessorKey: "material_type", header: "Type" },
  { accessorKey: "storage_location_code", header: "Location" },
  { accessorKey: "available_qty", header: "Qty", meta: { num: true }, cell: qtyCell },
  { accessorKey: "value_inr", header: "Value (₹)", meta: { num: true }, cell: (c) => fmtInrFull(c.getValue<number>()) },
  { accessorKey: "days_since_last_movement", header: "Days not moved", meta: { num: true }, cell: (c) => fmtQty(c.getValue<number | null>()) },
  { accessorKey: "last_any_movement", header: "Last movement", cell: (c) => fmtDate(c.getValue<string | null>()) },
];

const receiptCols: ColumnDef<MovementRow>[] = [
  { accessorKey: "plant_id", header: "Plant", cell: (c) => PLANT_NAME[c.getValue<string>()] },
  { accessorKey: "material_id", header: "Material", cell: (c) => <span className="code">{c.getValue<string>()}</span> },
  { accessorKey: "description", header: "Description" },
  { accessorKey: "storage_location_code", header: "Location" },
  { accessorKey: "available_qty", header: "Qty", meta: { num: true }, cell: qtyCell },
  { accessorKey: "value_inr", header: "Value (₹)", meta: { num: true }, cell: (c) => fmtInrFull(c.getValue<number>()) },
  { accessorKey: "days_since_last_receipt", header: "Days since receipt", meta: { num: true }, cell: (c) => fmtQty(c.getValue<number | null>()) },
  { accessorKey: "last_receipt", header: "Last receipt", cell: (c) => fmtDate(c.getValue<string | null>()) },
];

export function Movement({ rows, gapNote }: { rows: MovementRow[]; gapNote: string }) {
  const summary = classSummary(rows);
  const allEmpty = summary.every((s) => s.lines === 0);
  return (
    <div className="stack">
      <div className="grid grid--kpi" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(14rem, 1fr))" }}>
        {summary.map((s) => (
          <Kpi
            key={s.cls}
            label={CLASS_LABEL[s.cls]}
            value={s.lines ? fmtInrCompact(s.value_inr) : "None"}
            sub={
              s.lines
                ? `${s.lines} line${s.lines === 1 ? "" : "s"} · not moved for up to ${s.maxDaysNotMoved ?? "–"} days`
                : "No line is classified this way in the data"
            }
          />
        ))}
      </div>
      {allEmpty ? <Notice>{gapNote}</Notice> : null}
      {STOCK_CLASSES.map((c: StockClass) => (
        <Panel key={c} title={`${CLASS_LABEL[c]} materials`} caption="Value tied up and days since the last stock movement, longest first." flush>
          <DataTable
            data={rowsInClass(rows, c)}
            columns={cols}
            label={`${CLASS_LABEL[c]} materials`}
            rowKey={(r) => `${c}-${r.material_id}-${r.plant_id}-${r.storage_location_code}`}
            empty={
              <div className="state">
                <Archive size={20} className="state__icon" aria-hidden />
                <p className="state__title">No {CLASS_LABEL[c].toLowerCase()} materials</p>
                <p>No stock line in this selection is classified {CLASS_LABEL[c].toLowerCase()}.</p>
              </div>
            }
          />
        </Panel>
      ))}
      <Panel title="Longest since last goods receipt" caption="Days since the latest receipt (movement 101) — real data even though no line is slow-moving. Top 10." flush>
        <DataTable
          data={longestSinceReceipt(rows, 10)}
          columns={receiptCols}
          label="Longest since last goods receipt"
          rowKey={(r) => `r-${r.material_id}-${r.plant_id}-${r.storage_location_code}`}
          empty={
            <div className="state">
              <CalendarClock size={20} className="state__icon" aria-hidden />
              <p className="state__title">No receipts recorded for this selection</p>
            </div>
          }
          initialSort={[{ id: "days_since_last_receipt", desc: true }]}
        />
      </Panel>
    </div>
  );
}
