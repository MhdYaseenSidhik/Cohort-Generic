const IN = "en-IN";

export const NULL_TEXT = "–";

/** Quantity with Indian digit grouping (1,23,456). Unit of measure is attached by the caller. */
export function fmtQty(n: number | null | undefined, maxFrac = 0): string {
  if (n == null || Number.isNaN(n)) return NULL_TEXT;
  return n.toLocaleString(IN, { maximumFractionDigits: maxFrac });
}

export function fmtQtyUom(n: number | null | undefined, uom: string): string {
  return n == null ? NULL_TEXT : `${fmtQty(n)} ${uom}`;
}

/** Full INR value, Indian grouping: ₹ 4,82,13,540. */
export function fmtInrFull(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return NULL_TEXT;
  return `₹ ${n.toLocaleString(IN, { maximumFractionDigits: 0 })}`;
}

/** Card-level INR in crore / lakh: ₹ 4.82 Cr, ₹ 12.4 L. */
export function fmtInrCompact(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return NULL_TEXT;
  const a = Math.abs(n);
  if (a >= 1e7) return `₹ ${(n / 1e7).toLocaleString(IN, { maximumFractionDigits: 2 })} Cr`;
  if (a >= 1e5) return `₹ ${(n / 1e5).toLocaleString(IN, { maximumFractionDigits: 1 })} L`;
  return fmtInrFull(n);
}

/** Ratios, days and percentages are shown as the source states them, one decimal at most. */
export function fmtNum1(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return NULL_TEXT;
  return n.toLocaleString(IN, { maximumFractionDigits: 1 });
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** 2026-12-08 -> 8 Dec 2026 */
export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return NULL_TEXT;
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return iso;
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** 2025-12 -> Dec 25 */
export function fmtMonth(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return `${MONTHS[m - 1]} ${String(y).slice(2)}`;
}

export const PLANT_NAME: Record<string, string> = { HZL_DEMO_01: "Plant 1", HZL_DEMO_02: "Plant 2" };
