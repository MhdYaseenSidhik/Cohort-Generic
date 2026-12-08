import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { parseSelection, serializeSelection, type Selection } from "./selection";

interface Ctx {
  selection: Selection;
  update: (patch: Partial<Selection>) => void;
  reset: () => void;
}
const SelectionCtx = createContext<Ctx | null>(null);

/** Selection shared by every screen; it lives in the URL query string so views can be shared. */
export function SelectionProvider({ children }: { children: ReactNode }) {
  const [selection, setSelection] = useState<Selection>(() => parseSelection(window.location.search));

  useEffect(() => {
    const onPop = () => setSelection(parseSelection(window.location.search));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const write = useCallback((next: Selection) => {
    const url = `${window.location.pathname}${serializeSelection(next)}${window.location.hash}`;
    window.history.pushState(null, "", url);
    setSelection(next);
  }, []);

  const update = useCallback((patch: Partial<Selection>) => write({ ...selection, ...patch }), [selection, write]);
  const reset = useCallback(() => write({ ...selection, plant: "1", type: "all", material: "" }), [selection, write]);
  const value = useMemo(() => ({ selection, update, reset }), [selection, update, reset]);
  return <SelectionCtx.Provider value={value}>{children}</SelectionCtx.Provider>;
}

export function useSelection(): Ctx {
  const c = useContext(SelectionCtx);
  if (!c) throw new Error("useSelection outside SelectionProvider");
  return c;
}
