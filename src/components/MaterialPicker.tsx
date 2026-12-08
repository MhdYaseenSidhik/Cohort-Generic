import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { X } from "lucide-react";
import { useDataset } from "../data/useDataset";
import { materialOptions } from "../data/selectors";
import { useSelection } from "../state/SelectionContext";
import { scopeLabel } from "../state/selection";

export function MaterialPicker() {
  const { selection, update, reset } = useSelection();
  const stock = useDataset("stock_current");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const listId = useId();

  const options = useMemo(() => (stock.status === "ready" ? materialOptions(stock.data.rows, selection) : []), [stock, selection]);
  const hits = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (q ? options.filter((o) => o.id.toLowerCase().includes(q) || o.description.toLowerCase().includes(q)) : options).slice(0, 50);
  }, [options, query]);

  useEffect(() => {
    const close = (e: MouseEvent) => root.current && !root.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const choose = (id: string) => {
    update({ material: id });
    setQuery("");
    setOpen(false);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, hits.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === "Enter" && open && hits[active]) { e.preventDefault(); choose(hits[active].id); }
    else if (e.key === "Escape") setOpen(false);
  };

  const picked = options.find((o) => o.id === selection.material);
  return (
    <div className="filter-group">
      <span className="filter-label" id="material-label">Material</span>
      {selection.material ? (
        <button type="button" className="chip" onClick={() => update({ material: "" })} aria-label={`Clear material ${selection.material}`}>
          <span className="code" style={{ color: "inherit" }}>{selection.material}</span>
          {picked ? <span>{picked.description}</span> : null}
          <X size={14} aria-hidden />
        </button>
      ) : (
        <div className="combo" ref={root}>
          <input
            className="input"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-labelledby="material-label"
            aria-autocomplete="list"
            placeholder={stock.status === "ready" ? `All materials (${options.length}) – search code or name` : "Loading materials…"}
            value={query}
            disabled={stock.status !== "ready"}
            onChange={(e) => { setQuery(e.target.value); setOpen(true); setActive(0); }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKey}
          />
          {open ? (
            <ul className="combo__list" id={listId} role="listbox">
              {hits.length === 0 ? (
                <li className="combo__none" role="option" aria-selected="false">
                  No material matches “{query}” in {scopeLabel({ ...selection, material: "" })}.{" "}
                  <button type="button" className="btn btn--sm" onClick={() => { setQuery(""); reset(); }}>Clear filters</button>
                </li>
              ) : (
                hits.map((o, i) => (
                  <li key={o.id} role="option" aria-selected={i === active} className="combo__opt" onMouseDown={(e) => { e.preventDefault(); choose(o.id); }} onMouseEnter={() => setActive(i)}>
                    <span className="code">{o.id}</span>
                    <span>{o.description}</span>
                    <span className="muted" style={{ marginLeft: "auto" }}>{o.type} · {o.uom}</span>
                  </li>
                ))
              )}
            </ul>
          ) : null}
        </div>
      )}
    </div>
  );
}
