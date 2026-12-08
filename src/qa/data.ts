import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { vi } from "vitest";

export const DATA_DIR = join(process.cwd(), "public", "data");

export function readData<T = any>(name: string): T {
  return JSON.parse(readFileSync(join(DATA_DIR, `${name}.json`), "utf8")) as T;
}

export function dataFiles(): string[] {
  return readdirSync(DATA_DIR).filter((f) => f.endsWith(".json"));
}

/** Serve the REAL published files to the app, exactly as the browser would fetch them. */
export function mockRealFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const name = String(url).split("/").pop()!.replace(".json", "");
      try {
        const body = readData(name);
        return { ok: true, status: 200, json: async () => body };
      } catch {
        return { ok: false, status: 404, json: async () => ({}) };
      }
    }),
  );
}

/** Every object anywhere in a parsed JSON value. */
export function* walk(v: unknown): Generator<Record<string, unknown>> {
  if (Array.isArray(v)) for (const x of v) yield* walk(x);
  else if (v && typeof v === "object") {
    yield v as Record<string, unknown>;
    for (const x of Object.values(v)) yield* walk(x);
  }
}
