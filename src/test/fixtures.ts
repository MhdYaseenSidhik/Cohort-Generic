import type { KpiFile, Manifest, MovementFile, ReorderFile, StockCurrent, StockRow } from "../data/types";

const stock = (o: Partial<StockRow>): StockRow => ({
  plant_id: "HZL_DEMO_01", material_type: "ZSPR", storage_location_code: "MAIN", storage_location_id: "x", material_id: "M1", description: "Bolt", uom: "EA",
  criticality: "ESSENTIAL", abc_class: "A", xyz_class: "X", available_qty: 100, unit_cost_inr: 10, value_inr: 1000, inventory_status: "NORMAL", as_of_date: "2025-12-31", ...o,
});

export const STOCK_ROWS: StockRow[] = [
  stock({ material_id: "M1" }),
  stock({ material_id: "M2", material_type: "ZSPN", storage_location_code: "CONS", uom: "L", available_qty: 50, value_inr: 5000, inventory_status: "UNDERSTOCK" }),
  stock({ material_id: "M3", storage_location_code: "CONS", available_qty: 20, value_inr: 200 }),
  stock({ plant_id: "HZL_DEMO_02", material_id: "M1", available_qty: 7, value_inr: 70 }),
];

export const manifest: Manifest = { generatedAt: "2026-12-08T00:00:00Z", dataThrough: "2025-12-31", plants: ["HZL_DEMO_01", "HZL_DEMO_02"], materialTypes: ["ZSPR", "ZSPN"], disclaimer: "Simulated demo data (fixture).", reconciled: true, files: [] };
export const stockCurrent: StockCurrent = { as_of_date: "2025-12-31", note: "", rows: STOCK_ROWS };
export const movement: MovementFile = {
  as_of_date: "2025-12-31", note: "Every line is ACTIVE.", classes_present: ["ACTIVE"],
  rows: STOCK_ROWS.map((r) => ({ ...r, movement_class: "ACTIVE", days_on_hand: 10, last_any_movement: "2025-12-31", last_receipt: "2025-12-01", days_since_last_movement: 0, days_since_last_issue: 0, days_since_last_receipt: 30, above_max_qty: 0, above_max_value_inr: 0, stagnation_bucket: "0-30d" })),
};
const kpi = (plant: "HZL_DEMO_01" | "HZL_DEMO_02", month: string, worse: string[]) => ({
  month, plant_id: plant, gross_inventory_qty: 1, gross_inventory_value_inr: 4767976378, inventory_turnover: 7.4, days_of_cover: 43.6, stockout_lines: 0, stock_lines: 50, critical_spare_availability_pct: 100,
  inventory_turnover_trend: "better" as const, days_of_cover_trend: worse.length ? ("worse" as const) : ("flat" as const), stockout_lines_trend: "flat" as const, critical_spare_availability_pct_trend: "flat" as const, gross_inventory_value_inr_trend: "flat" as const, worsening_kpis: worse,
});
export const kpiFile: KpiFile = { scenario: "S", trend_rules: { days_of_cover: "lower is better" }, rows: [kpi("HZL_DEMO_01", "2025-11", []), kpi("HZL_DEMO_01", "2025-12", ["days_of_cover"]), kpi("HZL_DEMO_02", "2025-12", [])] };
export const reorderFile: ReorderFile = {
  as_of_date: "2025-12-31", note: "", urgency_rules: { CRITICAL: "c", HIGH: "h", MEDIUM: "m", LOW: "l" },
  rows: [
    { plant_id: "HZL_DEMO_01", material_type: "ZSPR", material_id: "M1", description: "Bolt", uom: "EA", criticality: "ESSENTIAL", urgency: "LOW", available_qty: 5, safety_stock_qty: 1, reorder_point_qty: 9, max_stock_qty: 50, open_po_qty: 0, open_pr_qty: 0, avg_daily_demand_qty: 1, days_on_hand: 5, lead_time_days: 3, projected_runout_date: "2026-01-05", latest_order_date: null, below_reorder_level: true, runout_before_lead_time: false, suggested_qty: 45, suggested_qty_source: "calculated: x", estimated_cost_inr: 450, unit_cost_inr: 10, reason: "available 5 EA is below reorder point 9", as_of_date: "2025-12-31" },
    { plant_id: "HZL_DEMO_01", material_type: "ZSPN", material_id: "M2", description: "Oil", uom: "L", criticality: "VITAL", urgency: "CRITICAL", available_qty: 1, safety_stock_qty: 1, reorder_point_qty: 9, max_stock_qty: 50, open_po_qty: 0, open_pr_qty: 0, avg_daily_demand_qty: 1, days_on_hand: 1, lead_time_days: 9, projected_runout_date: "2026-01-01", latest_order_date: null, below_reorder_level: true, runout_before_lead_time: true, suggested_qty: 49, suggested_qty_source: "Neon reorder_recommendation", estimated_cost_inr: 4900, unit_cost_inr: 100, reason: "cover shorter than lead time", as_of_date: "2025-12-31" },
    { plant_id: "HZL_DEMO_02", material_type: "ZSPR", material_id: "M1", description: "Bolt", uom: "EA", criticality: "ESSENTIAL", urgency: "HIGH", available_qty: 5, safety_stock_qty: 1, reorder_point_qty: 9, max_stock_qty: 50, open_po_qty: 0, open_pr_qty: 0, avg_daily_demand_qty: 1, days_on_hand: 5, lead_time_days: 3, projected_runout_date: "2026-01-02", latest_order_date: null, below_reorder_level: true, runout_before_lead_time: true, suggested_qty: 10, suggested_qty_source: "calculated: x", estimated_cost_inr: 100, unit_cost_inr: 10, reason: "r", as_of_date: "2025-12-31" },
  ],
};

export const FILES: Record<string, unknown> = { manifest, stock_current: stockCurrent, slow_non_moving_obsolete: movement, kpi_monthly: kpiFile, reorder_list: reorderFile };
