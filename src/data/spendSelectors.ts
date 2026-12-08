import type { AccuracyMaterialRow, AccuracyShutdownRow, MaterialType, PlantId, SpendRow } from "./types";
import type { Selection } from "../state/selection";
import { inScope, plantsInScope } from "../state/selection";

// ---------------------------------------------------------------- spend (rupees only; no quantity plan exists)
export interface SpendMonth {
  month: string;
  plan: number;
  actualPo: number;
  actualGr: number;
  variance: number; // plan - actual PO, as stored
  variancePct: number | null; // recomputed from the sums
}

/** Spend has no material column: a single material cannot be split out, so the type/plant scope applies. */
export function spendRowsInScope(rows: SpendRow[], s: Selection): SpendRow[] {
  return rows.filter((r) => inScope({ ...s, material: "" }, r));
}

export function spendByMonth(rows: SpendRow[]): SpendMonth[] {
  const m = new Map<string, SpendMonth>();
  for (const r of rows) {
    const e = m.get(r.month) ?? { month: r.month, plan: 0, actualPo: 0, actualGr: 0, variance: 0, variancePct: null };
    e.plan += r.plan_value_inr;
    e.actualPo += r.actual_po_value_inr;
    e.actualGr += r.actual_gr_value_inr;
    e.variance += r.variance_inr;
    m.set(r.month, e);
  }
  return [...m.values()]
    .map((e) => ({ ...e, variancePct: e.plan ? (e.variance / e.plan) * 100 : null }))
    .sort((a, b) => a.month.localeCompare(b.month));
}

export interface SpendTotal {
  plan: number;
  actualPo: number;
  actualGr: number;
  variance: number;
  variancePct: number | null;
}
export function spendTotal(rows: SpendRow[]): SpendTotal {
  const t = rows.reduce((a, r) => ({ plan: a.plan + r.plan_value_inr, actualPo: a.actualPo + r.actual_po_value_inr, actualGr: a.actualGr + r.actual_gr_value_inr, variance: a.variance + r.variance_inr }), { plan: 0, actualPo: 0, actualGr: 0, variance: 0 });
  return { ...t, variancePct: t.plan ? (t.variance / t.plan) * 100 : null };
}

export interface SpendLine extends SpendMonth {
  plant: PlantId;
  type: MaterialType;
}
/** One row per plant x type x month, largest absolute variance first. */
export function spendLines(rows: SpendRow[]): SpendLine[] {
  const m = new Map<string, SpendRow[]>();
  for (const r of rows) m.set(`${r.plant_id}|${r.material_type}|${r.month}`, [...(m.get(`${r.plant_id}|${r.material_type}|${r.month}`) ?? []), r]);
  return [...m.entries()]
    .map(([k, g]) => {
      const [plant, type] = k.split("|") as [PlantId, MaterialType];
      return { plant, type, ...spendByMonth(g)[0] };
    })
    .sort((a, b) => Math.abs(b.variance) - Math.abs(a.variance));
}

export function splitByType(rows: SpendRow[], plant: PlantId): { type: MaterialType; total: SpendTotal }[] {
  return (["ZSPR", "ZSPN"] as MaterialType[])
    .map((type) => ({ type, rows: rows.filter((r) => r.plant_id === plant && r.material_type === type) }))
    .filter((x) => x.rows.length)
    .map((x) => ({ type: x.type, total: spendTotal(x.rows) }));
}

// ---------------------------------------------------------------- accuracy: shutdown vs normal and by material
export interface DayTypePair {
  label: string;
  shutdown: AccuracyShutdownRow | null;
  normal: AccuracyShutdownRow | null;
}
/** Published rows per plant x type (type "all" uses the published ALL rows). */
export function shutdownPairs(rows: AccuracyShutdownRow[], s: Selection): { plant: PlantId; pairs: DayTypePair[] }[] {
  return plantsInScope(s).map((plant) => {
    const types: (MaterialType | "ALL")[] = s.type === "all" ? ["ZSPR", "ZSPN", "ALL"] : [s.type];
    return {
      plant,
      pairs: types.map((t) => ({
        label: t === "ALL" ? "ZSPR + ZSPN" : t,
        shutdown: rows.find((r) => r.plant_id === plant && r.material_type === t && r.day_type === "shutdown") ?? null,
        normal: rows.find((r) => r.plant_id === plant && r.material_type === t && r.day_type === "normal") ?? null,
      })),
    };
  });
}

export const materialRows = (rows: AccuracyMaterialRow[], s: Selection): AccuracyMaterialRow[] => rows.filter((r) => inScope(s, r));

export interface RatingCount {
  good: number;
  fair: number;
  poor: number;
}
export function ratingCounts(rows: AccuracyMaterialRow[]): RatingCount {
  const c = { good: 0, fair: 0, poor: 0 };
  for (const r of rows) c[r.rating] += 1;
  return c;
}
