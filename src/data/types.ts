// Typed models matching public/data/SCHEMA.md. Only the fields the screens read are listed.
export type PlantId = "HZL_DEMO_01" | "HZL_DEMO_02";
export type MaterialType = "ZSPR" | "ZSPN";

export interface ManifestFile {
  file: string;
  rows: number;
  purpose: string;
  grain: string;
  bytes: number;
  sync_name?: string;
  extracted_at?: string;
}
export interface Manifest {
  generatedAt: string;
  dataThrough: string;
  plants: PlantId[];
  materialTypes: MaterialType[];
  disclaimer: string;
  reconciled: boolean;
  files: ManifestFile[];
}

export interface StockRow {
  plant_id: PlantId;
  material_type: MaterialType;
  storage_location_code: string;
  storage_location_id: string;
  material_id: string;
  description: string;
  uom: string;
  criticality: string;
  abc_class: string;
  xyz_class: string;
  available_qty: number;
  unit_cost_inr: number;
  value_inr: number;
  inventory_status: "NORMAL" | "UNDERSTOCK" | "CRITICAL_SHORTAGE";
  as_of_date: string;
}
export interface StockCurrent {
  as_of_date: string;
  note: string;
  rows: StockRow[];
}

export type MovementClass = "ACTIVE" | "SLOW_MOVING" | "NON_MOVING" | "OBSOLETE";
export interface MovementRow {
  plant_id: PlantId;
  material_type: MaterialType;
  storage_location_code: string;
  material_id: string;
  description: string;
  uom: string;
  movement_class: MovementClass | string;
  available_qty: number;
  value_inr: number;
  days_on_hand: number | null;
  last_any_movement: string | null;
  last_receipt: string | null;
  days_since_last_movement: number | null;
  days_since_last_issue: number | null;
  days_since_last_receipt: number | null;
  above_max_qty: number;
  above_max_value_inr: number;
  stagnation_bucket: string;
}
export interface MovementFile {
  as_of_date: string;
  note: string;
  classes_present: string[];
  rows: MovementRow[];
}

export type Trend = "better" | "worse" | "flat" | null;
export interface KpiRow {
  month: string;
  plant_id: PlantId;
  gross_inventory_qty: number | null;
  gross_inventory_value_inr: number | null;
  inventory_turnover: number | null;
  days_of_cover: number | null;
  stockout_lines: number | null;
  stock_lines: number | null;
  critical_spare_availability_pct: number | null;
  inventory_turnover_trend: Trend;
  days_of_cover_trend: Trend;
  stockout_lines_trend: Trend;
  critical_spare_availability_pct_trend: Trend;
  gross_inventory_value_inr_trend: Trend;
  worsening_kpis: string[];
}
export interface KpiFile {
  scenario: string;
  trend_rules: Record<string, string>;
  rows: KpiRow[];
}

export type Urgency = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
export interface ReorderRow {
  plant_id: PlantId;
  material_type: MaterialType;
  material_id: string;
  description: string;
  uom: string;
  criticality: string;
  urgency: Urgency;
  available_qty: number;
  safety_stock_qty: number;
  reorder_point_qty: number;
  max_stock_qty: number;
  open_po_qty: number;
  open_pr_qty: number;
  avg_daily_demand_qty: number | null;
  days_on_hand: number | null;
  lead_time_days: number;
  projected_runout_date: string | null;
  latest_order_date: string | null;
  below_reorder_level: boolean;
  runout_before_lead_time: boolean;
  suggested_qty: number;
  suggested_qty_source: string;
  estimated_cost_inr: number;
  unit_cost_inr: number;
  reason: string;
  as_of_date: string;
}
export interface ReorderFile {
  as_of_date: string;
  note: string;
  urgency_rules: Record<Urgency, string>;
  rows: ReorderRow[];
}

export interface DatasetMap {
  manifest: Manifest;
  stock_current: StockCurrent;
  slow_non_moving_obsolete: MovementFile;
  kpi_monthly: KpiFile;
  reorder_list: ReorderFile;
}
export type DatasetName = keyof DatasetMap;
