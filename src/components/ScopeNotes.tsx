import { Notice } from "./States";
import type { Selection } from "../state/selection";

/** KPIs are stored per plant only (data_gaps G3): say so when a type or material is selected. */
export function KpiScopeNote({ s }: { s: Selection }) {
  if (s.type === "all" && !s.material) return null;
  return (
    <Notice>
      Monthly KPIs are stored for the whole plant (ZSPR and ZSPN together). They cannot be split by material type or single material in the current data, so they are shown for the plant.
    </Notice>
  );
}
