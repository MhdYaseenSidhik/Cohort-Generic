import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/** The published files, read from disk exactly as the deployed site serves them. */
export const DATA_DIR = resolve(__dirname, "../../public/data");
const cache = new Map<string, unknown>();
export function realFile<T = any>(name: string): T { // eslint-disable-line @typescript-eslint/no-explicit-any
  if (!cache.has(name)) cache.set(name, JSON.parse(readFileSync(resolve(DATA_DIR, `${name}.json`), "utf8")));
  return cache.get(name) as T;
}
