import type { ReactNode } from "react";
import type { Loaded } from "../data/useDataset";
import { ErrorState } from "./States";

type Data<T extends Loaded<any>[]> = { [K in keyof T]: T[K] extends Loaded<infer D> ? D : never }; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Waits for several datasets: skeleton while any loads, one inline error naming the failed file, then the children. */
export function Await<T extends Loaded<any>[]>({ states, what, loading, children }: { states: [...T]; what: string; loading: ReactNode; children: (d: Data<T>) => ReactNode }) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const failed = states.find((s) => s.status === "error") as Extract<Loaded<unknown>, { status: "error" }> | undefined;
  if (failed) return <ErrorState what={what} error={failed.error} onRetry={failed.retry} />;
  if (states.some((s) => s.status === "loading")) return <>{loading}</>;
  return <>{children(states.map((s) => (s as Extract<Loaded<unknown>, { status: "ready" }>).data) as Data<T>)}</>;
}
