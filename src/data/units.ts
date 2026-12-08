import type { PlantId, StockRow } from "./types";
import type { Selection } from "../state/selection";

/** material_id -> unit of measure, from stock_current.json (a material has one unit in both plants). */
export type UomMap = Map<string, string>;
export const uomMap = (stock: StockRow[]): UomMap => new Map(stock.map((r) => [r.material_id, r.uom]));

const ORDER = ["EA", "L", "SET"];
export const sortUnits = (u: string[]): string[] =>
  [...u].sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99) || a.localeCompare(b));

export const uomOf = (m: UomMap, id: string): string => m.get(id) ?? "?";

export const plantChoice = (p: PlantId): Selection["plant"] => (p === "HZL_DEMO_01" ? "1" : "2");

/** Add ISO date + n days (UTC, so no daylight-saving drift). */
export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / 86400000);
}
export const dateRange = (start: string, n: number): string[] => Array.from({ length: n }, (_, j) => addDays(start, j));

/** Element-wise sum of equal-length arrays (same unit only). */
export function sumArrays(arrs: number[][], n: number): number[] {
  const out = new Array<number>(n).fill(0);
  for (const a of arrs) for (let j = 0; j < n; j++) out[j] += a[j] ?? 0;
  return out;
}
export function rolling(a: number[], w: number): number[] {
  const out: number[] = [];
  let s = 0;
  for (let i = 0; i < a.length; i++) {
    s += a[i];
    if (i >= w) s -= a[i - w];
    out.push(s / Math.min(i + 1, w));
  }
  return out;
}
