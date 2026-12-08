import type { KpiRow, MaterialType, MovementRow, PlantId, ReorderRow, StockRow, Urgency } from "./types";
import type { Selection } from "../state/selection";
import { plantsInScope } from "../state/selection";

interface Scoped {
  plant_id: PlantId;
  material_type: MaterialType;
  material_id: string;
}

/** Keep rows in the selected plant(s), material type and (optionally) single material. */
export function filterByScope<T extends Scoped>(rows: T[], s: Selection): T[] {
  const plants = plantsInScope(s);
  return rows.filter(
    (r) =>
      plants.includes(r.plant_id) &&
      (s.type === "all" || r.material_type === s.type) &&
      (!s.material || r.material_id === s.material),
  );
}

export interface UomQty {
  uom: string;
  qty: number;
  lines: number;
}

/** Quantities are summed per unit of measure only; different units are never added. */
export function qtyByUom(rows: { uom: string; available_qty: number }[]): UomQty[] {
  const m = new Map<string, UomQty>();
  for (const r of rows) {
    const e = m.get(r.uom) ?? { uom: r.uom, qty: 0, lines: 0 };
    e.qty += r.available_qty;
    e.lines += 1;
    m.set(r.uom, e);
  }
  return [...m.values()].sort((a, b) => a.uom.localeCompare(b.uom));
}

export function sumValue(rows: { value_inr: number }[]): number {
  return rows.reduce((t, r) => t + (r.value_inr ?? 0), 0);
}

export interface Split {
  key: string;
  value_inr: number;
  lines: number;
  qty: UomQty[];
}

function splitBy<T extends StockRow>(rows: T[], keyOf: (r: T) => string): Split[] {
  const groups = new Map<string, T[]>();
  for (const r of rows) {
    const k = keyOf(r);
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  return [...groups.entries()]
    .map(([key, g]) => ({ key, value_inr: sumValue(g), lines: g.length, qty: qtyByUom(g) }))
    .sort((a, b) => b.value_inr - a.value_inr);
}
export const splitByType = (rows: StockRow[]): Split[] => splitBy(rows, (r) => r.material_type);
export const splitByLocation = (rows: StockRow[]): Split[] => splitBy(rows, (r) => r.storage_location_code);

/** Value per storage location, stacked by material type (rupees are additive). */
export function locationByType(rows: StockRow[]): { locations: string[]; types: MaterialType[]; value: Record<string, Record<string, number>> } {
  const locations = splitByLocation(rows).map((s) => s.key);
  const types = [...new Set(rows.map((r) => r.material_type))].sort() as MaterialType[];
  const value: Record<string, Record<string, number>> = {};
  for (const t of types) {
    value[t] = {};
    for (const l of locations) value[t][l] = sumValue(rows.filter((r) => r.material_type === t && r.storage_location_code === l));
  }
  return { locations, types, value };
}

export const STOCK_CLASSES = ["SLOW_MOVING", "NON_MOVING", "OBSOLETE"] as const;
export type StockClass = (typeof STOCK_CLASSES)[number];

export interface ClassSummary {
  cls: StockClass;
  lines: number;
  value_inr: number;
  qty: UomQty[];
  maxDaysNotMoved: number | null;
}

export function classSummary(rows: MovementRow[]): ClassSummary[] {
  return STOCK_CLASSES.map((cls) => {
    const g = rows.filter((r) => r.movement_class === cls);
    const days = g.map((r) => r.days_since_last_movement).filter((d): d is number => d != null);
    return {
      cls,
      lines: g.length,
      value_inr: sumValue(g),
      qty: qtyByUom(g),
      maxDaysNotMoved: days.length ? Math.max(...days) : null,
    };
  });
}

export const rowsInClass = (rows: MovementRow[], cls: StockClass): MovementRow[] =>
  rows.filter((r) => r.movement_class === cls).sort((a, b) => (b.days_since_last_movement ?? 0) - (a.days_since_last_movement ?? 0));

/** Longest since the last goods receipt — a real field even when no line is slow-moving. */
export function longestSinceReceipt(rows: MovementRow[], n: number): MovementRow[] {
  return rows
    .filter((r) => r.days_since_last_receipt != null)
    .sort((a, b) => (b.days_since_last_receipt ?? 0) - (a.days_since_last_receipt ?? 0))
    .slice(0, n);
}

export const KPI_KEYS = [
  { key: "inventory_turnover", label: "Inventory turnover", unit: "x", trend: "inventory_turnover_trend" },
  { key: "days_of_cover", label: "Days of cover", unit: "days", trend: "days_of_cover_trend" },
  { key: "stockout_lines", label: "Stock-out lines", unit: "lines", trend: "stockout_lines_trend" },
  { key: "critical_spare_availability_pct", label: "Critical spare availability", unit: "%", trend: "critical_spare_availability_pct_trend" },
  { key: "gross_inventory_value_inr", label: "Gross inventory value", unit: "INR", trend: "gross_inventory_value_inr_trend" },
] as const;
export type KpiKey = (typeof KPI_KEYS)[number]["key"];

export function kpiSeries(rows: KpiRow[], plant: PlantId): KpiRow[] {
  return rows.filter((r) => r.plant_id === plant).sort((a, b) => a.month.localeCompare(b.month));
}

/** Latest month that has a value for the KPI (months before 2022-12 are null in the source). */
export function latestKpi(rows: KpiRow[], plant: PlantId): KpiRow | undefined {
  const s = kpiSeries(rows, plant);
  return s[s.length - 1];
}

export const URGENCY_ORDER: Urgency[] = ["CRITICAL", "HIGH", "MEDIUM", "LOW"];

export function urgencyCounts(rows: ReorderRow[]): Record<Urgency, number> {
  const c: Record<Urgency, number> = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
  for (const r of rows) c[r.urgency] += 1;
  return c;
}

export function filterUrgency(rows: ReorderRow[], urgencies: Urgency[]): ReorderRow[] {
  return urgencies.length ? rows.filter((r) => urgencies.includes(r.urgency)) : rows;
}

/** Most urgent first, then earliest run-out date, then largest cost. */
export function sortReorder(rows: ReorderRow[]): ReorderRow[] {
  return [...rows].sort(
    (a, b) =>
      URGENCY_ORDER.indexOf(a.urgency) - URGENCY_ORDER.indexOf(b.urgency) ||
      (a.projected_runout_date ?? "9999").localeCompare(b.projected_runout_date ?? "9999") ||
      b.estimated_cost_inr - a.estimated_cost_inr,
  );
}

/** Materials available to the picker for the current plant/type scope (material ignored). */
export function materialOptions(rows: StockRow[], s: Selection): { id: string; description: string; uom: string; type: MaterialType }[] {
  const scoped = filterByScope(rows, { ...s, material: "" });
  const m = new Map<string, { id: string; description: string; uom: string; type: MaterialType }>();
  for (const r of scoped) if (!m.has(r.material_id)) m.set(r.material_id, { id: r.material_id, description: r.description, uom: r.uom, type: r.material_type });
  return [...m.values()].sort((a, b) => a.id.localeCompare(b.id));
}
