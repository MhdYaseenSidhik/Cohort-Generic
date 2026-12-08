import { useSelection } from "../state/SelectionContext";
import type { TypeChoice } from "../state/selection";

const OPTIONS: { v: TypeChoice; label: string; dot: string }[] = [
  { v: "all", label: "All", dot: "" },
  { v: "ZSPR", label: "ZSPR", dot: "dot--zspr" },
  { v: "ZSPN", label: "ZSPN", dot: "dot--zspn" },
];

export function TypeFilter() {
  const { selection, update } = useSelection();
  return (
    <div className="filter-group">
      <span className="filter-label" id="type-label">Material type</span>
      <div className="seg" role="radiogroup" aria-labelledby="type-label">
        {OPTIONS.map((o) => (
          <button
            key={o.v}
            type="button"
            role="radio"
            aria-checked={selection.type === o.v}
            className="seg__item"
            onClick={() => update({ type: o.v, material: "" })}
          >
            {o.dot ? <span className={`dot ${o.dot}`} aria-hidden /> : null}
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
