import type { AccuracyTotalRow, ForecastTotalRow, MaterialType, PlantId } from "./types";
import type { Selection } from "../state/selection";
import { inScope } from "../state/selection";
import { plantChoice, sortUnits, uomOf, type UomMap } from "./units";

export const HORIZONS = [3, 6, 12] as const;
export type Horizon = (typeof HORIZONS)[number];

type Keyed = { level: string; plant_id: PlantId | null; material_type: MaterialType | null; material_id: string | null; horizon_months: Horizon };

/** Series rows of one plant that fall in the type / material selection. */
function seriesIn<R extends Keyed>(rows: R[], s: Selection, plant: PlantId): R[] {
  const one = { ...s, plant: plantChoice(plant) };
  return rows.filter((r) => r.level === "series" && r.plant_id && inScope(one, { plant_id: r.plant_id, material_type: r.material_type, material_id: r.material_id }));
}

const byUnitThenHorizon = (a: { uom: string; horizon: Horizon }, b: { uom: string; horizon: Horizon }): number =>
  a.uom === b.uom ? a.horizon - b.horizon : sortUnits([a.uom, b.uom])[0] === a.uom ? -1 : 1;

export interface ForecastCell {
  uom: string;
  horizon: Horizon;
  materials: number;
  forecast: number;
  low: number;
  high: number;
  windowStart: string;
  windowEnd: string;
}

/**
 * Expected quantity per unit of measure and horizon for one plant. Units are never mixed: the published
 * plant_type / plant rows add EA, L and SET together, so the figure is rebuilt from the published series
 * rows and grouped per unit. Low/high are the series ranges of forecast_totals.json added up exactly as
 * the file does; no daily quantiles are summed.
 */
export function forecastByUnit(rows: ForecastTotalRow[], s: Selection, plant: PlantId, uoms: UomMap): ForecastCell[] {
  const out = new Map<string, ForecastCell>();
  for (const r of seriesIn(rows, s, plant)) {
    const uom = uomOf(uoms, r.material_id ?? "");
    const k = `${uom}|${r.horizon_months}`;
    const c = out.get(k) ?? { uom, horizon: r.horizon_months, materials: 0, forecast: 0, low: 0, high: 0, windowStart: r.window_start, windowEnd: r.window_end };
    c.materials += 1;
    c.forecast += r.forecast_total;
    c.low += r.range_low;
    c.high += r.range_high;
    out.set(k, c);
  }
  return [...out.values()].sort(byUnitThenHorizon);
}

export interface AccuracyCell {
  uom: string;
  horizon: Horizon;
  materials: number;
  actual: number;
  predicted: number;
  error: number;
  pctError: number | null;
  windowStart: string;
  windowEnd: string;
}

/** Backtest totals per unit: error = predicted - actual; the percentage is recomputed from the sums, never averaged. */
export function accuracyByUnit(rows: AccuracyTotalRow[], s: Selection, plant: PlantId, uoms: UomMap): AccuracyCell[] {
  const out = new Map<string, AccuracyCell & { _pub: number | null }>();
  for (const r of seriesIn(rows, s, plant)) {
    const uom = uomOf(uoms, r.material_id ?? "");
    const k = `${uom}|${r.horizon_months}`;
    const c = out.get(k) ?? { uom, horizon: r.horizon_months, materials: 0, actual: 0, predicted: 0, error: 0, pctError: null, windowStart: r.window_start, windowEnd: r.window_end, _pub: null };
    c.materials += 1;
    c.actual += r.actual;
    c.predicted += r.predicted;
    c.error += r.error;
    c._pub = r.pct_error;
    out.set(k, c);
  }
  return [...out.values()]
    .map(({ _pub, ...c }) => ({ ...c, pctError: c.materials === 1 ? _pub : c.actual ? (c.error / c.actual) * 100 : null }))
    .sort(byUnitThenHorizon);
}

export const unitsIn = (cells: { uom: string }[]): string[] => sortUnits([...new Set(cells.map((c) => c.uom))]);

/** Shutdown days in a window are a count of days, published per plant row (all materials share the plant calendar). */
export function shutdownDays(rows: ForecastTotalRow[], plant: PlantId): Record<Horizon, number | null> {
  const r = (h: Horizon) => rows.find((x) => x.level === "plant" && x.plant_id === plant && x.horizon_months === h)?.shutdown_days_in_window ?? null;
  return { 3: r(3), 6: r(6), 12: r(12) };
}

export interface SeriesTotals {
  plant_id: PlantId;
  material_type: MaterialType;
  material_id: string;
  uom: string;
  forecast: Record<Horizon, number>;
  low: Record<Horizon, number>;
  high: Record<Horizon, number>;
}
/** One row per plant x material with 3 / 6 / 12-month quantities, for the detail table. */
export function forecastSeriesTable(rows: ForecastTotalRow[], s: Selection, uoms: UomMap): SeriesTotals[] {
  const m = new Map<string, SeriesTotals>();
  for (const r of rows) {
    if (r.level !== "series" || !r.plant_id || !r.material_type || !r.material_id) continue;
    if (!inScope(s, { plant_id: r.plant_id, material_type: r.material_type, material_id: r.material_id })) continue;
    const k = `${r.plant_id}|${r.material_id}`;
    const e = m.get(k) ?? { plant_id: r.plant_id, material_type: r.material_type, material_id: r.material_id, uom: uomOf(uoms, r.material_id), forecast: { 3: 0, 6: 0, 12: 0 }, low: { 3: 0, 6: 0, 12: 0 }, high: { 3: 0, 6: 0, 12: 0 } };
    e.forecast[r.horizon_months] = r.forecast_total;
    e.low[r.horizon_months] = r.range_low;
    e.high[r.horizon_months] = r.range_high;
    m.set(k, e);
  }
  return [...m.values()];
}
