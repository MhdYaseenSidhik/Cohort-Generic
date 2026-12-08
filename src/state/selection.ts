import type { MaterialType, PlantId } from "../data/types";

export type ScreenId = "health" | "reorder" | "consumption" | "forecast" | "accuracy" | "spend";
export const SCREEN_IDS: ScreenId[] = ["health", "reorder", "consumption", "forecast", "accuracy", "spend"];
export type PlantChoice = "1" | "2" | "compare";
export type TypeChoice = "all" | MaterialType;

export interface Selection {
  screen: ScreenId;
  plant: PlantChoice;
  type: TypeChoice;
  material: string; // "" = all materials
}

export const DEFAULT_SELECTION: Selection = { screen: "health", plant: "1", type: "all", material: "" };

export function parseSelection(search: string): Selection {
  const q = new URLSearchParams(search);
  const screen = q.get("screen");
  const plant = q.get("plant");
  const type = q.get("type");
  return {
    screen: SCREEN_IDS.includes(screen as ScreenId) ? (screen as ScreenId) : "health",
    plant: plant === "2" || plant === "compare" ? plant : "1",
    type: type === "ZSPR" || type === "ZSPN" ? type : "all",
    material: q.get("material") ?? "",
  };
}

/** Only non-default values are written, so a default view has a clean URL. */
export function serializeSelection(s: Selection): string {
  const q = new URLSearchParams();
  if (s.screen !== DEFAULT_SELECTION.screen) q.set("screen", s.screen);
  if (s.plant !== DEFAULT_SELECTION.plant) q.set("plant", s.plant);
  if (s.type !== DEFAULT_SELECTION.type) q.set("type", s.type);
  if (s.material) q.set("material", s.material);
  const str = q.toString();
  return str ? `?${str}` : "";
}

export function plantsInScope(s: Selection): PlantId[] {
  if (s.plant === "1") return ["HZL_DEMO_01"];
  if (s.plant === "2") return ["HZL_DEMO_02"];
  return ["HZL_DEMO_01", "HZL_DEMO_02"];
}

export function scopeLabel(s: Selection): string {
  const plant = s.plant === "1" ? "Plant 1" : s.plant === "2" ? "Plant 2" : "Plant 1 vs Plant 2";
  const type = s.type === "all" ? "ZSPR, ZSPN" : s.type;
  return `${plant} · ${type} · ${s.material ? s.material : "All materials"}`;
}

/** Anything that carries a plant, optionally a material type and optionally a material. */
export interface ScopeKey {
  plant_id: PlantId;
  material_type?: string | null;
  material_id?: string | null;
}

/** True when a record falls inside the plant / type / single-material selection (used by every screen). */
export function inScope(s: Selection, r: ScopeKey): boolean {
  if (!plantsInScope(s).includes(r.plant_id)) return false;
  if (s.type !== "all" && r.material_type !== s.type) return false;
  if (s.material && r.material_id !== s.material) return false;
  return true;
}

/**
 * Which published aggregate level answers the selection: one material -> "series",
 * one type -> "plant_type", everything -> "plant". Files such as forecast_totals.json and
 * accuracy_totals.json carry exactly these levels, so figures are read, never re-added.
 */
export type ScopeLevel = "series" | "plant_type" | "plant";
export function scopeLevel(s: Selection): ScopeLevel {
  if (s.material) return "series";
  if (s.type !== "all") return "plant_type";
  return "plant";
}
