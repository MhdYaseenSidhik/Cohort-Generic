import { useCallback, useEffect, useState } from "react";
import { clearDatasetCache, loadDataset } from "./loader";
import type { DatasetMap, DatasetName } from "./types";

export type Loaded<T> =
  | { status: "loading" }
  | { status: "error"; error: string; retry: () => void }
  | { status: "ready"; data: T };

export function useDataset<K extends DatasetName>(name: K): Loaded<DatasetMap[K]> {
  const [state, setState] = useState<Loaded<DatasetMap[K]>>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => {
    clearDatasetCache();
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  }, []);
  useEffect(() => {
    let live = true;
    loadDataset(name).then(
      (data) => live && setState({ status: "ready", data }),
      (e: unknown) => live && setState({ status: "error", error: e instanceof Error ? e.message : String(e), retry }),
    );
    return () => {
      live = false;
    };
  }, [name, attempt, retry]);
  return state;
}
