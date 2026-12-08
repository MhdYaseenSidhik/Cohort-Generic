import type { ReorderRow } from "../../data/types";

const esc = (v: string | number | null): string => {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV of the reorder rows currently shown. */
export function toCsv(rows: ReorderRow[]): string {
  const head = ["plant_id", "material_id", "description", "material_type", "urgency", "uom", "available_qty", "reorder_point_qty", "days_on_hand", "lead_time_days", "projected_runout_date", "suggested_qty", "estimated_cost_inr", "reason"] as const;
  return [head.join(","), ...rows.map((r) => head.map((h) => esc(r[h])).join(","))].join("\n");
}
