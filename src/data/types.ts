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

// ---- Consumption, shutdowns, seasonality -------------------------------------------------
export interface ConsumptionSeries {
  plant_id: PlantId;
  material_id: string;
  material_type: MaterialType;
  q: number[]; // q[j] = net issued quantity on start_date + j
}
export interface ConsumptionDaily {
  start_date: string;
  end_date: string;
  days: number;
  shutdown_flags: Record<PlantId, string>; // "0"/"1" per day
  series: ConsumptionSeries[];
}
export interface ConsumptionMonthly {
  columns: string[]; // plant_id, material_type, material_id, month, qty, shutdown_days
  rows: [PlantId, MaterialType, string, string, number, number][];
}
export interface SeasonalityRow {
  plant_id: PlantId;
  material_type: MaterialType;
  calendar_month: string;
  avg_month_qty: number;
  index: number;
}
export interface Seasonality {
  basis: string;
  rows: SeasonalityRow[];
}
export interface ShutdownEvent {
  event_id: string;
  plant_id: PlantId;
  start_date: string;
  end_date: string;
  days: number;
  status: "COMPLETED" | "PLANNED";
  by_type: Partial<Record<MaterialType, { qty_during: number; avg_daily_during: number; avg_daily_before: number; ratio: number }>>;
}
export interface DuringOutsideType {
  plant_id: PlantId;
  material_type: MaterialType;
  shutdown_days: number;
  normal_days: number;
  ratio_during_vs_outside: number | null;
}
export interface DuringOutsideMaterial {
  plant_id: PlantId;
  material_id: string;
  material_type: MaterialType;
  avg_daily_during: number | null;
  avg_daily_outside: number | null;
  ratio: number | null;
}
export interface ShutdownsFile {
  history_end: string;
  note: string;
  shutdown_events: ShutdownEvent[];
  during_vs_outside_by_plant_type: DuringOutsideType[];
  during_vs_outside_by_material: DuringOutsideMaterial[];
  maintenance_columns: string[]; // order_id, plant_id, start_date, end_date, maintenance_type, status, zspr_zspn_lines, required_qty, requirement_date
  maintenance_orders: [string, PlantId, string, string, string, string, number, number, string][];
}

// ---- Forecast -----------------------------------------------------------------------------
export interface ForecastSeries {
  material_id: string;
  material_type: MaterialType;
  mean: number[];
  low: number[];
  high: number[];
}
export interface ForecastDaily {
  plant_id: PlantId;
  kind: "forecast";
  start_date: string;
  end_date: string;
  days: number;
  shutdown_flags: number[];
  planned_maintenance_qty: number[];
  series: ForecastSeries[];
}
export type TotalsLevel = "series" | "plant_type" | "plant" | "all";
export interface ForecastTotalRow {
  level: TotalsLevel;
  plant_id: PlantId | null;
  material_type: MaterialType | null;
  material_id: string | null;
  horizon_months: 3 | 6 | 12;
  window_start: string;
  window_end: string;
  forecast_total: number;
  range_low: number;
  range_high: number;
  shutdown_days_in_window: number | null;
}
export interface ForecastTotals {
  note: string;
  rows: ForecastTotalRow[];
}
export interface ForecastMeta {
  generatedAt: string;
  experiment_id: string;
  preset: string;
  best_model: string;
  model_note: string;
  forecast_window: { start: string; end: string };
  training_window: { start: string; end: string };
  series: number;
  caveats: string[];
  backtest_overall: { wape: number; bias: number; interval_coverage: number };
}

// ---- Accuracy (BACKTEST on 2025) -----------------------------------------------------------
export interface AccuracySeries {
  material_id: string;
  material_type: MaterialType;
  actual: number[];
  predicted: number[];
  low: number[];
  high: number[];
}
export interface AccuracyDaily {
  plant_id: PlantId;
  kind: "backtest";
  start_date: string;
  end_date: string;
  days: number;
  note: string;
  shutdown_flags: number[];
  series: AccuracySeries[];
}
export interface AccuracyTotalRow {
  level: TotalsLevel;
  plant_id: PlantId | null;
  material_type: MaterialType | null;
  material_id: string | null;
  horizon_months: 3 | 6 | 12;
  window_start: string;
  window_end: string;
  actual: number;
  predicted: number;
  error: number;
  pct_error: number | null;
}
export interface AccuracyTotals {
  note: string;
  rows: AccuracyTotalRow[];
}
export interface AccuracyShutdownRow {
  plant_id: PlantId;
  material_type: MaterialType | "ALL";
  day_type: "shutdown" | "normal";
  days: number;
  wape_pct: number | null;
  bias_pct: number | null;
  interval_coverage_pct: number | null;
}
export interface AccuracyShutdown {
  note: string;
  rows: AccuracyShutdownRow[];
}
export type Rating = "good" | "fair" | "poor";
export interface AccuracyMaterialRow {
  plant_id: PlantId;
  material_type: MaterialType;
  material_id: string;
  wape_pct: number | null;
  bias_pct: number | null;
  interval_coverage_pct: number | null;
  wape_shutdown_pct: number | null;
  wape_normal_pct: number | null;
  rating: Rating;
  rank: number;
}
export interface AccuracyByMaterial {
  note: string;
  rows: AccuracyMaterialRow[];
}

// ---- Spend ----------------------------------------------------------------------------------
export interface SpendRow {
  month: string;
  plant_id: PlantId;
  material_type: MaterialType;
  shutdown_driven?: "Y" | "N";
  plan_value_inr: number;
  actual_po_value_inr: number;
  actual_gr_value_inr: number;
  variance_inr: number;
  variance_pct: number | null;
}
export interface SpendFile {
  months: string[];
  note: string;
  rows: SpendRow[];
  monthly_totals: SpendRow[];
  largest_monthly_variances: SpendRow[];
}

export interface DataGap {
  id: string;
  question: string;
  status: string;
  detail: string;
  file: string;
}
export interface DataGaps {
  gaps: DataGap[];
}

export interface DatasetMap {
  manifest: Manifest;
  stock_current: StockCurrent;
  slow_non_moving_obsolete: MovementFile;
  kpi_monthly: KpiFile;
  reorder_list: ReorderFile;
  consumption_daily: ConsumptionDaily;
  consumption_monthly: ConsumptionMonthly;
  seasonality: Seasonality;
  shutdowns: ShutdownsFile;
  forecast_totals: ForecastTotals;
  forecast_meta: ForecastMeta;
  forecast_daily_HZL_DEMO_01: ForecastDaily;
  forecast_daily_HZL_DEMO_02: ForecastDaily;
  accuracy_totals: AccuracyTotals;
  accuracy_shutdown: AccuracyShutdown;
  accuracy_by_material: AccuracyByMaterial;
  accuracy_daily_HZL_DEMO_01: AccuracyDaily;
  accuracy_daily_HZL_DEMO_02: AccuracyDaily;
  spend_plan_vs_actual: SpendFile;
  data_gaps: DataGaps;
}
export type DatasetName = keyof DatasetMap;
