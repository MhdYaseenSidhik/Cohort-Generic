import type { KeyboardEvent } from "react";
import { useSelection } from "../state/SelectionContext";
import type { PlantChoice } from "../state/selection";

const OPTIONS: { v: PlantChoice; label: string; dot: string }[] = [
  { v: "1", label: "Plant 1", dot: "dot--p1" },
  { v: "2", label: "Plant 2", dot: "dot--p2" },
  { v: "compare", label: "Compare", dot: "" },
];

export function PlantSwitch() {
  const { selection, update } = useSelection();
  const onKey = (e: KeyboardEvent, i: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const n = (i + (e.key === "ArrowRight" ? 1 : OPTIONS.length - 1)) % OPTIONS.length;
    update({ plant: OPTIONS[n].v, material: "" });
    (e.currentTarget.parentElement?.children[n] as HTMLElement | undefined)?.focus();
  };
  return (
    <div className="filter-group">
      <span className="filter-label" id="plant-label">Plant</span>
      <div className="seg" role="radiogroup" aria-labelledby="plant-label">
        {OPTIONS.map((o, i) => (
          <button
            key={o.v}
            type="button"
            role="radio"
            aria-checked={selection.plant === o.v}
            tabIndex={selection.plant === o.v ? 0 : -1}
            className="seg__item"
            onClick={() => update({ plant: o.v, material: "" })}
            onKeyDown={(e) => onKey(e, i)}
          >
            {o.dot ? <span className={`dot ${o.dot}`} aria-hidden /> : null}
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
