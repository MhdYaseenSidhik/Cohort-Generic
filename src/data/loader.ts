import type { DatasetMap, DatasetName } from "./types";

const cache = new Map<string, Promise<unknown>>();

/** URL of a published data file, relative to the app base so the source can move later. */
export function dataUrl(name: string): string {
  const base = import.meta.env.BASE_URL.endsWith("/") ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`;
  return `${base}data/${name}.json`;
}

/** Load one dataset by manifest name. Results are cached; a failed load is not cached so Retry works. */
export function loadDataset<K extends DatasetName>(name: K): Promise<DatasetMap[K]> {
  const hit = cache.get(name);
  if (hit) return hit as Promise<DatasetMap[K]>;
  const p = fetch(dataUrl(name)).then((res) => {
    if (!res.ok) throw new Error(`${name}.json: HTTP ${res.status}`);
    return res.json() as Promise<DatasetMap[K]>;
  });
  p.catch(() => cache.delete(name));
  cache.set(name, p);
  return p;
}

export function clearDatasetCache(): void {
  cache.clear();
}
