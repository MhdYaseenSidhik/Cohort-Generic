import type { AccuracyDaily, ConsumptionDaily, ConsumptionMonthly, ForecastDaily, MaterialType, PlantId, SeasonalityRow, ShutdownEvent } from "./types";
import type { Selection } from "../state/selection";
import { inScope } from "../state/selection";
import { addDays, daysBetween, plantChoice, sortUnits, sumArrays, uomOf, type UomMap } from "./units";

const one = (s: Selection, p: PlantId): Selection => ({ ...s, plant: plantChoice(p) });

// ---------------------------------------------------------------- consumption (history)
export function consumptionUnits(f: ConsumptionDaily, s: Selection, uoms: UomMap): string[] {
  const u = new Set<string>();
  for (const x of f.series) if (inScope(s, x)) u.add(uomOf(uoms, x.material_id));
  return sortUnits([...u]);
}

/** Daily quantity of the selection in ONE unit of measure for one plant. */
export function consumptionDaily(f: ConsumptionDaily, s: Selection, plant: PlantId, uoms: UomMap, unit: string): number[] {
  const rows = f.series.filter((x) => inScope(one(s, plant), x) && uomOf(uoms, x.material_id) === unit);
  return sumArrays(rows.map((r) => r.q), f.days);
}
export const seriesInScope = (f: ConsumptionDaily, s: Selection, plant: PlantId, uoms: UomMap, unit: string): number => f.series.filter((x) => inScope(one(s, plant), x) && uomOf(uoms, x.material_id) === unit).length;

export interface Span {
  start: number; // index of first day
  end: number; // index of last day (inclusive)
}
/** Consecutive 1-flags as index spans. */
export function flagSpans(flags: ArrayLike<string | number>): Span[] {
  const out: Span[] = [];
  let st = -1;
  for (let i = 0; i <= flags.length; i++) {
    const on = i < flags.length && Number(flags[i]) === 1;
    if (on && st < 0) st = i;
    if (!on && st >= 0) {
      out.push({ start: st, end: i - 1 });
      st = -1;
    }
  }
  return out;
}

export interface MonthPoint {
  month: string;
  qty: number;
  shutdownDays: number;
}
export function monthlyConsumption(f: ConsumptionMonthly, s: Selection, plant: PlantId, uoms: UomMap, unit: string): MonthPoint[] {
  const m = new Map<string, MonthPoint>();
  for (const [p, t, id, month, qty, sd] of f.rows) {
    if (!inScope(one(s, plant), { plant_id: p, material_type: t, material_id: id }) || uomOf(uoms, id) !== unit) continue;
    const e = m.get(month) ?? { month, qty: 0, shutdownDays: sd };
    e.qty += qty;
    m.set(month, e);
  }
  return [...m.values()].sort((a, b) => a.month.localeCompare(b.month));
}

export interface YearChange {
  month: string;
  qty: number;
  prevYear: number | null;
  changePct: number | null;
}
/** Same month, one year earlier: seasonality-free change (a ratio of two sums, never a sum of ratios). */
export function yearOnYear(points: MonthPoint[]): YearChange[] {
  const by = new Map(points.map((p) => [p.month, p.qty]));
  return points.map((p) => {
    const prev = by.get(`${Number(p.month.slice(0, 4)) - 1}${p.month.slice(4)}`) ?? null;
    return { month: p.month, qty: p.qty, prevYear: prev, changePct: prev ? ((p.qty - prev) / prev) * 100 : null };
  });
}

export interface SeasonLine {
  key: string;
  label: string;
  plant: PlantId;
  index: (number | null)[]; // 12 values, Jan..Dec
  source: "seasonality.json" | "derived from consumption_monthly.json";
}
/** Published seasonal index for plant x type; for one material it is derived from its own monthly quantities. */
export function seasonLines(rows: SeasonalityRow[], monthly: ConsumptionMonthly, s: Selection, plants: PlantId[], uoms: UomMap): SeasonLine[] {
  const out: SeasonLine[] = [];
  for (const p of plants) {
    if (s.material) {
      const unit = uoms.get(s.material);
      const pts = unit ? monthlyConsumption(monthly, s, p, uoms, unit) : [];
      const by = Array.from({ length: 12 }, (_, i) => pts.filter((x) => Number(x.month.slice(5)) === i + 1).map((x) => x.qty));
      const avg = by.map((a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null));
      const known = avg.filter((v): v is number => v != null);
      const mean = known.reduce((x, y) => x + y, 0) / (known.length || 1);
      out.push({ key: `${p}|${s.material}`, label: `${s.material}`, plant: p, index: avg.map((v) => (v == null || !mean ? null : v / mean)), source: "derived from consumption_monthly.json" });
      continue;
    }
    const types: MaterialType[] = s.type === "all" ? ["ZSPR", "ZSPN"] : [s.type];
    for (const t of types) {
      const r = rows.filter((x) => x.plant_id === p && x.material_type === t);
      out.push({ key: `${p}|${t}`, label: t, plant: p, index: Array.from({ length: 12 }, (_, i) => r.find((x) => Number(x.calendar_month) === i + 1)?.index ?? null), source: "seasonality.json" });
    }
  }
  return out;
}

export interface ShutdownEffect {
  event: ShutdownEvent;
  unit: string;
  duringAvg: number | null;
  beforeAvg: number | null;
  ratio: number | null;
}
/** Average daily quantity inside each completed shutdown vs the same number of days just before it (same unit). */
export function shutdownEffects(daily: number[], start: string, events: ShutdownEvent[], unit: string): ShutdownEffect[] {
  return events
    .filter((e) => e.status === "COMPLETED")
    .map((event) => {
      const a = daysBetween(start, event.start_date);
      const b = daysBetween(start, event.end_date);
      const n = b - a + 1;
      const during = daily.slice(a, b + 1);
      const before = a - n >= 0 ? daily.slice(a - n, a) : [];
      const duringAvg = during.length ? during.reduce((x, y) => x + y, 0) / during.length : null;
      const beforeAvg = before.length === n ? before.reduce((x, y) => x + y, 0) / n : null;
      return { event, unit, duringAvg, beforeAvg, ratio: duringAvg != null && beforeAvg ? duringAvg / beforeAvg : null };
    });
}

export interface DuringOutside {
  shutdownDays: number;
  normalDays: number;
  duringAvg: number | null;
  outsideAvg: number | null;
  ratio: number | null;
}
export function duringVsOutside(daily: number[], flags: string): DuringOutside {
  let d = 0, dn = 0, o = 0, on = 0;
  for (let i = 0; i < daily.length; i++) {
    if (flags[i] === "1") { d += daily[i]; dn += 1; } else { o += daily[i]; on += 1; }
  }
  const duringAvg = dn ? d / dn : null;
  const outsideAvg = on ? o / on : null;
  return { shutdownDays: dn, normalDays: on, duringAvg, outsideAvg, ratio: duringAvg != null && outsideAvg ? duringAvg / outsideAvg : null };
}

/** Last n days average, for "recent daily consumption". */
export const lastAvg = (a: number[], n: number): number | null => (a.length ? a.slice(-n).reduce((x, y) => x + y, 0) / Math.min(n, a.length) : null);

// ---------------------------------------------------------------- forecast (future)
export function forecastUnits(f: ForecastDaily, s: Selection, uoms: UomMap): string[] {
  return sortUnits([...new Set(f.series.filter((x) => inScope(s, { plant_id: f.plant_id, ...x })).map((x) => uomOf(uoms, x.material_id)))]);
}
/** Daily forecast mean of the selection in one unit. Only the mean is added; bounds are never summed. */
export function forecastMeanDaily(f: ForecastDaily, s: Selection, uoms: UomMap, unit: string): number[] {
  const rows = f.series.filter((x) => inScope(s, { plant_id: f.plant_id, ...x }) && uomOf(uoms, x.material_id) === unit);
  return sumArrays(rows.map((r) => r.mean), f.days);
}
export function forecastOfMaterial(f: ForecastDaily, materialId: string) {
  return f.series.find((x) => x.material_id === materialId) ?? null;
}
export const dateOf = (start: string, j: number): string => addDays(start, j);

// ---------------------------------------------------------------- accuracy (backtest)
export function accuracyUnits(f: AccuracyDaily, s: Selection, uoms: UomMap): string[] {
  return sortUnits([...new Set(f.series.filter((x) => inScope(s, { plant_id: f.plant_id, ...x })).map((x) => uomOf(uoms, x.material_id)))]);
}
export function accuracyDailySum(f: AccuracyDaily, s: Selection, uoms: UomMap, unit: string): { actual: number[]; predicted: number[] } {
  const rows = f.series.filter((x) => inScope(s, { plant_id: f.plant_id, ...x }) && uomOf(uoms, x.material_id) === unit);
  return { actual: sumArrays(rows.map((r) => r.actual), f.days), predicted: sumArrays(rows.map((r) => r.predicted), f.days) };
}

export interface DailyAccuracy {
  unit: string;
  materials: number;
  seriesDays: number;
  wapePct: number | null;
  biasPct: number | null;
  coveragePct: number | null;
}
/**
 * Day-by-day accuracy of the selection per unit: WAPE = sum|predicted - actual| / sum actual over all
 * series-days, bias = (sum predicted - sum actual) / sum actual, coverage = share of series-days whose
 * actual fell inside the 80% band. Each is computed from sums, never by adding percentages.
 */
export function dailyAccuracy(f: AccuracyDaily, s: Selection, uoms: UomMap): DailyAccuracy[] {
  const by = new Map<string, { n: number; abs: number; act: number; pred: number; inside: number; days: number }>();
  for (const x of f.series) {
    if (!inScope(s, { plant_id: f.plant_id, ...x })) continue;
    const u = uomOf(uoms, x.material_id);
    const e = by.get(u) ?? { n: 0, abs: 0, act: 0, pred: 0, inside: 0, days: 0 };
    e.n += 1;
    for (let j = 0; j < f.days; j++) {
      e.abs += Math.abs(x.predicted[j] - x.actual[j]);
      e.act += x.actual[j];
      e.pred += x.predicted[j];
      if (x.actual[j] >= x.low[j] && x.actual[j] <= x.high[j]) e.inside += 1;
      e.days += 1;
    }
    by.set(u, e);
  }
  return sortUnits([...by.keys()]).map((unit) => {
    const e = by.get(unit)!;
    return {
      unit,
      materials: e.n,
      seriesDays: e.days,
      wapePct: e.act ? (e.abs / e.act) * 100 : null,
      biasPct: e.act ? ((e.pred - e.act) / e.act) * 100 : null,
      coveragePct: e.days ? (e.inside / e.days) * 100 : null,
    };
  });
}

// ---------------------------------------------------------------- per-material consumption table
export interface MaterialConsumption {
  plant: PlantId;
  material_id: string;
  type: MaterialType;
  unit: string;
  avgLast365: number;
  total2025: number;
  duringAvg: number | null;
  outsideAvg: number | null;
  ratio: number | null;
  changePct: number | null; // last 365 days vs the 365 days before (ratio of two sums)
}
/** One row per plant x material: daily average in the last 365 days, on shutdown days and on normal days. */
export function materialConsumption(f: ConsumptionDaily, s: Selection, uoms: UomMap): MaterialConsumption[] {
  return f.series
    .filter((x) => inScope(s, x))
    .map((x) => {
      const n = x.q.length;
      const last = x.q.slice(n - 365);
      const prev = x.q.slice(n - 730, n - 365);
      const d = duringVsOutside(x.q, f.shutdown_flags[x.plant_id]);
      const sl = last.reduce((a, b) => a + b, 0);
      const sp = prev.reduce((a, b) => a + b, 0);
      return { plant: x.plant_id, material_id: x.material_id, type: x.material_type, unit: uomOf(uoms, x.material_id), avgLast365: sl / 365, total2025: sl, duringAvg: d.duringAvg, outsideAvg: d.outsideAvg, ratio: d.ratio, changePct: sp ? ((sl - sp) / sp) * 100 : null };
    });
}
