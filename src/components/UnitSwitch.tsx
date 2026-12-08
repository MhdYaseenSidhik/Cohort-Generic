import type { KeyboardEvent } from "react";

/** Quantities in different units are never added, so a chart that sums quantities shows one unit at a time. */
export function UnitSwitch({ units, value, onChange, label = "Unit of measure" }: { units: string[]; value: string; onChange: (u: string) => void; label?: string }) {
  if (units.length < 2) return units.length === 1 ? <span className="unit-tag" aria-label={label}>{units[0]}</span> : null;
  const onKey = (e: KeyboardEvent, i: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const n = (i + (e.key === "ArrowRight" ? 1 : units.length - 1)) % units.length;
    onChange(units[n]);
    (e.currentTarget.parentElement?.children[n] as HTMLElement | undefined)?.focus();
  };
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {units.map((u, i) => (
        <button key={u} type="button" role="radio" aria-checked={u === value} tabIndex={u === value ? 0 : -1} className="seg__item" onClick={() => onChange(u)} onKeyDown={(e) => onKey(e, i)}>
          {u}
        </button>
      ))}
    </div>
  );
}
