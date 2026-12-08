import { useState } from "react";

/** The unit chosen on a screen; falls back to the first available when the selection changes. */
export function useUnit(units: string[]): [string, (u: string) => void] {
  const [u, setU] = useState("");
  return [units.includes(u) ? u : units[0] ?? "", setU];
}
